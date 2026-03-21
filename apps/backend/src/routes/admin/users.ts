import type { FastifyInstance } from 'fastify';
import { prisma } from '../../lib/prisma.js';

export async function adminUsersRoutes(app: FastifyInstance) {
  app.get('/', async () => {
    const users = await prisma.user.findMany({
      include: {
        subscriptions: {
          where: { isActive: true, expiresAt: { gt: new Date() } },
          orderBy: { expiresAt: 'desc' },
          take: 1,
        },
      },
      orderBy: { createdAt: 'desc' },
    });

    return users.map((u) => {
      const sub = u.subscriptions[0];
      return {
        id: u.id,
        vkUserId: u.vkUserId,
        trialUsed: !!u.trialUsedAt,
        trialEndsAt: u.trialUsedAt
          ? new Date(u.trialUsedAt.getTime() + 60 * 60 * 1000)
          : null,
        accessEndsAt: sub?.expiresAt ?? null,
        createdAt: u.createdAt,
      };
    });
  });
}
