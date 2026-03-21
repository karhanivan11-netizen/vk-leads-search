import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useSession } from '../context/SessionContext';
import {
  Root,
  View,
  Panel,
  PanelHeader,
  FormItem,
  Input,
  Button,
  Group,
  Div,
  Title,
} from '@vkontakte/vkui';

import { getApiUrl } from '../lib/apiConfig';

export function LoginPage() {
  const navigate = useNavigate();
  const { refetch } = useSession();
  const [login, setLogin] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [devLoading, setDevLoading] = useState(false);

  const handleAdminLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const base = await getApiUrl();
      const res = await fetch(`${base}/api/admin/auth/login`, {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ login, password }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.error ?? 'Ошибка входа');
        return;
      }
      await refetch();
      navigate('/admin');
    } catch {
      setError('Ошибка сети');
    } finally {
      setLoading(false);
    }
  };

  const handleVKLogin = () => {
    window.location.href = 'https://vk.com/app' + (import.meta.env.VITE_VK_APP_ID ?? '') + '#';
  };

  const handleDevUserLogin = async () => {
    setError('');
    setDevLoading(true);
    try {
      const base = await getApiUrl();
      const res = await fetch(`${base}/api/v1/auth/login`, {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          vk_user_id: 1,
          vk_app_id: 0,
          sign: '',
          launch_params: undefined,
          vk_params: undefined,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.error ?? 'Ошибка входа (нужен VK_AUTH_BYPASS=true в backend .env)');
        return;
      }
      await refetch();
      navigate('/');
    } catch {
      setError('Ошибка сети — backend запущен?');
    } finally {
      setDevLoading(false);
    }
  };

  return (
    <Root activeView="main">
      <View id="main" activePanel="login">
        <Panel id="login">
          <PanelHeader>Вход</PanelHeader>
          <Group>
            <Div>
              <Title level="1" style={{ marginBottom: 16 }}>
                VK Leads Search
              </Title>
            </Div>

            <Title level="2" style={{ marginBottom: 8, paddingLeft: 12 }}>
              Пользователь
            </Title>
            <Div>
              <Button
                size="l"
                stretched
                onClick={handleVKLogin}
              >
                Войти через VK
              </Button>
            </Div>
            <Div style={{ fontSize: 12, color: '#666', paddingLeft: 12 }}>
              Откройте приложение в VK для входа
            </Div>
            {import.meta.env.DEV && (
              <Div style={{ marginTop: 12 }}>
                <Button
                  size="m"
                  mode="outline"
                  stretched
                  onClick={handleDevUserLogin}
                  loading={devLoading}
                >
                  Dev: войти как пользователь
                </Button>
              </Div>
            )}

            <Title level="2" style={{ marginTop: 24, marginBottom: 8, paddingLeft: 12 }}>
              Администратор
            </Title>
            <form onSubmit={handleAdminLogin}>
              <FormItem>
                <Input
                  type="text"
                  placeholder="Логин"
                  value={login}
                  onChange={(e) => setLogin(e.target.value)}
                />
              </FormItem>
              <FormItem>
                <Input
                  type="password"
                  placeholder="Пароль"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                />
              </FormItem>
              {error && (
                <FormItem>
                  <Div style={{ color: 'var(--vkui--color_text_negative)' }}>
                    {error}
                  </Div>
                </FormItem>
              )}
              <FormItem>
                <Button
                  type="submit"
                  size="l"
                  stretched
                  loading={loading}
                >
                  Войти как админ
                </Button>
              </FormItem>
            </form>
          </Group>
        </Panel>
      </View>
    </Root>
  );
}
