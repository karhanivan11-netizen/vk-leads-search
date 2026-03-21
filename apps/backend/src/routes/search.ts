import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { prisma } from '../lib/prisma.js';
import { canAccessLeads } from '../lib/access.js';
import { resolveQueryToSearchTerms } from '@vk-leads/shared';

const SEARCH_DAYS = 5;
const searchQuerySchema = z.object({
  q: z.string().min(1).max(200),
  service: z.string().min(1).max(100).optional(),
});

export async function searchRoutes(app: FastifyInstance) {
  app.get('/', async (request, reply) => {
    const userId = (request as { userId?: string }).userId;
    if (!userId) return reply.status(401).send({ error: 'Unauthorized' });

    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: { trialEndsAt: true, accessEndsAt: true },
    });

    const hasAccess = canAccessLeads(user);
    console.log(`[search] subscription active=${hasAccess ? 'yes' : 'no'}`);

    if (!hasAccess) {
      return reply.status(403).send({ error: 'SUBSCRIPTION_REQUIRED' });
    }

    const parsed = searchQuerySchema.safeParse(request.query);
    if (!parsed.success) {
      return reply.status(400).send({ error: 'Invalid query', details: parsed.error.flatten() });
    }

    const { q, service } = parsed.data;
    const query = service ? `${q} ${service}` : q;

    const { matchedCategory, expandedTerms } = resolveQueryToSearchTerms(q);
    const termsToSearch = expandedTerms.length > 0 ? expandedTerms : [q];
    console.log(`[search] query=${q} normalizedCategory=${matchedCategory ?? '-'} expandedTerms=${JSON.stringify(termsToSearch.slice(0, 8))}`);

    const since = new Date();
    since.setDate(since.getDate() - SEARCH_DAYS);

    const textConditions = termsToSearch.map((term) => ({
      text: { contains: term, mode: 'insensitive' as const },
    }));

    const where = {
      OR: textConditions,
      publishedAt: { gte: since },
    };

    const beforeCount = await prisma.leadPost.count({ where });
    console.log(`[search] db records before ranking=${beforeCount}`);

    const posts = await prisma.leadPost.findMany({
      where,
      include: { group: true },
      take: 100,
    });

    const sorted = [...posts].sort((a, b) => {
      const intentOrder = { demand: 0, neutral: 1, offer: 2 };
      const aIntent = intentOrder[a.intentType as keyof typeof intentOrder] ?? 1;
      const bIntent = intentOrder[b.intentType as keyof typeof intentOrder] ?? 1;
      if (aIntent !== bIntent) return aIntent - bIntent;

      const aCatMatch = matchedCategory && a.serviceCategory === matchedCategory ? 1 : 0;
      const bCatMatch = matchedCategory && b.serviceCategory === matchedCategory ? 1 : 0;
      if (aCatMatch !== bCatMatch) return bCatMatch - aCatMatch;

      const aTags = (a.serviceTags as string[]) ?? [];
      const bTags = (b.serviceTags as string[]) ?? [];
      const aTagMatch = termsToSearch.filter((t) => aTags.some((tag) => tag.includes(t) || t.includes(tag))).length;
      const bTagMatch = termsToSearch.filter((t) => bTags.some((tag) => tag.includes(t) || t.includes(tag))).length;
      if (aTagMatch !== bTagMatch) return bTagMatch - aTagMatch;

      const aDate = new Date(a.publishedAt).getTime();
      const bDate = new Date(b.publishedAt).getTime();
      if (aDate !== bDate) return bDate - aDate;
      return (b.relevanceScore ?? 0) - (a.relevanceScore ?? 0);
    });

    const final = sorted.slice(0, 50);
    console.log(`[search] final results=${final.length}`);

    await prisma.searchRequest.create({
      data: { userId, query, service: service ?? q },
    });

    return {
      posts: final.map((p) => ({
        id: p.id,
        text: p.text,
        group: { name: p.group.name ?? undefined, screenName: p.group.screenName ?? undefined },
        source: {
          model: 'LeadPost',
          groupId: p.group.id,
          groupName: p.group.name,
          vkGroupId: p.group.vkGroupId.toString(),
          vkPostId: p.vkPostId,
        },
        link: `https://vk.com/wall-${p.group.vkGroupId.toString()}_${p.vkPostId}`,
        publishedAt: p.publishedAt,
        createdAt: p.createdAt,
        relevanceScore: p.relevanceScore,
        intentType: p.intentType,
        intentScore: p.intentScore,
        serviceCategory: p.serviceCategory ?? undefined,
        serviceTags: (p.serviceTags as string[]) ?? undefined,
        matchedCategory: matchedCategory ?? undefined,
        matchedTerms: termsToSearch,
      })),
      total: final.length,
      query,
    };
  });
}
