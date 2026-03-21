import { useEffect, useState } from 'react';
import {
  Root,
  View,
  Panel,
  PanelHeader,
  Button,
  Group,
  Cell,
  Spinner,
  Placeholder,
} from '@vkontakte/vkui';
import { useApp } from '../context/AppContext';

interface SubscriptionStatus {
  hasAccess: boolean;
  trialUsed: boolean;
  trialEndsAt: string | null;
  accessEndsAt: string | null;
  tariff: string | null;
}

interface BillingConfig {
  trialEnabled: boolean;
  trialDurationMinutes: number;
  daysEnabled: boolean;
  monthsEnabled: boolean;
}

interface HomeProps {
  params?: { query?: string; service?: string };
}

export function Home({ params }: HomeProps) {
  const { navigate, api } = useApp();
  const [status, setStatus] = useState<SubscriptionStatus | null>(null);
  const [config, setConfig] = useState<BillingConfig | null>(null);
  const [loading, setLoading] = useState(true);
  const [trialLoading, setTrialLoading] = useState(false);
  const [activateLoading, setActivateLoading] = useState<string | null>(null);

  const loadStatus = () =>
    api
      .get<SubscriptionStatus>('/api/v1/subscription/status')
      .then(setStatus)
      .catch(() => setStatus(null))
      .finally(() => setLoading(false));

  useEffect(() => {
    loadStatus();
    api.get<BillingConfig>('/api/v1/subscription/config').then(setConfig).catch(() => setConfig(null));
  }, []);

  const startTrial = async () => {
    setTrialLoading(true);
    try {
      await api.post('/api/v1/subscription/start-trial');
      await loadStatus();
    } finally {
      setTrialLoading(false);
    }
  };

  const activatePlan = async (unit: 'day' | 'month', quantity: number) => {
    const key = `${unit}-${quantity}`;
    setActivateLoading(key);
    try {
      await api.post('/api/v1/subscription/activate', { unit, quantity });
      await loadStatus();
    } finally {
      setActivateLoading(null);
    }
  };

  if (loading) {
    return (
      <Root activeView="main">
        <View id="main" activePanel="home">
          <Panel id="home">
            <PanelHeader>Поиск заявок</PanelHeader>
            <Group>
              <Placeholder>
                <Spinner size="large" />
              </Placeholder>
            </Group>
          </Panel>
        </View>
      </Root>
    );
  }

  if (!status?.hasAccess) {
    return (
      <Root activeView="main">
        <View id="main" activePanel="home">
          <Panel id="home">
            <PanelHeader>Поиск заявок</PanelHeader>
            <Group>
              <Placeholder header="Нет доступа к заявкам">
                Оформите подписку для просмотра заявок
              </Placeholder>
              <Group>
                {status && !status.trialUsed && config?.trialEnabled && (
                  <Cell>
                    <Button
                      size="l"
                      stretched
                      loading={trialLoading}
                      onClick={startTrial}
                    >
                      Пробный период ({config?.trialDurationMinutes ?? 60} мин)
                    </Button>
                  </Cell>
                )}
                {(config?.daysEnabled ?? true) && (
                  <Cell>
                    <Button
                      size="l"
                      stretched
                      mode="secondary"
                      loading={activateLoading === 'day-3'}
                      onClick={() => activatePlan('day', 3)}
                    >
                      Купить на 3 дня
                    </Button>
                  </Cell>
                )}
                {(config?.daysEnabled ?? true) || (config?.monthsEnabled ?? true) ? (
                  <Cell>
                    <Button
                      size="l"
                      stretched
                      mode="secondary"
                      onClick={() => navigate('subscription')}
                    >
                      Выбрать тариф
                    </Button>
                  </Cell>
                ) : null}
              </Group>
            </Group>
          </Panel>
        </View>
      </Root>
    );
  }

  return (
    <Root activeView="main">
      <View id="main" activePanel="home">
        <Panel id="home">
          <PanelHeader>Поиск заявок</PanelHeader>
          <Group>
            <Cell>
              <Button
                size="l"
                stretched
                onClick={() => navigate('search')}
              >
                Найти заявки
              </Button>
            </Cell>
            <Cell>
              <Button
                size="l"
                stretched
                mode="secondary"
                onClick={() => navigate('subscription')}
              >
                Подписка
              </Button>
            </Cell>
          </Group>
        </Panel>
      </View>
    </Root>
  );
}
