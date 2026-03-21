import type { PrismaClient } from '@prisma/client';
import { extractServiceCandidates } from '@vk-leads/shared';

const MAX_EXAMPLES = 10;

export interface PostContext {
  id: string;
  groupId: string;
  vkPostId: string;
  text: string;
  publishedAt: Date;
  relevanceScore: number;
}

export async function processPostForCandidates(
  prisma: PrismaClient,
  post: PostContext
): Promise<void> {
  if (post.relevanceScore < 0.5) return;

  const candidates = extractServiceCandidates(post.text);
  if (candidates.length === 0) return;

  const dayStr = post.publishedAt.toISOString().slice(0, 10);
  const example = {
    postId: post.id,
    groupId: post.groupId,
    vkPostId: post.vkPostId,
    text: post.text.slice(0, 300),
    publishedAt: post.publishedAt.toISOString(),
  };

  for (const { normalized } of candidates) {
    if (!normalized) continue;

    const existing = await prisma.serviceCandidate.findUnique({
      where: { normalizedValue: normalized },
    });
    if (existing && existing.status !== 'pending') continue;

    const sourceIds: string[] = (existing?.sourceIds as string[]) ?? [];
    const dayDates: string[] = (existing?.dayDates as string[]) ?? [];
    const examples: typeof example[] = ((existing?.rawExamples as typeof example[]) ?? []);

    if (!sourceIds.includes(post.groupId)) sourceIds.push(post.groupId);
    if (!dayDates.includes(dayStr)) dayDates.push(dayStr);
    if (!examples.some((e) => e.postId === post.id)) {
      examples.unshift(example);
      if (examples.length > MAX_EXAMPLES) examples.pop();
    }

    await prisma.serviceCandidate.upsert({
      where: { normalizedValue: normalized },
      create: {
        normalizedValue: normalized,
        rawExamples: examples,
        sourceIds,
        dayDates,
        occurrences: 1,
        demandOccurrences: 1,
        sourceCount: sourceIds.length,
        sourceDays: dayDates.length,
      },
      update: {
        rawExamples: examples,
        sourceIds,
        dayDates,
        occurrences: { increment: 1 },
        demandOccurrences: { increment: 1 },
        sourceCount: sourceIds.length,
        sourceDays: dayDates.length,
        updatedAt: new Date(),
      },
    });
  }
}
