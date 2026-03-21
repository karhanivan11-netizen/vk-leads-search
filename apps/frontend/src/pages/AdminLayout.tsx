import { Outlet, useNavigate, useLocation } from 'react-router-dom';
import {
  Root,
  View,
  Panel,
  PanelHeader,
  PanelHeaderBack,
  Group,
  Cell,
  Div,
} from '@vkontakte/vkui';

import { getApiUrl } from '../lib/apiConfig';

export function AdminLayout() {
  const navigate = useNavigate();
  const location = useLocation();

  const handleLogout = async () => {
    const base = await getApiUrl();
    await fetch(`${base}/api/admin/auth/logout`, {
      method: 'POST',
      credentials: 'include',
    });
    navigate('/login');
    window.location.reload();
  };

  const nav = [
    { path: '/admin', label: 'Дашборд' },
    { path: '/admin/billing', label: 'Биллинг' },
    { path: '/admin/groups', label: 'Группы' },
    { path: '/admin/users', label: 'Пользователи' },
    { path: '/admin/leads', label: 'Лиды' },
    { path: '/admin/service-candidates', label: 'Кандидаты услуг' },
  ];

  return (
    <Root activeView="main">
      <View id="main" activePanel="admin">
        <Panel id="admin">
          <PanelHeader
            before={
              location.pathname !== '/admin' ? (
                <PanelHeaderBack onClick={() => navigate(-1)} />
              ) : undefined
            }
          >
            Админ
          </PanelHeader>
          <Group>
            {nav.map((item) => (
              <Cell
                key={item.path}
                onClick={() => navigate(item.path)}
                style={location.pathname === item.path ? { backgroundColor: 'var(--vkui--color_background_secondary)' } : undefined}
              >
                {item.label}
              </Cell>
            ))}
            <Cell onClick={handleLogout} style={{ color: 'var(--vkui--color_text_negative)' }}>
              Выйти
            </Cell>
          </Group>
          <Div>
            <Outlet />
          </Div>
        </Panel>
      </View>
    </Root>
  );
}
