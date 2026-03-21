/**
 * Обновление URL приложения в VK через API.
 * VK API не имеет публичного метода для обновления URL приложения.
 * Пробуем apps.updateMetaForTestingGroup (webview) — работает для тестовых групп.
 * При неудаче — fallback на ручную вставку.
 */
import { readFile } from 'fs/promises';
import { join, dirname } from 'path';
import { fileURLToPath } from 'url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const ROOT = join(__dirname, '..');
const FRONTEND_ENV = join(ROOT, 'apps', 'frontend', '.env.local');

const VK_API = 'https://api.vk.com/method';
const VK_API_VERSION = '5.199';

function getEnvValue(content: string, key: string): string | null {
  const regex = new RegExp(`^${key}=(.+)$`, 'm');
  const m = content.match(regex);
  return m ? m[1].trim() : null;
}

export async function getPreviousUrl(): Promise<string | null> {
  try {
    const content = await readFile(FRONTEND_ENV, 'utf-8');
    return getEnvValue(content, 'VITE_APP_URL');
  } catch {
    return null;
  }
}

export type UpdateResult = 'updated' | 'unchanged' | 'skipped' | 'failed';

export async function updateVkAppUrl(url: string): Promise<UpdateResult> {
  const normalized = url.endsWith('/') ? url.slice(0, -1) : url;
  const appId = process.env.VK_APP_ID?.trim();
  const token = process.env.VK_SERVICE_TOKEN?.trim();
  const groupId = process.env.VK_GROUP_ID?.trim();

  const prevUrl = await getPreviousUrl();
  if (prevUrl === normalized) {
    return 'unchanged';
  }

  if (!appId || !token) {
    return 'skipped';
  }

  try {
    const updated = await tryVkApiUpdate(appId, token, groupId || undefined, normalized);
    return updated ? 'updated' : 'failed';
  } catch {
    return 'failed';
  }
}

/**
 * Пробуем обновить URL через VK API.
 * apps.updateMetaForTestingGroup — обновляет webview для тестовой группы (если есть).
 * VK_GROUP_ID опционален — для приложений с группой-владельцем.
 */
async function tryVkApiUpdate(
  appId: string,
  token: string,
  groupId: string | undefined,
  url: string
): Promise<boolean> {
  const params = new URLSearchParams({
    app_id: appId,
    access_token: token,
    v: VK_API_VERSION,
  });

  const getRes = await fetch(`${VK_API}/apps.get?${params}`, {
    signal: AbortSignal.timeout(10000),
  });
  const getData = (await getRes.json()) as { error?: { error_code: number; error_msg: string }; response?: unknown };

  if (getData.error) {
    if (getData.error.error_code === 5) {
      console.error('[VK] Invalid token. Check VK_SERVICE_TOKEN.');
    } else {
      console.error('[VK] API error:', getData.error.error_msg);
    }
    return false;
  }

  const updateParams = new URLSearchParams({
    access_token: token,
    v: VK_API_VERSION,
    webview: url,
    name: 'dev',
    platforms: 'web,mobile,mvk',
  });
  if (groupId) updateParams.set('group_id', groupId);

  const updateRes = await fetch(`${VK_API}/apps.updateMetaForTestingGroup?${updateParams}`, {
    method: 'POST',
    signal: AbortSignal.timeout(10000),
  });
  const updateData = (await updateRes.json()) as { error?: { error_code: number }; response?: unknown };

  if (updateData.error) {
    return false;
  }

  return true;
}

export function logUpdateResult(result: UpdateResult, url: string): void {
  const appId = process.env.VK_APP_ID ?? '<ID>';
  const vkUrl = `https://vk.com/app${appId}`;

  switch (result) {
    case 'updated':
      console.log('[VK] URL updated successfully');
      break;
    case 'unchanged':
      console.log('[VK] URL unchanged');
      break;
    case 'skipped':
      console.log('[VK] URL update skipped (set VK_APP_ID and VK_SERVICE_TOKEN in .env)');
      console.log(`[VK] Manual: insert ${url} in VK Dev → Размещение → URL приложения`);
      break;
    case 'failed':
      console.log('[VK] URL update failed (API may not support this)');
      console.log(`[VK] Manual: open ${vkUrl} → Размещение → insert ${url}`);
      break;
  }
}
