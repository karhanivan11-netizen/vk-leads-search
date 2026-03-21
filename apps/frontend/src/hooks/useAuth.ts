import { useState, useCallback } from 'react';
import bridge from '@vkontakte/vk-bridge';

import { getApiUrl } from '../lib/apiConfig';
const STORAGE_KEY = 'vk_leads_user_id';

export function useAuth() {
  const [userId, setUserId] = useState<string | null>(
    () => localStorage.getItem(STORAGE_KEY)
  );

  const init = useCallback(async () => {
    console.log('[app] auth login start');
    try {
      const data = await bridge.send('VKWebAppGetLaunchParams');
      const params: URLSearchParams | Record<string, unknown> =
        typeof data === 'string' ? new URLSearchParams(data) : (data as Record<string, unknown>);

      const getParam = (key: string): string | number | undefined =>
        params instanceof URLSearchParams ? params.get(key) ?? undefined : (params[key] as string | number | undefined);
      const vkUserId = getParam('vk_user_id');
      if (vkUserId == null || vkUserId === '') return;

      const vkAppId = getParam('vk_app_id');
      const sign = getParam('sign');

      const launchParams =
        typeof data === 'string'
          ? data
          : undefined;
      const vkParams =
        typeof data === 'object' && data !== null
          ? Object.fromEntries(
              Object.entries(data as Record<string, unknown>)
                .filter(([k]) => k.startsWith('vk_'))
                .map(([k, v]) => [k, String(v ?? '')])
            )
          : undefined;

      const base = await getApiUrl();
      const res = await fetch(`${base}/api/v1/auth/login`, {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          vk_user_id: Number(vkUserId),
          vk_app_id: Number(vkAppId ?? 0),
          sign: String(sign ?? '').toString(),
          launch_params: launchParams,
          vk_params: vkParams,
        }),
      });

      if (res.ok) {
        const { user } = await res.json();
        localStorage.setItem(STORAGE_KEY, user.id);
        setUserId(user.id);
        console.log('[app] auth login ok');
      } else {
        console.log('[app] auth login fail', res.status);
      }
    } catch (e) {
      console.log('[app] auth login error', String(e));
      // Dev fallback
      const stored = localStorage.getItem(STORAGE_KEY);
      if (stored) setUserId(stored);
    }
  }, []);

  const getHeaders = useCallback(() => {
    const id = userId ?? localStorage.getItem(STORAGE_KEY);
    return id ? { 'X-User-Id': id } : {};
  }, [userId]);

  return { userId, init, getHeaders };
}
