import { useEffect, useState } from 'react';
import {
  Root,
  View,
  Panel,
  PanelHeader,
  PanelHeaderBack,
  Group,
  Cell,
  Button,
  Spinner,
  Placeholder,
  FormItem,
  Input,
} from '@vkontakte/vkui';
import { useApp } from '../context/AppContext';

interface Status {
  hasAccess: boolean;
  trialUsed: boolean;
  trialEndsAt: string | null;
  accessEndsAt: string | null;
  tariff: string | null;
}

interface BillingConfig {
  pricePerDayRub: number;
  pricePerMonthRub: number;
  minDays: number;
  maxDays: number;
  minMonths: number;
  maxMonths: number;
  daysEnabled: boolean;
  monthsEnabled: boolean;
  trialEnabled: boolean;
  trialDurationMinutes: number;
  labelDays: string;
  labelMonths: string;
}

export function Subscription() {
  const { navigate, api } = useApp();
  const [status, setStatus] = useState<Status | null>(null);
  const [config, setConfig] = useState<BillingConfig | null>(null);
  const [loading, setLoading] = useState(true);
  const [trialLoading, setTrialLoading] = useState(false);
  const [activateLoading, setActivateLoading] = useState(false);

  const [daysQty, setDaysQty] = useState(3);
  const [monthsQty, setMonthsQty] = useState(1);
  const [daysCalc, setDaysCalc] = useState<{ amountRub: number; grantedDays: number } | null>(null);
  const [monthsCalc, setMonthsCalc] = useState<{ amountRub: number; grantedDays: number } | null>(null);

  const loadStatus = () =>
    api
      .get<Status>('/api/v1/subscription/status')
      .then(setStatus)
      .catch(() => setStatus(null));

  const loadConfig = () =>
    api
      .get<BillingConfig>('/api/v1/subscription/config')
      .then(setConfig)
      .catch(() => setConfig(null));

  useEffect(() => {
    Promise.all([loadStatus(), loadConfig()]).finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    if (!config) return;
    if (config.daysEnabled && daysQty >= config.minDays && daysQty <= config.maxDays) {
      api
        .post<{ amountRub: number; grantedDays: number }>('/api/v1/subscription/calculate', {
          unit: 'day',
          quantity: daysQty,
        })
        .then(setDaysCalc)
        .catch(() => setDaysCalc(null));
    } else {
      setDaysCalc(null);
    }
  }, [config, daysQty]);

  useEffect(() => {
    if (!config) return;
    if (config.monthsEnabled && monthsQty >= config.minMonths && monthsQty <= config.maxMonths) {
      api
        .post<{ amountRub: number; grantedDays: number }>('/api/v1/subscription/calculate', {
          unit: 'month',
          quantity: monthsQty,
        })
        .then(setMonthsCalc)
        .catch(() => setMonthsCalc(null));
    } else {
      setMonthsCalc(null);
    }
  }, [config, monthsQty]);

  const startTrial = async () => {
    setTrialLoading(true);
    try {
      await api.post('/api/v1/subscription/start-trial');
      await loadStatus();
    } finally {
      setTrialLoading(false);
    }
  };

  const activate = async (unit: 'day' | 'month', quantity: number) => {
    setActivateLoading(true);
    try {
      await api.post('/api/v1/subscription/activate', { unit, quantity });
      await loadStatus();
    } finally {
      setActivateLoading(false);
    }
  };

  if (loading) {
    return (
      <Root activeView="main">
        <View id="main" activePanel="sub">
          <Panel id="sub">
            <PanelHeader
              before={<PanelHeaderBack onClick={() => navigate('home')} />}
            >
              Подписка
            </PanelHeader>
            <Placeholder>
              <Spinner size="large" />
            </Placeholder>
          </Panel>
        </View>
      </Root>
    );
  }

  const canUseTrial = !status?.trialUsed && config?.trialEnabled;

  return (
    <Root activeView="main">
      <View id="main" activePanel="sub">
        <Panel id="sub">
          <PanelHeader
            before={<PanelHeaderBack onClick={() => navigate('home')} />}
          >
            Подписка
          </PanelHeader>
          <Group header="Статус">
            {status?.hasAccess ? (
              <Cell
                subtitle={
                  status.trialEndsAt
                    ? `Пробный до ${new Date(status.trialEndsAt).toLocaleString('ru')}`
                    : status.accessEndsAt
                    ? `До ${new Date(status.accessEndsAt).toLocaleDateString('ru')}`
                    : 'Активна'
                }
              >
                Активна
              </Cell>
            ) : (
              <Cell>Нет доступа</Cell>
            )}
            {canUseTrial && (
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
          </Group>

          {config?.daysEnabled && (
            <Group header={config.labelDays}>
              <FormItem top="Количество">
                <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                  <Button
                    size="s"
                    mode="outline"
                    disabled={daysQty <= config.minDays}
                    onClick={() => setDaysQty((q) => Math.max(config.minDays, q - 1))}
                  >
                    −
                  </Button>
                  <Input
                    type="number"
                    value={String(daysQty)}
                    min={config.minDays}
                    max={config.maxDays}
                    onChange={(e) =>
                      setDaysQty(Math.min(config.maxDays, Math.max(config.minDays, Number(e.target.value) || config.minDays)))
                    }
                    style={{ width: 60, textAlign: 'center' }}
                  />
                  <Button
                    size="s"
                    mode="outline"
                    disabled={daysQty >= config.maxDays}
                    onClick={() => setDaysQty((q) => Math.min(config.maxDays, q + 1))}
                  >
                    +
                  </Button>
                </div>
              </FormItem>
              {daysCalc && (
                <Cell
                  subtitle={`${daysCalc.grantedDays} дней доступа`}
                  after={
                    <Button
                      size="s"
                      loading={activateLoading}
                      onClick={() => activate('day', daysQty)}
                    >
                      {daysCalc.amountRub} ₽
                    </Button>
                  }
                >
                  Итого
                </Cell>
              )}
            </Group>
          )}

          {config?.monthsEnabled && (
            <Group header={config.labelMonths}>
              <FormItem top="Количество">
                <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                  <Button
                    size="s"
                    mode="outline"
                    disabled={monthsQty <= config.minMonths}
                    onClick={() => setMonthsQty((q) => Math.max(config.minMonths, q - 1))}
                  >
                    −
                  </Button>
                  <Input
                    type="number"
                    value={String(monthsQty)}
                    min={config.minMonths}
                    max={config.maxMonths}
                    onChange={(e) =>
                      setMonthsQty(Math.min(config.maxMonths, Math.max(config.minMonths, Number(e.target.value) || config.minMonths)))
                    }
                    style={{ width: 60, textAlign: 'center' }}
                  />
                  <Button
                    size="s"
                    mode="outline"
                    disabled={monthsQty >= config.maxMonths}
                    onClick={() => setMonthsQty((q) => Math.min(config.maxMonths, q + 1))}
                  >
                    +
                  </Button>
                </div>
              </FormItem>
              {monthsCalc && (
                <Cell
                  subtitle={`${monthsCalc.grantedDays} дней доступа`}
                  after={
                    <Button
                      size="s"
                      loading={activateLoading}
                      onClick={() => activate('month', monthsQty)}
                    >
                      {monthsCalc.amountRub} ₽
                    </Button>
                  }
                >
                  Итого
                </Cell>
              )}
            </Group>
          )}
        </Panel>
      </View>
    </Root>
  );
}
