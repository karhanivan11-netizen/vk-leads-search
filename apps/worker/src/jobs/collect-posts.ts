import { PrismaClient } from '@prisma/client';
import { GEO_KEYWORDS, MAX_POST_AGE_DAYS, detectIntent, getIntentThreshold, detectServiceCategory } from '@vk-leads/shared';
import { processPostForCandidates } from '../lib/serviceCandidate.js';

const prisma = new PrismaClient();

const VK_API_VERSION = '5.199';
const VK_ACCESS_TOKEN = (process.env.VK_ACCESS_TOKEN ?? '').trim();
const DEBUG_LEADS = process.env.DEBUG_LEADS === 'true';

/** Normalize VK group ID: "123", "club123", "public123" -> 123 */
function normalizeVkGroupId(input: string | bigint): string {
  const s = String(input).toLowerCase().replace(/^public/, '').replace(/^club/, '').trim();
  const num = s.replace(/\D/g, '');
  return num || s;
}

/** Debug: test VK API with a single group */
async function testVkApi(groupId: string): Promise<void> {
  const ownerId = `-${normalizeVkGroupId(groupId)}`;
  console.log(`[VK test] groupId=${groupId} -> owner_id=${ownerId}`);

  const url = new URL('https://api.vk.com/method/wall.get');
  url.searchParams.set('owner_id', ownerId);
  url.searchParams.set('count', '5');
  url.searchParams.set('filter', 'owner');
  url.searchParams.set('v', VK_API_VERSION);
  url.searchParams.set('access_token', VK_ACCESS_TOKEN);

  const res = await fetch(url.toString());
  const data = await res.json();

  if (data.error) {
    console.error('[VK test] API error:', {
      error_code: data.error.error_code,
      error_msg: data.error.error_msg,
      full: data.error,
    });
    return;
  }

  const items = data.response?.items ?? [];
  console.log(`[VK test] items.length=${items.length}`);
  if (items.length > 0 && items[0].text) {
    const preview = items[0].text.slice(0, 80).replace(/\n/g, ' ');
    console.log(`[VK test] first post preview: "${preview}..."`);
  } else if (items.length === 0) {
    console.log('[VK test] Group has no posts or inaccessible');
  }
}

// Keywords that indicate service OFFERING (not search) - low relevance
const OFFER_KEYWORDS = [
  'оказываю', 'предлагаю', 'выполню', 'сделаю', 'работаю',
  'услуги', 'звоните', 'напишите', 'телефон', 'вацап', 'whatsapp', 'telegram', 'тг',
];

function hasGeoMatch(text: string): boolean {
  const lower = text.toLowerCase();
  return GEO_KEYWORDS.some((kw) => lower.includes(kw));
}

const LEAD_PATTERNS = [
  'нужен', 'нужна', 'нужно', 'ищу', 'ищем',
  'посоветуйте', 'подскажите', 'рекомендуйте',
  'кто может', 'кто делает', 'кто оказывает',
  'ищу специалиста', 'нужен специалист',
];

function matchesLeadTemplate(text: string): boolean {
  const lower = text.toLowerCase();
  return LEAD_PATTERNS.some((p) => lower.includes(p));
}

function hasOfferKeywords(text: string): boolean {
  const lower = text.toLowerCase();
  return OFFER_KEYWORDS.some((kw) => lower.includes(kw));
}

function calculateRelevance(text: string): number {
  let score = 0.5;
  if (matchesLeadTemplate(text)) score += 0.4;
  if (hasOfferKeywords(text)) score -= 0.5;
  if (hasGeoMatch(text)) score += 0.1;
  return Math.max(0, Math.min(1, score));
}

interface VKPost {
  id: number;
  owner_id: number;
  text: string;
  date: number;
}

interface FetchResult {
  posts: VKPost[];
  error?: { code: number; msg: string };
}

async function fetchGroupPosts(groupId: string, count = 50): Promise<FetchResult> {
  if (!VK_ACCESS_TOKEN) return { posts: [] };

  const ownerId = `-${normalizeVkGroupId(groupId)}`;
  const url = new URL('https://api.vk.com/method/wall.get');
  url.searchParams.set('owner_id', ownerId);
  url.searchParams.set('count', String(count));
  url.searchParams.set('filter', 'owner');
  url.searchParams.set('v', VK_API_VERSION);
  url.searchParams.set('access_token', VK_ACCESS_TOKEN);

  const res = await fetch(url.toString());
  const data = await res.json();

  if (data.error) {
    const err = { code: data.error.error_code, msg: data.error.error_msg };
    console.log(`[worker] group=${groupId} access=denied vk_error_code=${err.code} msg=${err.msg}`);
    return { posts: [], error: err };
  }

  const items = (data.response?.items ?? []).filter((p: { text?: string }) => (p?.text ?? '').trim().length > 0);
  console.log(`[worker] group=${groupId} access=ok posts=${items.length}`);
  return { posts: items };
}

