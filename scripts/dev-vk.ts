/**
 * Оркестратор dev:vk: туннели (frontend + backend) + vite + диагностика.
 * Автоматически поднимает backend tunnel если VITE_API_URL = localhost.
 */
import { config } from 'dotenv';
import { spawn } from 'child_process';
import { createServer } from 'net';
import { writeFile, readFile, mkdir } from 'fs/promises';
import { join, dirname } from 'path';
import { fileURLToPath } from 'url';
import chalk from 'chalk';
import { DEFAULT_BACKEND_PORT } from '@vk-leads/shared';
import { spawnCloudflaredAndGetUrl, waitForNgrokUrl, normalizeTunnelUrl } from './getTunnelUrl';
import { updateVkAppUrl, logUpdateResult } from './updateVkAppUrl';

const __dirname = dirname(fileURLToPath(import.meta.url));
const ROOT = join(__dirname, '..');
config({ path: join(ROOT, '.env') });
config({ path: join(ROOT, 'apps', 'backend', '.env') });
config({ path: join(ROOT, 'apps', 'backend', '.env.local') });
const FRONTEND_ENV = join(ROOT, 'apps', 'frontend', '.env.local');
const BACKEND_ENV = join(ROOT, 'apps', 'backend', '.env.local');
const FRONTEND_PORT = 5174;
async function getBackendPort(): Promise<number> {
  const backendEnvContent = await readEnv(BACKEND_ENV);
  const portStr = getEnvValue(backendEnvContent, 'PORT') ?? process.env.PORT;
  if (portStr) {
    const p = Number(portStr);
    if (!Number.isNaN(p)) return p;
  }
  return DEFAULT_BACKEND_PORT;
}

async function isPortInUse(port: number): Promise<boolean> {
  return new Promise((resolve) => {
    const s = createServer();
    s.once('error', () => resolve(true));
    s.once('listening', () => {
      s.close();
      resolve(false);
    });
    s.listen(port, '127.0.0.1');
  });
}

const ok = (s: string) => chalk.green(s);
const warn = (s: string) => chalk.yellow(s);
const err = (s: string) => chalk.red(s);

function log(msg: string, prefix = 'dev:vk') {
  console.log(`${chalk.cyan(`[${prefix}]`)} ${msg}`);
}

async function ensureDir(filePath: string) {
  await mkdir(dirname(filePath), { recursive: true });
}

async function readEnv(path: string): Promise<string> {
  try {
    return await readFile(path, 'utf-8');
  } catch {
    return '';
  }
}

function getEnvValue(content: string, key: string): string | null {
  const regex = new RegExp(`^${key}=(.+)$`, 'm');
  const m = content.match(regex);
  return m ? m[1].trim() : null;
}

function mergeEnv(content: string, key: string, value: string): string {
  const line = `${key}=${value}`;
  const regex = new RegExp(`^${key}=.*$`, 'm');
  if (regex.test(content)) {
    return content.replace(regex, line);
  }
  const trimmed = content.trim();
  return trimmed ? `${trimmed}\n${line}\n` : `${line}\n`;
}

async function saveEnv(path: string, key: string, value: string) {
  const content = await readEnv(path);
  const next = mergeEnv(content, key, value);
  await ensureDir(path);
  await writeFile(path, next);
  log(`Saved ${key}`, 'env');
}

async function saveRuntimeConfig(apiUrl: string) {
  const path = join(ROOT, 'apps', 'frontend', 'public', 'runtime-config.json');
  await ensureDir(path);
  await writeFile(path, JSON.stringify({ apiUrl: apiUrl.replace(/\/$/, '') }, null, 2));
  log('Saved runtime-config.json', 'env');
}

async function fetchWithTimeout(url: string, timeoutMs = 5000): Promise<{ ok: boolean; status?: number }> {
  try {
    const res = await fetch(url, { method: 'GET', signal: AbortSignal.timeout(timeoutMs) });
    return { ok: res.ok, status: res.status };
  } catch {
    return { ok: false };
  }
}

async function waitForUrlReachable(url: string, maxAttempts = 15, intervalMs = 1000): Promise<boolean> {
  for (let i = 0; i < maxAttempts; i++) {
    const { ok: reachable } = await fetchWithTimeout(url);
    if (reachable) return true;
    await new Promise((r) => setTimeout(r, intervalMs));
  }
  return false;
}

function printBanner(frontendUrl: string, backendUrl: string, frontendOk: boolean, backendOk: boolean, vkUpdated: boolean) {
  const vkAppId = process.env.VK_APP_ID ?? '<ID>';
  const vkUrl = `https://vk.com/app${vkAppId}`;
  const line = '═'.repeat(42);
  const manualHint = vkUpdated ? '' : `\n  ${warn('Вставь Frontend URL в VK Dev → Размещение → URL приложения')}\n`;
  const frontendStatus = frontendOk ? ok('OK') : err('FAIL');
  const backendStatus = backendOk ? ok('OK') : err('FAIL');
  console.log(`
${chalk.bold(line)}
${chalk.bold('  VK MINI APP READY')}
${chalk.bold(line)}
  Frontend: ${frontendUrl}
  Backend:  ${backendUrl}
  VK:       ${vkUrl}
${chalk.bold(line)}
  Status:
  frontend: ${frontendStatus}
  backend:  ${backendStatus}
${chalk.bold(line)}${manualHint}${chalk.bold(line)}
`);
}

