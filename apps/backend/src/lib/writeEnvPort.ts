import { writeFile, readFile, mkdir } from 'fs/promises';
import { join, dirname } from 'path';
import { fileURLToPath } from 'url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const ROOT = join(__dirname, '..', '..', '..', '..');

function mergeEnv(content: string, key: string, value: string): string {
  const line = `${key}=${value}`;
  const regex = new RegExp(`^${key}=.*$`, 'm');
  if (regex.test(content)) {
    return content.replace(regex, line);
  }
  const trimmed = content.trim();
  return trimmed ? `${trimmed}\n${line}\n` : `${line}\n`;
}

async function readEnv(path: string): Promise<string> {
  try {
    return await readFile(path, 'utf-8');
  } catch {
    return '';
  }
}

async function saveEnv(path: string, key: string, value: string) {
  const content = await readEnv(path);
  const next = mergeEnv(content, key, value);
  await mkdir(dirname(path), { recursive: true });
  await writeFile(path, next);
}

/** Write selected port to backend .env.local, frontend .env.local, and runtime-config.json */
export async function writePortToEnv(port: number) {
  const apiUrl = `http://localhost:${port}`;
  const backendEnv = join(ROOT, 'apps', 'backend', '.env.local');
  const frontendEnv = join(ROOT, 'apps', 'frontend', '.env.local');
  const runtimeConfig = join(ROOT, 'apps', 'frontend', 'public', 'runtime-config.json');
  await saveEnv(backendEnv, 'PORT', String(port));
  await saveEnv(frontendEnv, 'VITE_API_URL', apiUrl);
  await mkdir(dirname(runtimeConfig), { recursive: true });
  await writeFile(runtimeConfig, JSON.stringify({ apiUrl }, null, 2));
}
