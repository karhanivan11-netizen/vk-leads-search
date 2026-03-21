import { getApiUrl } from '../lib/apiConfig';

export type SessionType = 'admin' | 'user' | 'none';

export interface Session {
  type: SessionType;
  admin: { id: string; login: string } | null;
  user: { id: string; vkUserId: number } | null;
}

const SESSION_TIMEOUT_MS = 12000;

export async function fetchSession(): Promise<Session> {
  const base = await getApiUrl();
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), SESSION_TIMEOUT_MS);
  try {
    const res = await fetch(`${base}/api/v1/auth/session`, {
      credentials: 'include',
      signal: controller.signal,
    });
    clearTimeout(timeoutId);
    if (!res.ok) throw new Error('Session fetch failed');
    return res.json();
  } catch (e) {
    clearTimeout(timeoutId);
    throw e;
  }
}