async function main() {
  if (await isPortInUse(FRONTEND_PORT)) {
    console.error(err(`\nПорт ${FRONTEND_PORT} занят. Закрой предыдущий dev:vk или dev:frontend.`));
    console.error(warn('Windows: netstat -ano | findstr :5174  затем  taskkill /PID <PID> /F'));
    process.exit(1);
  }

  const backendPort = await getBackendPort();
  const defaultApiUrl = `http://localhost:${backendPort}`;
  const useNgrok = process.env.TUNNEL === 'ngrok';
  let frontendUrl: string;
  let tunnelProcess: import('child_process').ChildProcess | null = null;
  let backendTunnelProcess: import('child_process').ChildProcess | null = null;
  let apiUrl = process.env.VITE_API_URL ?? defaultApiUrl;

  const frontendEnvContent = await readEnv(FRONTEND_ENV);
  const rootEnvContent = await readEnv(join(ROOT, '.env'));
  apiUrl = apiUrl || getEnvValue(frontendEnvContent, 'VITE_API_URL') || getEnvValue(rootEnvContent, 'VITE_API_URL') || defaultApiUrl;
  apiUrl = apiUrl.replace(/\/$/, '');

  const needsBackendTunnel = /localhost|127\.0\.0\.1/.test(apiUrl);

  if (needsBackendTunnel) {
    log('Backend на localhost — поднимаю tunnel для backend...', 'tunnel');
    try {
      const { url: backendUrl, process: proc } = await spawnCloudflaredAndGetUrl(backendPort);
      apiUrl = backendUrl;
      backendTunnelProcess = proc;
      proc.stdout?.on('data', (d) => process.stdout.write(d));
      proc.stderr?.on('data', (d) => process.stderr.write(d));
      log(`Backend tunnel: ${apiUrl}`, 'tunnel');
      await saveEnv(FRONTEND_ENV, 'VITE_API_URL', apiUrl);
      await saveRuntimeConfig(apiUrl);
    } catch (e) {
      log(warn('Backend tunnel: cloudflared не найден'), 'tunnel');
      log(warn('Установи: winget install cloudflare.cloudflared'), 'tunnel');
      log(warn(`Или вручную: cloudflared tunnel --url http://localhost:${backendPort}`), 'tunnel');
    }
  }

  log('Starting frontend tunnel...', 'tunnel');
  if (useNgrok) {
    const ngrok = spawn('ngrok', ['http', String(FRONTEND_PORT)], {
      stdio: ['ignore', 'pipe', 'pipe'],
      shell: process.platform === 'win32',
    });
    tunnelProcess = ngrok;
    ngrok.stderr?.on('data', (d) => process.stderr.write(d));
    ngrok.stdout?.on('data', (d) => process.stdout.write(d));
    try {
      frontendUrl = normalizeTunnelUrl(await waitForNgrokUrl(30, 1000));
      log('Ready', 'tunnel');
    } catch (e) {
      log(err(String(e)), 'tunnel');
      ngrok.kill();
      backendTunnelProcess?.kill('SIGTERM');
      process.exit(1);
    }
  } else {
    try {
      const { url: u, process: proc } = await spawnCloudflaredAndGetUrl(FRONTEND_PORT);
      frontendUrl = normalizeTunnelUrl(u);
      tunnelProcess = proc;
      proc.stdout?.on('data', (d) => process.stdout.write(d));
      proc.stderr?.on('data', (d) => process.stderr.write(d));
      log('Ready', 'tunnel');
    } catch (e) {
      console.error(err('\nТуннель не запущен. Нужен cloudflared или ngrok.'));
      console.error(warn('cloudflared: winget install cloudflare.cloudflared'));
      console.error(warn('ngrok:      npm install -g ngrok  или  winget install ngrok.ngrok'));
      console.error(warn('Затем: TUNNEL=ngrok npm run dev:vk'));
      backendTunnelProcess?.kill('SIGTERM');
      process.exit(1);
    }
  }

  const vkResult = await updateVkAppUrl(frontendUrl);
  logUpdateResult(vkResult, frontendUrl);

  await saveEnv(FRONTEND_ENV, 'VITE_APP_URL', frontendUrl);
  await saveEnv(BACKEND_ENV, 'APP_URL', frontendUrl);
  await saveRuntimeConfig(apiUrl);

  log('Starting Vite...', 'frontend');
  const vite = spawn('npm', ['run', 'dev:vk', '-w', '@vk-leads/frontend'], {
    stdio: 'inherit',
    shell: process.platform === 'win32',
    cwd: ROOT,
    env: { ...process.env, VITE_APP_URL: frontendUrl, VITE_API_URL: apiUrl },
  });

  log('Waiting for frontend (4 sec)...', 'frontend');
  await new Promise((r) => setTimeout(r, 4000));

  const frontendOk = await waitForUrlReachable(frontendUrl, 10, 1000);
  if (frontendOk) log('Started', 'frontend');
  else log(warn('Not yet reachable — подожди ещё'), 'frontend');

  const backendHealthUrl = `${apiUrl.replace(/\/$/, '')}/health`;
  const backendRes = await fetchWithTimeout(backendHealthUrl);
  const backendOk = backendRes.ok;
  if (backendOk) log('Reachable', 'backend');
  else log(warn('Not reachable — запусти: npm run dev:backend'), 'backend');

  printBanner(frontendUrl, apiUrl, frontendOk, backendOk, vkResult === 'updated');

  const cleanup = () => {
    tunnelProcess?.kill('SIGTERM');
    backendTunnelProcess?.kill('SIGTERM');
    vite.kill('SIGTERM');
    process.exit(0);
  };
  process.on('SIGINT', cleanup);
  process.on('SIGTERM', cleanup);

  vite.on('exit', (code) => {
    tunnelProcess?.kill('SIGTERM');
    backendTunnelProcess?.kill('SIGTERM');
    process.exit(code ?? 0);
  });
}

main().catch((e) => {
  console.error(err(String(e)));
  process.exit(1);
});
