import type { FastifyInstance } from 'fastify';
import { prisma } from '../lib/prisma.js';

export async function healthRoutes(app: FastifyInstance) {
  app.get('/', async () => ({ status: 'ok' }));

  app.get('/db', async (_, reply) => {
    try {
      await prisma.$queryRaw`SELECT 1`;
      return { status: 'ok', db: 'connected' };
    } catch (e) {
      reply.status(503);
      return { status: 'error', db: 'disconnected' };
    }
  });
}
