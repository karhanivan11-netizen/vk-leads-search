/**
 * Получение публичного HTTPS URL туннеля.
 * Поддержка: ngrok (API :4040), cloudflared (парсинг stdout).
 */
import { spawn } from 'child_process';

const NGROK_API = 'http://127.0.0.1:4040/api/tunnels';
const CLOUDFLARED_URL_RE = /https:\/\/[a-zA-Z0-9-]+\.trycloudflare\.com/;

export type TunnelType = 'ngrok' | 'cloudflared';

export async function getNgrokUrl(): Promise<string | null> {
  try {
    const res = await fetch(NGROK_API);
    if (!res.ok) return null;
    const data = (await res.json()) as { tunnels?: Array<{ proto: string; public_url: string }> };
    const https = data.tunnels?.find((t) => t.proto === 'https');
    return https?.public_url ?? null;
  } catch {
    return null;
  }
}

export async function waitForNgrokUrl(maxAttempts = 30, intervalMs = 1000): Promise<string> {
  for (let i = 0; i < maxAttempts; i++) {
    const raw = await getNgrokUrl();
    if (raw) return normalizeTunnelUrl(raw);
    await new Promise((r) => setTimeout(r, intervalMs));
  }
  throw new Error('ngrok URL не получен. Убедитесь, что ngrok запущен.');
}

/**
 * Запускает cloudflared и извлекает URL из stdout.
 * Cloudflared не показывает interstitial — надёжнее для VK WebView.
 * Возвращает { url, process } — процесс нужно держать запущенным.
 */
export function spawnCloudflaredAndGetUrl(port: number): Promise<{ url: string; process: import('child_process').ChildProcess }> {
  return new Promise((resolve, reject) => {
    const useShell = process.platform === 'win32';
    const proc = spawn('cloudflared', ['tunnel', '--url', `http://127.0.0.1:${port}`], {
      stdio: ['ignore', 'pipe', 'pipe'],
      shell: useShell,
    });

    let resolved = false;
    const timeout = setTimeout(() => {
      if (!resolved) {
        resolved = true;
        proc.kill();
        reject(new Error('cloudflared: URL не получен за 30 сек. Установи: winget install cloudflare.cloudflared'));
      }
    }, 30000);

    const onData = (chunk: Buffer) => {
      const text = chunk.toString();
      const match = text.match(CLOUDFLARED_URL_RE);
      if (match && !resolved) {
        resolved = true;
        clearTimeout(timeout);
        resolve({ url: normalizeTunnelUrl(match[0]), process: proc });
      }
    };

    proc.stdout?.on('data', onData);
    proc.stderr?.on('data', onData);

    proc.on('error', (err) => {
      if (!resolved) {
        resolved = true;
        clearTimeout(timeout);
        reject(new Error(`cloudflared не найден: ${err.message}\nУстанови: winget install cloudflare.cloudflared`));
      }
    });
  });
}

/** Нормализует URL: убирает trailing slash */
export function normalizeTunnelUrl(url: string): string {
  const trimmed = url.trim();
  return trimmed.endsWith('/') ? trimmed.slice(0, -1) : trimmed;
}

