import crypto from 'node:crypto';

/**
 * Verifies VK Mini App launch params signature.
 * Algorithm: HMAC-SHA256 of sorted vk_ params (excluding sign), Base64 URL-safe.
 * @see https://dev.vk.com/mini-apps/development/launch-params
 */
export function verifyVkSign(params: Record<string, string> | string, secretKey: string): boolean {
  if (!secretKey) return false;

  let vkParams: Record<string, string>;
  let sign: string | undefined;
  if (typeof params === 'string') {
    const searchParams = new URLSearchParams(params);
    vkParams = {};
    for (const [k, v] of searchParams) {
      if (k.startsWith('vk_')) vkParams[k] = v;
    }
    sign = searchParams.get('sign') ?? undefined;
  } else {
    vkParams = {};
    for (const [k, v] of Object.entries(params)) {
      if (k.startsWith('vk_')) vkParams[k] = String(v);
    }
    sign = typeof params.sign === 'string' ? params.sign : undefined;
  }
  if (!sign) return false;

  const sorted = Object.keys(vkParams).sort();
  const queryString = sorted.map((k) => `${k}=${vkParams[k]}`).join('&');

  const hmac = crypto.createHmac('sha256', secretKey);
  hmac.update(queryString);
  const hash = hmac
    .digest('base64')
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/, '');

  return hash === sign;
}
