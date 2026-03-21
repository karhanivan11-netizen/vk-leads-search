import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();
const VK_API_VERSION = '5.199';
const VK_ACCESS_TOKEN = (process.env.VK_ACCESS_TOKEN ?? '').trim();

const DISCOVER_KEYWORDS = [
  'подслушано',
  'услуги спб',
  'ремонт спб',
  'электрик спб',
  'сантехник спб',
  'мастер на час спб',
  'спб',
  'мурино',
  'кудрово',
  'девяткино',
  'ленобласть',
  'питер услуги',
];

const MAX_GROUPS_PER_KEYWORD = 20;

interface VKGroupItem {
  id: number;
  name?: string;
  screen_name?: string;
}

async function vkGroupsSearch(q: string, count = 20): Promise<VKGroupItem[]> {
  if (!VK_ACCESS_TOKEN) return [];
  const url = new URL('https://api.vk.com/method/groups.search');
  url.searchParams.set('q', q);
  url.searchParams.set('count', String(count));
  url.searchParams.set('v', VK_API_VERSION);
  url.searchParams.set('access_token', VK_ACCESS_TOKEN);

  const res = await fetch(url.toString());
  const data = await res.json();
  if (data.error) {
    console.error('[discover] groups.search error:', data.error);
    return [];
  }
  return data.response?.items ?? [];
}

async function validateGroupWall(vkGroupId: string): Promise<{ ok: boolean; errorCode?: number; errorMsg?: string; postCount?: number }> {
  if (!VK_ACCESS_TOKEN) return { ok: false };
  const ownerId = `-${vkGroupId}`;
  const url = new URL('https://api.vk.com/method/wall.get');
  url.searchParams.set('owner_id', ownerId);
  url.searchParams.set('count', '5');
  url.searchParams.set('filter', 'owner');
  url.searchParams.set('v', VK_API_VERSION);
  url.searchParams.set('access_token', VK_ACCESS_TOKEN);

  const res = await fetch(url.toString());
  const data = await res.json();

  if (data.error) {
    return { ok: false, errorCode: data.error.error_code, errorMsg: data.error.error_msg };
  }

  const items = data.response?.items ?? [];
  const withText = items.filter((p: { text?: string }) => (p?.text ?? '').trim().length > 0);
  return { ok: true, postCount: withText.length };
}

export interface DiscoverStats {
  keywordsSearched: number;
  groupsFound: number;
  groupsValidated: number;
  groupsDenied: number;
  groupsAdded: number;
  groupsUpdated: number;
}

export async function discoverGroups(): Promise<DiscoverStats> {
  const stats: DiscoverStats = {
    keywordsSearched: 0,
    groupsFound: 0,
    groupsValidated: 0,
    groupsDenied: 0,
    groupsAdded: 0,
    groupsUpdated: 0,
  };

  if (!VK_ACCESS_TOKEN) {
    console.error('[discover] VK_ACCESS_TOKEN is missing. Add it to .env in project root. See .env.example');
    return stats;
  }

  const seenIds = new Set<string>();

  for (const keyword of DISCOVER_KEYWORDS) {
    stats.keywordsSearched++;
    console.log(`[discover] keyword=${keyword}`);

    const items = await vkGroupsSearch(keyword, MAX_GROUPS_PER_KEYWORD);
    for (const item of items) {
      const vkGroupIdStr = String(item.id);
      if (seenIds.has(vkGroupIdStr)) continue;
      seenIds.add(vkGroupIdStr);

      stats.groupsFound++;
      console.log(`[discover] group=${vkGroupIdStr} found name=${item.name ?? '-'}`);

      const validation = await validateGroupWall(vkGroupIdStr);

      const now = new Date();
      const updateData = {
        name: item.name ?? null,
        screenName: item.screen_name ?? null,
        lastCheckAt: now,
        lastErrorCode: validation.errorCode ?? null,
        lastErrorMessage: validation.errorMsg ?? null,
      };

      const existing = await prisma.group.findUnique({
        where: { vkGroupId: BigInt(item.id) },
      });

      if (validation.ok) {
        stats.groupsValidated++;
        console.log(`[discover] group=${vkGroupIdStr} access=ok posts=${validation.postCount ?? 0}`);

        if (existing) {
          await prisma.group.update({
            where: { vkGroupId: BigInt(item.id) },
            data: { ...updateData, status: 'validated', isActive: true },
          });
          stats.groupsUpdated++;
        } else {
          await prisma.group.create({
            data: {
              vkGroupId: BigInt(item.id),
              status: 'validated',
              isActive: true,
              ...updateData,
            },
          });
          stats.groupsAdded++;
        }
      } else {
        stats.groupsDenied++;
        console.log(`[discover] group=${vkGroupIdStr} access=denied code=${validation.errorCode ?? '-'} msg=${validation.errorMsg ?? '-'}`);

        if (existing) {
          await prisma.group.update({
            where: { vkGroupId: BigInt(item.id) },
            data: { ...updateData, status: 'denied', isActive: false },
          });
          stats.groupsUpdated++;
        } else {
          await prisma.group.create({
            data: {
              vkGroupId: BigInt(item.id),
              status: 'denied',
              isActive: false,
              ...updateData,
            },
          });
          stats.groupsAdded++;
        }
      }

      await new Promise((r) => setTimeout(r, 250));
    }

    await new Promise((r) => setTimeout(r, 500));
  }

  console.log('[discover] Done:', stats);
  return stats;
}
