// User & Auth
export interface VKUser {
  id: number;
  first_name: string;
  last_name: string;
  photo_200?: string;
}

export interface AuthPayload {
  vk_user_id: number;
  vk_access_token_settings?: string[];
  vk_app_id: number;
  sign: string;
}

// Plans & Subscriptions
export type PlanType = 'trial' | 'paid_3d' | 'paid_30d';

export interface Plan {
  id: string;
  type: PlanType;
  durationDays: number;
  price?: number; // копейки
}

export const PLAN_TRIAL_DURATION_HOURS = 1;
export const PLAN_3D_DAYS = 3;
export const PLAN_30D_DAYS = 30;

// Payments
export type PaymentStatus = 'pending' | 'succeeded' | 'failed' | 'canceled';

export interface Payment {
  id: string;
  userId: string;
  planId: string;
  amount: number;
  status: PaymentStatus;
  yookassaPaymentId?: string;
}

// Search
export interface SearchRequest {
  id: string;
  userId: string;
  query: string;
  service: string;
  createdAt: Date;
}

export interface LeadPost {
  id: string;
  groupId: string;
  vkPostId: string;
  text: string;
  publishedAt: Date;
  authorId?: string;
  relevanceScore: number; // 0-1, поиск vs предложение
}

export interface SearchResult {
  posts: LeadPost[];
  total: number;
  query: string;
}

// Geo filter - СПб и ЛО
export const GEO_KEYWORDS = [
  'санкт-петербург',
  'спб',
  'петербург',
  'ленинградская область',
  'ленинградская обл',
  'ленинградской области',
  'ленинградской обл',
  'ленинградская',
  'питер',
] as const;

// SEO templates for lead detection
export const LEAD_TEMPLATES = [
  'нужен {service}',
  'нужна {service}',
  'нужно {service}',
  'ищу {service}',
  'ищем {service}',
  'посоветуйте {service}',
  'посоветуйте хорошего {service}',
  'подскажите {service}',
  'рекомендуйте {service}',
  'кто может {service}',
  'кто делает {service}',
  'кто оказывает {service}',
  'ищу специалиста по {service}',
  'нужен специалист {service}',
] as const;

// Max age of posts in days
export const MAX_POST_AGE_DAYS = 14;
