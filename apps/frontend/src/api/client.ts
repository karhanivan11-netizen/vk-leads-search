import { getApiUrl } from '../lib/apiConfig';

export function createApiClient(getHeaders: () => Record<string, string>) {
  async function request<T>(
    path: string,
    options?: RequestInit
  ): Promise<T> {
    const base = await getApiUrl();
    const url = base ? `${base}${path}` : path;
    const res = await fetch(url, {
      ...options,
      credentials: 'include',
      headers: {
        'Content-Type': 'application/json',
        ...getHeaders(),
        ...options?.headers,
      },
    });

    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.error ?? res.statusText);
    }

    return res.json();
  }

  return {
    get: <T>(path: string) => request<T>(path),
    post: <T>(path: string, body?: unknown) =>
      request<T>(path, { method: 'POST', body: body ? JSON.stringify(body) : undefined }),
    patch: <T>(path: string, body?: unknown) =>
      request<T>(path, { method: 'PATCH', body: body ? JSON.stringify(body) : undefined }),
  };
}