export interface CollectStats {
  groups: number;
  groupsActive: number;
  postsFetched: number;
  postsAfterGeo: number;
  postsAfterRelevance: number;
  intentDemand: number;
  intentOffer: number;
  intentNeutral: number;
  leadsSaved: number;
  candidatesProcessed: number;
  vkTokenSet: boolean;
}

export async function collectPosts(): Promise<CollectStats> {
  const stats: CollectStats = {
    groups: 0,
    groupsActive: 0,
    postsFetched: 0,
    postsAfterGeo: 0,
    postsAfterRelevance: 0,
    intentDemand: 0,
    intentOffer: 0,
    intentNeutral: 0,
    leadsSaved: 0,
    candidatesProcessed: 0,
    vkTokenSet: !!VK_ACCESS_TOKEN,
  };

  const allGroups = await prisma.group.findMany();
  stats.groups = allGroups.length;

  const groups = await prisma.group.findMany({
    where: {
      isActive: true,
      OR: [{ status: 'validated' }, { status: null }],
    },
  });
  stats.groupsActive = groups.length;

  console.log(`[collect] Groups: ${stats.groups} total, ${stats.groupsActive} active`);
  if (!VK_ACCESS_TOKEN) {
    console.error('[collect] VK_ACCESS_TOKEN is missing. Add it to .env in project root. See .env.example');
    return stats;
  }
  console.log(`[collect] VK_ACCESS_TOKEN: length=${VK_ACCESS_TOKEN.length}, prefix=${VK_ACCESS_TOKEN.slice(0, 5)}...`);

  if (stats.groupsActive > 0) {
    const firstGroup = groups[0];
    const firstId = normalizeVkGroupId(String(firstGroup.vkGroupId));
    console.log(`[collect] First group: raw=${firstGroup.vkGroupId} -> normalized=${firstId} -> owner_id=-${firstId}`);
    await testVkApi(firstId);
  }
  if (stats.groupsActive === 0) {
    console.warn('[collect] No active groups. Add groups in /admin/groups');
    return stats;
  }

  const since = new Date();
  since.setDate(since.getDate() - MAX_POST_AGE_DAYS);
  const sinceTs = Math.floor(since.getTime() / 1000);

  const skipGeo = DEBUG_LEADS;
  const skipRelevance = DEBUG_LEADS;
  const skipIntent = DEBUG_LEADS;
  const neutralSamples: string[] = [];
  const NEUTRAL_LOG_LIMIT = 10;

  let groupIdx = 0;
  for (const group of groups) {
    groupIdx++;
    const vkGroupIdStr = String(group.vkGroupId);
    const normalizedId = normalizeVkGroupId(vkGroupIdStr);
    const ownerId = `-${normalizedId}`;
    console.log(`[collect] Group ${groupIdx}/${groups.length}: raw=${vkGroupIdStr} -> owner_id=${ownerId}`);

    try {
      const { posts, error } = await fetchGroupPosts(normalizedId, 50);
      if (error) {
        console.log(`[worker] group=${normalizedId} skipped reason=access_denied vk_error_code=${error.code}`);
        await prisma.group.update({
          where: { id: group.id },
          data: {
            status: 'denied',
            isActive: false,
            lastCheckAt: new Date(),
            lastErrorCode: error.code,
            lastErrorMessage: error.msg,
          },
        });
        continue;
      }
      stats.postsFetched += posts.length;
      console.log(`[worker] fetched=${posts.length} group=${normalizedId}`);

      const recentPosts = skipGeo ? posts : posts.filter((p) => p.date >= sinceTs);
      if (posts.length > 0 && recentPosts.length === 0 && !skipGeo) {
        console.log(`[collect]   all posts older than ${MAX_POST_AGE_DAYS} days, skipping`);
      }
      if (skipGeo && posts.length > 0 && recentPosts.length === posts.length) {
        console.log(`[collect]   DEBUG: using all ${posts.length} posts (date filter bypassed)`);
      }

      let groupAfterGeo = 0;
      let groupAfterRelevance = 0;
      let groupCandidates = 0;
      let groupLeadsSaved = 0;
      let skipReasons: Record<string, number> = { geo: 0, relevance: 0, intent: 0, empty_text: 0 };

      for (const post of recentPosts) {
        const geoMatch = hasGeoMatch(post.text);
        if (!skipGeo && !geoMatch) {
          skipReasons.geo++;
          continue;
        }
        stats.postsAfterGeo++;
        groupAfterGeo++;

        const relevanceScore = skipRelevance ? 0.9 : calculateRelevance(post.text);
        if (!skipRelevance && relevanceScore < 0.3) {
          skipReasons.relevance++;
          continue;
        }
        stats.postsAfterRelevance++;
        groupAfterRelevance++;

        const { intent, confidence } = detectIntent(post.text);
        if (intent === 'demand') stats.intentDemand++;
        else if (intent === 'offer') stats.intentOffer++;
        else {
          stats.intentNeutral++;
          if (neutralSamples.length < NEUTRAL_LOG_LIMIT) {
            neutralSamples.push(post.text.slice(0, 120).replace(/\n/g, ' '));
          }
        }

        const threshold = getIntentThreshold(post.text);
        const isDemandLead = intent === 'demand' && confidence >= threshold;
        if (!skipIntent && !isDemandLead) {
          skipReasons.intent++;
          continue;
        }

        const text = (post.text ?? '').trim();
        if (!text) {
          skipReasons.empty_text++;
          continue;
        }
        const { category: serviceCategory, tags: serviceTags } = detectServiceCategory(text);
        const tagsJson = serviceTags.length > 0 ? serviceTags : undefined;
        const leadPost = await prisma.leadPost.upsert({
          where: {
            groupId_vkPostId: {
              groupId: group.id,
              vkPostId: String(post.id),
            },
          },
          create: {
            groupId: group.id,
            vkPostId: String(post.id),
            vkOwnerId: BigInt(post.owner_id),
            text,
            publishedAt: new Date(post.date * 1000),
            relevanceScore,
            intentType: intent,
            intentScore: confidence,
            serviceCategory: serviceCategory ?? undefined,
            ...(tagsJson && { serviceTags: tagsJson }),
          },
          update: {
            relevanceScore,
            intentType: intent,
            intentScore: confidence,
            serviceCategory: serviceCategory ?? undefined,
            ...(tagsJson && { serviceTags: tagsJson }),
          },
        });
        stats.leadsSaved++;
        groupLeadsSaved++;
        if (groupLeadsSaved <= 3) {
          console.log(`[worker] saved post group=${normalizedId} id=${post.id} category=${serviceCategory ?? '-'} tags=${JSON.stringify(serviceTags)} text_preview="${text.slice(0, 50).replace(/\n/g, ' ')}..."`);
        }

        if ((relevanceScore >= 0.5 || skipRelevance) && (isDemandLead || skipIntent)) {
          try {
            await processPostForCandidates(prisma, {
              id: leadPost.id,
              groupId: leadPost.groupId,
              vkPostId: leadPost.vkPostId,
              text: leadPost.text,
              publishedAt: leadPost.publishedAt,
              relevanceScore: leadPost.relevanceScore,
            });
            stats.candidatesProcessed++;
            groupCandidates++;
          } catch (err) {
            console.warn('[collect] Service candidate extraction failed:', err);
          }
        }
      }

      console.log(`[worker] saved=${groupLeadsSaved} skipped=${groupAfterGeo - groupLeadsSaved} skip_reason=${JSON.stringify(skipReasons)} group=${normalizedId} pipeline: afterGeo=${groupAfterGeo} afterRelevance=${groupAfterRelevance}`);

      await prisma.group.update({
        where: { id: group.id },
        data: { lastScrapedAt: new Date() },
      });
    } catch (err) {
      console.error(`[collect] Error processing group ${group.vkGroupId}:`, err);
    }
  }

  console.log('[worker] fetched=', stats.postsFetched, 'saved=', stats.leadsSaved, 'skipped=', stats.postsFetched - stats.leadsSaved);
  console.log('[collect] Done:', {
    postsFetched: stats.postsFetched,
    postsAfterGeo: stats.postsAfterGeo,
    postsAfterRelevance: stats.postsAfterRelevance,
    intentDemand: stats.intentDemand,
    intentOffer: stats.intentOffer,
    intentNeutral: stats.intentNeutral,
    leadsSaved: stats.leadsSaved,
    candidatesProcessed: stats.candidatesProcessed,
    debugMode: DEBUG_LEADS,
  });
  if (stats.postsFetched > 0 && stats.leadsSaved === 0) {
    console.log('[collect] Hint: posts fetched but none saved. Try DEBUG_LEADS=true to bypass geo/relevance filters.');
  }
  if (stats.leadsSaved > 0 && stats.candidatesProcessed === 0) {
    console.log('[collect] Hint: leads saved but no candidates. Extraction may need demand-like text (нужен, ищу, etc).');
  }
  if (neutralSamples.length > 0) {
    console.log('[collect] Neutral samples (for analysis):');
    neutralSamples.forEach((s, i) => console.log(`  ${i + 1}. "${s}..."`));
  }

  return stats;
}
