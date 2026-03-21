import {
  createContext,
  useContext,
  useState,
  useEffect,
  useCallback,
  ReactNode,
} from 'react';
import { fetchSession, type Session } from '../api/session';

const SessionContext = createContext<{
  session: Session | null;
  loading: boolean;
  refetch: () => Promise<Session | undefined>;
} | null>(null);

export function SessionProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [loading, setLoading] = useState(true);

  const refetch = useCallback(async () => {
    console.log('[app] fetchSession start');
    try {
      const s = await fetchSession();
      console.log('[app] fetchSession ok', s?.type);
      setSession(s);
      return s;
    } catch (e) {
      console.log('[app] fetchSession fail', String(e));
      setSession({ type: 'none', admin: null, user: null });
      return undefined;
    }
  }, []);

  useEffect(() => {
    refetch().finally(() => setLoading(false));
  }, [refetch]);

  return (
    <SessionContext.Provider value={{ session, loading, refetch }}>
      {children}
    </SessionContext.Provider>
  );
}

export function useSession() {
  const ctx = useContext(SessionContext);
  if (!ctx) throw new Error('useSession must be used within SessionProvider');
  return ctx;
}
