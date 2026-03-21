/**
 * Rule-based intent detection for service posts.
 * demand = ищет услугу, offer = предлагает, neutral = обсуждение
 */

const DEMAND_TRIGGERS = [
  'нужен', 'нужна', 'нужно', 'ищу', 'ищем',
  'посоветуйте', 'подскажите', 'рекомендуйте',
  'кто может', 'кто делает', 'кто оказывает',
  'требуется', 'ищу специалиста', 'нужен специалист',
  'ищу мастера', 'нужен мастер', 'подскажите кто',
  'кто починит', 'кто сделает', 'кто установит',
  'есть кто', 'есть мастер', 'кто делал', 'кто знает',
  'где найти', 'подскажите контакты', 'нужен человек',
  'ищу контакты', 'есть проверенный', 'есть нормальный',
  'кто подскажет', 'подскажите проверенного', 'ищу проверенного',
];

const WEAK_DEMAND_TRIGGERS = [
  'есть кто', 'кто знает', 'где найти', 'есть проверенный',
  'есть нормальный', 'кто подскажет',
];

const OFFER_TRIGGERS = [
  'оказываю', 'предлагаю', 'выполню', 'сделаю', 'работаю',
  'услуги', 'звоните', 'напишите', 'телефон', 'вацап',
  'whatsapp', 'telegram', 'тг', 'продаю', 'продам',
  'выезд', 'выезжаю', 'выполняю', 'делаю ремонт',
  'работаю электриком', 'работаю сантехником',
  'опыт работы', 'стаж', 'гарантия',
];

const SERVICE_HINTS = [
  'электрик', 'сантехник', 'мастер', 'ремонт', 'установк',
  'почин', 'монтаж', 'отделк', 'плиточник', 'штукатур',
];

export type IntentType = 'demand' | 'offer' | 'neutral';

export interface IntentResult {
  intent: IntentType;
  confidence: number;
}

function getDynamicThreshold(text: string): number {
  const len = text.trim().length;
  if (len < 50) return 0.4;
  if (len < 150) return 0.5;
  return 0.55;
}

export function detectIntent(text: string): IntentResult {
  const lower = text.toLowerCase().trim();
  if (!lower) return { intent: 'neutral', confidence: 0 };

  let demandScore = 0;
  let offerScore = 0;
  let demandSignals = 0;

  for (const t of DEMAND_TRIGGERS) {
    if (lower.includes(t)) {
      demandScore += WEAK_DEMAND_TRIGGERS.includes(t) ? 0.25 : 0.3;
      demandSignals++;
    }
  }
  for (const t of OFFER_TRIGGERS) {
    if (lower.includes(t)) offerScore += 0.35;
  }

  const hasQuestion = /[?؟]/.test(text);
  const hasServiceHint = SERVICE_HINTS.some((h) => lower.includes(h));
  if (hasQuestion && hasServiceHint && offerScore < 0.35) {
    demandScore += 0.2;
  }
  if (demandSignals >= 2) {
    demandScore = Math.min(1, demandScore + 0.15);
  }

  demandScore = Math.min(1, demandScore);
  offerScore = Math.min(1, offerScore);

  if (offerScore > demandScore && offerScore >= 0.35) {
    return { intent: 'offer', confidence: offerScore };
  }
  if (demandScore > offerScore && demandScore >= 0.3) {
    return { intent: 'demand', confidence: demandScore };
  }
  if (demandScore >= 0.5) {
    return { intent: 'demand', confidence: demandScore };
  }
  if (demandScore >= 0.35 && hasQuestion && hasServiceHint) {
    return { intent: 'demand', confidence: Math.max(0.45, demandScore) };
  }

  return { intent: 'neutral', confidence: Math.max(demandScore, offerScore) };
}

export function getIntentThreshold(text: string): number {
  return getDynamicThreshold(text);
}
