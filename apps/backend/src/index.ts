import { config } from 'dotenv';
import { join, dirname } from 'path';
import { fileURLToPath } from 'url';

const __dirname = dirname(fileURLToPath(import.meta.url));
config({ path: join(__dirname, '..', '.env') });
// In production, do not load .env.local so Docker/system env vars take precedence
if (process.env.NODE_ENV !== 'production') {
  config({ path: join(__dirname, '..', '.env.local'), override: true });
}

import Fastify from 'fastify';
import cors from '@fastify/cors';
import cookie from '@fastify/cookie';
import { API_PREFIX, ADMIN_PREFIX, DEFAULT_BACKEND_PORT } from '@vk-leads/shared';
import { authHook } from './lib/auth.js';
import { authRoutes } from './routes/auth.js';
import { adminRoutes } from './routes/admin/index.js';
import { searchRoutes } from './routes/search.js';
import { subscriptionRoutes } from './routes/subscription.js';
import { paymentRoutes } from './routes/payment.js';
import { healthRoutes } from './routes/health.js';
import { writePortToEnv } from './lib/writeEnvPort.js';

const app = Fastify({ logger: true });
const MAX_PORT_ATTEMPTS = 20;

async function listenOnFreePort(preferred: number): Promise<number> {
  for (let p = preferred; p < preferred + MAX_PORT_ATTEMPTS; p++) {
    try {
      await app.listen({ port: p, host: '0.0.0.0' });
      return p;
    } catch (err: unknown) {
      const code = (err as NodeJS.ErrnoException)?.code;
      if (code === 'EADDRINUSE' && p < preferred + MAX_PORT_ATTEMPTS - 1) {
        if (p === preferred) console.log(`[backend] preferred port ${preferred} busy`);
        continue;
      }
      throw err;
    }
  }
  throw new Error(`No free port in range ${preferred}..${preferred + MAX_PORT_ATTEMPTS - 1}`);
}

async function bootstrap() {
  console.log('[server] env=', process.env.NODE_ENV);
  console.log('[server] port=', process.env.PORT);
  console.log('[server] cors=', process.env.CORS_ORIGIN ?? '(default *)');
  const hasDb = !!process.env.DATABASE_URL;
  console.log('[server] db configured=', hasDb ? 'yes' : 'no');
  if (process.env.NODE_ENV === 'production' && !hasDb) {
    console.error('[server] DATABASE_URL required in production');
    process.exit(1);
  }

  const corsOrigin = process.env.CORS_ORIGIN;
  const corsOpts =
    corsOrigin === '*' || !corsOrigin
      ? { origin: true, credentials: true }
      : { origin: corsOrigin.split(',').map((s) => s.trim()), credentials: true };
  await app.register(cors, corsOpts);
  await app.register(cookie);

  app.addHook('preHandler', authHook);

  app.register(healthRoutes, { prefix: '/health' });
  app.register(authRoutes, { prefix: `${API_PREFIX}/auth` });
  app.register(adminRoutes, { prefix: ADMIN_PREFIX });
  app.register(searchRoutes, { prefix: `${API_PREFIX}/search` });
  app.register(subscriptionRoutes, { prefix: `${API_PREFIX}/subscription` });
  app.register(paymentRoutes, { prefix: `${API_PREFIX}/payment` });

  const preferred = Number(process.env.PORT) || DEFAULT_BACKEND_PORT;
  const isProd = process.env.NODE_ENV === 'production';
  const port = isProd ? preferred : await listenOnFreePort(preferred);

  if (isProd) {
    await app.listen({ port, host: '0.0.0.0' });
  }

  console.log('[server] started on port', port);

  if (!isProd) {
    await writePortToEnv(port).catch((e) => {
      console.warn('[backend] could not write .env.local:', e.message);
    });
  }
}

bootstrap().catch((err) => {
  console.error(err);
  process.exit(1);
});
