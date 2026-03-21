/**
 * Unified service taxonomy for worker enrichment and search.
 * Single source of truth for categories and expanded search terms.
 */

export interface ServiceCategoryDef {
  id: string;
  /** Terms user might type to match this category */
  userQueryTerms: string[];
  /** Expanded terms for search (include synonyms, related services) */
  searchTerms: string[];
}

export const SERVICE_TAXONOMY: ServiceCategoryDef[] = [
  {
    id: 'electrician',
    userQueryTerms: ['электрик', 'электрика', 'электричество', 'проводка', 'розетки', 'люстра', 'автомат', 'штробление'],
    searchTerms: ['электрик', 'электрика', 'проводка', 'розетк', 'люстр', 'автомат', 'штробл', 'перенос розеток', 'замена розеток', 'провод', 'вызов электрика'],
  },
  {
    id: 'plumber',
    userQueryTerms: ['сантехник', 'сантехника', 'кран', 'трубы', 'течь', 'смеситель', 'унитаз', 'раковина', 'течет кран'],
    searchTerms: ['сантехник', 'сантехника', 'кран', 'труб', 'течь', 'смесител', 'унитаз', 'раковин', 'замена труб', 'протечк'],
  },
  {
    id: 'handyman',
    userQueryTerms: ['мастер на час', 'мастер', 'повесить', 'собрать', 'прикрутить', 'шкаф', 'полку', 'мебель', 'повесить шкаф'],
    searchTerms: ['мастер на час', 'повесить', 'собрать', 'прикрутить', 'шкаф', 'полк', 'мебел', 'сборка', 'установк'],
  },
  {
    id: 'renovation',
    userQueryTerms: ['ремонт', 'отделка', 'штукатур', 'плитка', 'обои', 'стены', 'ванная', 'ремонт ванной', 'ремонт квартиры'],
    searchTerms: ['ремонт', 'отделк', 'штукатур', 'плитк', 'обои', 'стен', 'ванн', 'ремонт ванной', 'ремонт кухни'],
  },
  {
    id: 'air_conditioning',
    userQueryTerms: ['кондиционер', 'сплит', 'климат', 'кондер', 'установка кондиционера'],
    searchTerms: ['кондиционер', 'сплит', 'установка кондиционер', 'заправка', 'чистка'],
  },
  {
    id: 'windows',
    userQueryTerms: ['окна', 'окно', 'остекление', 'балкон'],
    searchTerms: ['окн', 'остекл', 'балкон', 'пвх'],
  },
  {
    id: 'doors',
    userQueryTerms: ['двери', 'дверь', 'установка дверей', 'межкомнатные'],
    searchTerms: ['двер', 'установка двери', 'межкомнатн'],
  },
  {
    id: 'ceilings',
    userQueryTerms: ['потолок', 'натяжной потолок', 'гипсокартон', 'натяжной'],
    searchTerms: ['потолок', 'натяжн', 'гипсокартон'],
  },
  {
    id: 'kitchen_installation',
    userQueryTerms: ['кухня', 'сборка кухни', 'кухонный гарнитур', 'сборка кухни'],
    searchTerms: ['кухн', 'сборка кухни', 'гарнитур'],
  },
  {
    id: 'appliance_installation',
    userQueryTerms: ['установка техники', 'подключить', 'холодильник', 'стиральная', 'посудомоечная', 'вытяжка'],
    searchTerms: ['установк', 'подключ', 'холодильник', 'стиральн', 'посудомо', 'вытяжк'],
  },
  {
    id: 'other',
    userQueryTerms: ['услуги', 'мастер', 'помощь', 'ремонт'],
    searchTerms: ['услуг', 'мастер', 'ремонт', 'нужен', 'ищу'],
  },
];

/** Detect category and tags for a post text (worker enrichment) */
export function detectServiceCategory(text: string): { category: string | null; tags: string[] } {
  const lower = text.toLowerCase().trim();
  if (!lower) return { category: null, tags: [] };

  let bestMatch: { category: string; score: number; tags: string[] } | null = null;

  for (const def of SERVICE_TAXONOMY) {
    if (def.id === 'other') continue;
    let score = 0;
    const matchedTerms: string[] = [];
    for (const term of def.searchTerms) {
      if (lower.includes(term)) {
        score += term.length > 4 ? 2 : 1;
        matchedTerms.push(term);
      }
    }
    if (score > 0 && (!bestMatch || score > bestMatch.score)) {
      bestMatch = { category: def.id, score, tags: [...new Set(matchedTerms)].slice(0, 10) };
    }
  }

  if (bestMatch) return { category: bestMatch.category, tags: bestMatch.tags };
  return { category: null, tags: [] };
}

/** Normalize user query to category and get expanded search terms (search) */
export function resolveQueryToSearchTerms(query: string): {
  matchedCategory: string | null;
  expandedTerms: string[];
} {
  const lower = query.toLowerCase().trim();
  if (!lower) return { matchedCategory: null, expandedTerms: [] };

  for (const def of SERVICE_TAXONOMY) {
    if (def.id === 'other') continue;
    for (const term of def.userQueryTerms) {
      if (lower.includes(term) || term.includes(lower)) {
        const expandedTerms = [lower, ...def.searchTerms];
        const seen = new Set<string>();
        return {
          matchedCategory: def.id,
          expandedTerms: expandedTerms.filter((t) => {
            if (seen.has(t)) return false;
            seen.add(t);
            return t.length >= 2;
          }),
        };
      }
    }
  }

  return { matchedCategory: null, expandedTerms: [lower] };
}
