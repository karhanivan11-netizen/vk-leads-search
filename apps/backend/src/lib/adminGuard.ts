import type { FastifyRequest, FastifyReply } from 'fastify';
import { prisma } from './prisma.js';

export async function adminGuard(request: FastifyRequest, reply: FastifyReply) {
  const adminId = (request as { adminId?: string }).adminId;
  if (!adminId) {
    return reply.status(401).send({ error: 'Unauthorized' });
  }

  const admin = await prisma.adminUser.findUnique({
    where: { id: adminId },
  });

  if (!admin || !admin.isActive) {
    return reply.status(401).send({ error: 'Unauthorized' });
  }
}
