import crypto from 'crypto';

const ADMIN_COOKIE = 'admin_session';
const USER_COOKIE = 'user_session';
const MAX_AGE = 7 * 24 * 60 * 60; // 7 days

function getSecret(): string {
  const secret = process.env.ADMIN_SESSION_SECRET;
  if (secret && secret.length >= 16) return secret;
  if (process.env.NODE_ENV === 'production') {
    throw new Error('ADMIN_SESSION_SECRET must be set in production');
  }
  return 'dev_secret_change_in_production';
}

function sign(value: string): string {
  const secret = getSecret();
  const hmac = crypto.createHmac('sha256', secret);
  hmac.update(value);
  return `${value}.${hmac.digest('hex')}`;
}

function verify(signed: string): string | null {
  const parts = signed.split('.');
  if (parts.length !== 2) return null;
  const [value, sig] = parts;
  const expected = sign(value);
  if (crypto.timingSafeEqual(Buffer.from(signed), Buffer.from(expected))) {
    return value;
  }
  return null;
}

export function setAdminSession(reply: { setCookie: (name: string, value: string, opts?: object) => void }, adminId: string) {
  const signed = sign(adminId);
  const isProd = process.env.NODE_ENV === 'production';
  reply.setCookie(ADMIN_COOKIE, signed, {
    httpOnly: true,
    sameSite: isProd ? 'none' : 'lax',
    secure: isProd,
    path: '/',
    maxAge: MAX_AGE,
  });
}

export function getAdminSession(request: { cookies: Record<string, string | undefined> }): string | null {
  const cookie = request.cookies[ADMIN_COOKIE];
  if (!cookie) return null;
  return verify(cookie);
}

export function clearAdminSession(reply: { clearCookie: (name: string, opts?: object) => void }) {
  const isProd = process.env.NODE_ENV === 'production';
  reply.clearCookie(ADMIN_COOKIE, {
    path: '/',
    sameSite: isProd ? 'none' : 'lax',
    secure: isProd,
  });
}

export function setUserSession(reply: { setCookie: (name: string, value: string, opts?: object) => void }, userId: string) {
  const signed = sign(userId);
  const isProd = process.env.NODE_ENV === 'production';
  reply.setCookie(USER_COOKIE, signed, {
    httpOnly: true,
    sameSite: isProd ? 'none' : 'lax',
    secure: isProd,
    path: '/',
    maxAge: MAX_AGE,
  });
}

export function getUserSession(request: { cookies: Record<string, string | undefined> }): string | null {
  const cookie = request.cookies[USER_COOKIE];
  if (!cookie) return null;
  return verify(cookie);
}

export function clearUserSession(reply: { clearCookie: (name: string, opts?: object) => void }) {
  const isProd = process.env.NODE_ENV === 'production';
  reply.clearCookie(USER_COOKIE, {
    path: '/',
    sameSite: isProd ? 'none' : 'lax',
    secure: isProd,
  });
}
