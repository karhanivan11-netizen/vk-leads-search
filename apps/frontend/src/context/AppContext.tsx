import { createContext, useContext, useState, useCallback, ReactNode } from 'react';
import { useAuth } from '../hooks/useAuth';
import { createApiClient } from '../api/client';

export type View = 'home' | 'search' | 'results' | 'subscription';

interface RouterParams {
  query?: string;
  service?: string;
}

const AppContext = createContext<{
  view: View;
  params: RouterParams;
  navigate: (to: View, params?: RouterParams) => void;
  api: ReturnType<typeof createApiClient>;
} | null>(null);

export function AppProvider({ children }: { children: ReactNode }) {
  const [view, setView] = useState<View>('home');
  const [params, setParams] = useState<RouterParams>({});
  const navigate = useCallback((to: View, p?: RouterParams) => {
    setView(to);
    setParams(p ?? {});
  }, []);
  const { getHeaders } = useAuth();
  const api = createApiClient(() => getHeaders() as Record<string, string>);

  return (
    <AppContext.Provider value={{ view, params, navigate, api }}>
      {children}
    </AppContext.Provider>
  );
}

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used within AppProvider');
  return ctx;
}
