import type { FastifyInstance } from 'fastify';
import { prisma } from '../../lib/prisma.js';

export async function adminLeadsRoutes(app: FastifyInstance) {
  app.get('/', async (request, reply) => {
    const { page = '1', limit = '20', intent } = request.query as {
      page?: string;
      limit?: string;
      intent?: string;
    };
    const skip = (Math.max(1, parseInt(page, 10)) - 1) * Math.min(50, Math.max(1, parseInt(limit, 10)));
    const take = Math.min(50, Math.max(1, parseInt(limit, 10)));

    const where = intent && ['demand', 'offer', 'neutral'].includes(intent)
      ? { intentType: intent }
      : {};

    const [leads, total] = await Promise.all([
      prisma.leadPost.findMany({
        where,
        include: { group: true },
        orderBy: { publishedAt: 'desc' },
        skip,
        take,
      }),
      prisma.leadPost.count({ where }),
    ]);

    return {
      items: leads.map((l) => ({
        id: l.id,
        service: null,
        matchedGeo: true,
        postDate: l.publishedAt,
        isRelevant: l.relevanceScore >= 0.5,
        relevanceScore: l.relevanceScore,
        intentType: l.intentType ?? 'neutral',
        intentScore: l.intentScore ?? 0,
        postUrl: `https://vk.com/wall${l.vkOwnerId}_${l.vkPostId}`,
        text: l.text.slice(0, 200) + (l.text.length > 200 ? '...' : ''),
      })),
      total,
      page: parseInt(page, 10) || 1,
      limit: take,
    };
  });
}
