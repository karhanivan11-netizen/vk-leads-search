import { useEffect } from 'react';
import { useAuth } from './hooks/useAuth';
import { sendLoadingCompleted } from './lib/vkBridge';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AppRoot, ConfigProvider, AdaptivityProvider, Spinner } from '@vkontakte/vkui';
import { useSession } from './context/SessionContext';
import { AppProvider, useApp } from './context/AppContext';
import { SessionProvider } from './context/SessionContext';
import { LoginPage } from './pages/LoginPage';
import { AdminLayout } from './pages/AdminLayout';
import { AdminDashboard } from './pages/AdminDashboard';
import { AdminGroups } from './pages/AdminGroups';
import { AdminUsers } from './pages/AdminUsers';
import { AdminLeads } from './pages/AdminLeads';
import { AdminBilling } from './pages/AdminBilling';
import { AdminServiceCandidates } from './pages/AdminServiceCandidates';
import { Home } from './screens/Home';
import { Search } from './screens/Search';
import { Results } from './screens/Results';
import { Subscription } from './screens/Subscription';

const routes = {
  home: Home,
  search: Search,
  results: Results,
  subscription: Subscription,
} as const;

function AppContent() {
  const { view, params } = useApp();
  const Screen = routes[view] ?? Home;
  return <Screen params={params} />;
}

function MainApp() {
  return (
    <AppProvider>
      <AppContent />
    </AppProvider>
  );
}

function AppRoutes() {
  const { session, loading } = useSession();

  const isAdmin = session?.type === 'admin';
  const isUser = session?.type === 'user';
  const isNone = !session || session.type === 'none';

  if (loading) {
    return (
      <Div style={{ display: 'flex', justifyContent: 'center', padding: 48 }}>
        <Spinner size="large" />
      </Div>
    );
  }

  if (isNone) console.log('[app] render login');
  else console.log('[app] render app', session?.type);

  return (
    <Routes>
      <Route
        path="/login"
        element={isUser ? <Navigate to="/" replace /> : isAdmin ? <Navigate to="/admin" replace /> : <LoginPage />}
      />
      <Route
        path="/admin"
        element={isAdmin ? <AdminLayout /> : <Navigate to="/login" replace />}
      >
        <Route index element={<AdminDashboard />} />
        <Route path="groups" element={<AdminGroups />} />
        <Route path="users" element={<AdminUsers />} />
        <Route path="leads" element={<AdminLeads />} />
        <Route path="service-candidates" element={<AdminServiceCandidates />} />
        <Route path="billing" element={<AdminBilling />} />
      </Route>
      <Route
        path="/"
        element={
          isAdmin ? (
            <Navigate to="/admin" replace />
          ) : isUser ? (
            <MainApp />
          ) : isNone ? (
            <Navigate to="/login" replace />
          ) : (
            <MainApp />
          )
        }
      />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}

function Div({ children, style }: { children: React.ReactNode; style?: React.CSSProperties }) {
  return <div style={style}>{children}</div>;
}

export function App() {
  const { init } = useAuth();
  useEffect(() => {
    init();
  }, [init]);

  useEffect(() => {
    sendLoadingCompleted();
  }, []);

  return (
    <ConfigProvider>
      <AdaptivityProvider>
        <AppRoot>
          <BrowserRouter>
            <SessionProvider>
              <AppRoutes />
            </SessionProvider>
          </BrowserRouter>
        </AppRoot>
      </AdaptivityProvider>
    </ConfigProvider>
  );
}
