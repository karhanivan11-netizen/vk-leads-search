/**
 * Rule-based service extraction from demand posts.
 * Extracts potential service names after trigger phrases.
 */

const DEMAND_TRIGGERS = [
  'нужен',
  'нужна',
  'нужно',
  'ищу',
  'ищем',
  'посоветуйте',
  'подскажите',
  'рекомендуйте',
  'кто может',
  'кто делает',
  'кто оказывает',
  'требуется',
  'ищу специалиста',
  'нужен специалист',
  'ищу мастера',
  'нужен мастер',
];

const STOP_WORDS = new Set([
  'хороший',
  'хорошая',
  'хорошее',
  'хорошего',
  'хорошую',
  'срочно',
  'недорого',
  'пожалуйста',
  'кто-нибудь',
  'подскажите',
  'нужен',
  'нужна',
  'нужно',
  'ищу',
  'ищем',
  'посоветуйте',
  'рекомендуйте',
  'помощь',
  'работа',
  'услуга',
  'услуги',
]);

const NOISE_ALONE = new Set([
  'помощь',
  'мастер',
  'человек',
  'специалист',
  'работа',
  'работу',
  'работы',
  'услуга',
  'услуги',
  'ремонт',
]);

const MIN_LENGTH = 3;
const MAX_LENGTH = 80;

const PHONE_REGEX = /\+?\d[\d\s\-()]{7,}/g;
const PRICE_REGEX = /\d+\s*(руб|р\.|₽|тыс)/gi;
const GEO_REGEX = /(санкт-петербург|спб|петербург|ленинградск|питер|москва|мск)/gi;

export interface ExtractedCandidate {
  raw: string;
  normalized: string;
  trigger: string;
}

/**
 * Normalizes a candidate service name.
 */
export function normalizeCandidateServiceName(input: string): string {
  let s = input
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s\-]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  const words = s.split(/\s+/).filter((w) => !STOP_WORDS.has(w) && w.length >= 2);
  s = words.join(' ').trim();

  if (s.length < MIN_LENGTH || s.length > MAX_LENGTH) return '';
  if (NOISE_ALONE.has(s)) return '';

  return s;
}

/**
 * Extracts potential service names from demand-like text.
 */
export function extractServiceCandidates(text: string): ExtractedCandidate[] {
  const lower = text.toLowerCase();
  const results: ExtractedCandidate[] = [];
  const seen = new Set<string>();

  for (const trigger of DEMAND_TRIGGERS) {
    if (!lower.includes(trigger)) continue;

    const idx = lower.indexOf(trigger);
    const afterTrigger = text.slice(idx + trigger.length).trim();

    const extracted = extractPhraseAfterTrigger(afterTrigger);
    for (const raw of extracted) {
      const normalized = normalizeCandidateServiceName(raw);
      if (!normalized || seen.has(normalized)) continue;
      if (isNoise(raw, normalized)) continue;

      const isSubsumed = [...seen].some(
        (s) => s !== normalized && (s.includes(normalized) || normalized.includes(s))
      );
      if (isSubsumed) continue;

      seen.add(normalized);
      results.push({ raw, normalized, trigger });
    }
  }

  return results;
}

function extractPhraseAfterTrigger(afterTrigger: string): string[] {
  const cleaned = afterTrigger
    .replace(PHONE_REGEX, ' ')
    .replace(PRICE_REGEX, ' ')
    .replace(GEO_REGEX, ' ')
    .replace(/[.!?;\n]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  const parts = cleaned.split(/\s+(?:телефон|звоните|напишите|вацап|telegram|тг)\b/i);
  const first = (parts[0] ?? '').trim();

  if (first.length < MIN_LENGTH || first.length > MAX_LENGTH) return [];

  const words = first.split(/\s+/);
  const results: string[] = [];

  for (let len = 1; len <= Math.min(5, words.length); len++) {
    const phrase = words.slice(0, len).join(' ');
    if (phrase.length >= MIN_LENGTH) results.push(phrase);
  }

  return results.length ? [results[results.length - 1]] : [];
}

function isNoise(raw: string, normalized: string): boolean {
  if (normalized.length < MIN_LENGTH) return true;
  if (/^\d+$/.test(normalized)) return true;
  if (/^[а-яё]+$/.test(normalized) && normalized.length < 4) return true;

  const lower = raw.toLowerCase();
  if (lower.includes('телефон') || lower.includes('вацап') || lower.includes('telegram')) return true;
  if (lower.includes('звоните') || lower.includes('напишите')) return true;

  return false;
}
