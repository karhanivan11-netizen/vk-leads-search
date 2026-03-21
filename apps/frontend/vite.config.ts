import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';

const rawAppUrl = process.env.VITE_APP_URL?.trim();
const appUrl = rawAppUrl?.endsWith('/') ? rawAppUrl.slice(0, -1) : rawAppUrl;
const isVkDev = !!appUrl && appUrl.startsWith('https://');

function safeOrigin(url: string): string | undefined {
  try {
    new URL(url);
    return url;
  } catch {
    return undefined;
  }
}

function safeHmrConfig(url: string) {
  try {
    const u = new URL(url);
    return {
      host: u.hostname,
      protocol: 'wss' as const,
      clientPort: 443,
    };
  } catch {
    return undefined;
  }
}

export default defineConfig({
  plugins: [
    react(),
    (() => {
      let outPath = '';
      return {
        name: 'runtime-config',
        configResolved(config: { root: string; build: { outDir: string } }) {
          outPath = join(config.root, config.build.outDir, 'runtime-config.json');
        },
        closeBundle() {
          const apiUrl = process.env.VITE_API_URL?.trim();
          if (apiUrl && outPath) {
            writeFileSync(
              outPath,
              JSON.stringify({ apiUrl: apiUrl.replace(/\/$/, '') }),
              'utf-8'
            );
          }
        },
      };
    })(),
  ],
  base: '/',
  server: {
    port: isVkDev ? 5174 : 5173,
    host: true,
    strictPort: isVkDev,
    origin: safeOrigin(appUrl || ''),
    hmr: isVkDev && appUrl ? safeHmrConfig(appUrl) : undefined,
  },
});
