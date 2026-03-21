import { useState, useCallback } from 'react';

type View = 'home' | 'search' | 'results' | 'subscription';

interface RouterParams {
  query?: string;
  service?: string;
}

export function useRouter() {
  const [view, setView] = useState<View>('home');
  const [params, setParams] = useState<RouterParams>({});

  const navigate = useCallback((to: View, p?: RouterParams) => {
    setView(to);
    setParams(p ?? {});
  }, []);

  return { view, params, navigate };
}
