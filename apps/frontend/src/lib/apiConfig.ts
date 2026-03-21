const env = typeof import.meta !== 'undefined' ? (import.meta as { env?: { MODE?: string; PROD?: boolean; VITE_API_URL?: string; VITE_VK_APP_ID?: string } }).env : undefined;
const isProd = env?.MODE === 'production' || env?.PROD === true;

let cached: string | null = null;

const RUNTIME_CONFIG_TIMEOUT_MS = 5000;

/** Runtime API URL: runtime-config.json (build-injected) or VITE_API_URL. Never localhost in production. */
export async function getApiUrl(): Promise<string> {
  if (cached) return cached;
  try {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), RUNTIME_CONFIG_TIMEOUT_MS);
    const res = await fetch('/runtime-config.json', { cache: 'no-store', signal: controller.signal });
    clearTimeout(timeoutId);
    if (res.ok) {
      const data = (await res.json()) as { apiUrl?: string };
      const url = data?.apiUrl?.trim();
      if (url && (!isProd || url.startsWith('https://'))) {
        cached = url.replace(/\/$/, '');
        console.log('[app] mode=', env?.MODE ?? '?', 'api url=', cached);
        return cached;
      }
    }
  } catch {
    /* ignore */
  }
  const fromEnv = env?.VITE_API_URL?.trim();
  const validEnv = fromEnv && !fromEnv.includes('localhost') && (fromEnv.startsWith('https://') || fromEnv.startsWith('http://'));
  if (isProd && !validEnv) {
    console.error('[app] VITE_API_URL required in production (HTTPS)');
  }
  const fallback = validEnv ? fromEnv : isProd ? (fromEnv || '') : 'http://localhost:3000';
  cached = fallback.replace(/\/$/, '');
  console.log('[app] mode=', env?.MODE ?? '?', 'api url=', cached, 'vk app id=', env?.VITE_VK_APP_ID ?? '?');
  return cached;
}
