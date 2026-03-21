import { useEffect, useState } from 'react';
import {
  Group,
  Cell,
  Div,
  Title,
  FormItem,
  Input,
  Button,
  Checkbox,
} from '@vkontakte/vkui';
import { createApiClient } from '../api/client';

const api = createApiClient(() => ({}));

interface BillingConfig {
  id: string;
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
  discount3Months: number | null;
  discount6Months: number | null;
  discount12Months: number | null;
  labelDays: string | null;
  labelMonths: string | null;
}

export function AdminBilling() {
  const [config, setConfig] = useState<BillingConfig | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState<Partial<BillingConfig>>({});

  const load = () =>
    api
      .get<BillingConfig>('/api/admin/billing')
      .then((c) => {
        setConfig(c);
        setForm(c);
      })
      .catch(() => setConfig(null))
      .finally(() => setLoading(false));

  useEffect(() => {
    load();
  }, []);

  const save = async () => {
    setSaving(true);
    try {
      await api.patch('/api/admin/billing', form);
      await load();
    } finally {
      setSaving(false);
    }
  };

  if (loading) return <Div>Загрузка...</Div>;
  if (!config) return <Div>Биллинг не настроен. Запустите seed.</Div>;

  return (
    <>
      <Group header="Цены">
        <FormItem top="Цена за день (₽)">
          <Input
            type="number"
            value={form.pricePerDayRub ?? ''}
            onChange={(e) => setForm({ ...form, pricePerDayRub: Number(e.target.value) })}
          />
        </FormItem>
        <FormItem top="Цена за месяц (₽)">
          <Input
            type="number"
            value={form.pricePerMonthRub ?? ''}
            onChange={(e) => setForm({ ...form, pricePerMonthRub: Number(e.target.value) })}
          />
        </FormItem>
      </Group>

      <Group header="Ограничения">
        <FormItem top="Мин дней">
          <Input
            type="number"
            value={form.minDays ?? ''}
            onChange={(e) => setForm({ ...form, minDays: Number(e.target.value) })}
          />
        </FormItem>
        <FormItem top="Макс дней">
          <Input
            type="number"
            value={form.maxDays ?? ''}
            onChange={(e) => setForm({ ...form, maxDays: Number(e.target.value) })}
          />
        </FormItem>
        <FormItem top="Мин месяцев">
          <Input
            type="number"
            value={form.minMonths ?? ''}
            onChange={(e) => setForm({ ...form, minMonths: Number(e.target.value) })}
          />
        </FormItem>
        <FormItem top="Макс месяцев">
          <Input
            type="number"
            value={form.maxMonths ?? ''}
            onChange={(e) => setForm({ ...form, maxMonths: Number(e.target.value) })}
          />
        </FormItem>
      </Group>

      <Group header="Trial">
        <Cell>
          <Checkbox
            checked={form.trialEnabled ?? true}
            onChange={(e) => setForm({ ...form, trialEnabled: e.target.checked })}
          >
            Включить trial
          </Checkbox>
        </Cell>
        <FormItem top="Длительность (минуты)">
          <Input
            type="number"
            value={form.trialDurationMinutes ?? ''}
            onChange={(e) => setForm({ ...form, trialDurationMinutes: Number(e.target.value) })}
          />
        </FormItem>
      </Group>

      <Group header="Режимы">
        <Cell>
          <Checkbox
            checked={form.daysEnabled ?? true}
            onChange={(e) => setForm({ ...form, daysEnabled: e.target.checked })}
          >
            Включить дни
          </Checkbox>
        </Cell>
        <Cell>
          <Checkbox
            checked={form.monthsEnabled ?? true}
            onChange={(e) => setForm({ ...form, monthsEnabled: e.target.checked })}
          >
            Включить месяцы
          </Checkbox>
        </Cell>
      </Group>

      <Group header="Скидки (%)">
        <FormItem top="3 месяца">
          <Input
            type="number"
            placeholder="0"
            value={form.discount3Months ?? ''}
            onChange={(e) =>
              setForm({ ...form, discount3Months: e.target.value ? Number(e.target.value) : null })
            }
          />
        </FormItem>
        <FormItem top="6 месяцев">
          <Input
            type="number"
            placeholder="0"
            value={form.discount6Months ?? ''}
            onChange={(e) =>
              setForm({ ...form, discount6Months: e.target.value ? Number(e.target.value) : null })
            }
          />
        </FormItem>
        <FormItem top="12 месяцев">
          <Input
            type="number"
            placeholder="0"
            value={form.discount12Months ?? ''}
            onChange={(e) =>
              setForm({
                ...form,
                discount12Months: e.target.value ? Number(e.target.value) : null,
              })
            }
          />
        </FormItem>
      </Group>

      <Group header="Подписи для UI">
        <FormItem top="Название «Дни»">
          <Input
            value={form.labelDays ?? ''}
            onChange={(e) => setForm({ ...form, labelDays: e.target.value || null })}
            placeholder="Дни"
          />
        </FormItem>
        <FormItem top="Название «Месяцы»">
          <Input
            value={form.labelMonths ?? ''}
            onChange={(e) => setForm({ ...form, labelMonths: e.target.value || null })}
            placeholder="Месяцы"
          />
        </FormItem>
      </Group>

      <Group>
        <Cell>
          <Button size="l" stretched loading={saving} onClick={save}>
            Сохранить
          </Button>
        </Cell>
      </Group>
    </>
  );
}
