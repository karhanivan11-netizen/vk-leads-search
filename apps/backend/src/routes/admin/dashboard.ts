import type { FastifyInstance } from 'fastify';
import { prisma } from '../../lib/prisma.js';
import { MAX_POST_AGE_DAYS } from '@vk-leads/shared';

export async function adminDashboardRoutes(app: FastifyInstance) {
  app.get('/', async () => {
    const [
      totalUsers,
      totalLeads,
      totalGroups,
      activeGroups,
      activeSubscriptions,
    ] = await Promise.all([
      prisma.user.count(),
      prisma.leadPost.count(),
      prisma.group.count(),
      prisma.group.count({ where: { isActive: true } }),
      prisma.subscription.count({
        where: { isActive: true, expiresAt: { gt: new Date() } },
      }),
    ]);

    const since24h = new Date();
    since24h.setHours(since24h.getHours() - 24);
    const since5d = new Date();
    since5d.setDate(since5d.getDate() - MAX_POST_AGE_DAYS);

    const [leadsLast24h, leadsLast5d] = await Promise.all([
      prisma.leadPost.count({ where: { publishedAt: { gte: since24h } } }),
      prisma.leadPost.count({ where: { publishedAt: { gte: since5d } } }),
    ]);

    return {
      totalUsers,
      totalActiveSubscriptions: activeSubscriptions,
      totalLeads,
      totalGroups,
      activeGroups,
      leadsLast24h,
      leadsLast5d,
    };
  });
}
