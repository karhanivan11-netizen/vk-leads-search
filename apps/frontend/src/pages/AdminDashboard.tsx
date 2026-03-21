import { useEffect, useState } from 'react';
import { Group, Cell, Div, Title } from '@vkontakte/vkui';
import { createApiClient } from '../api/client';

const api = createApiClient(() => ({}));

interface Dashboard {
  totalUsers: number;
  totalActiveSubscriptions: number;
  totalLeads: number;
  totalGroups: number;
  activeGroups: number;
  leadsLast24h: number;
  leadsLast5d: number;
}

export function AdminDashboard() {
  const [data, setData] = useState<Dashboard | null>(null);

  useEffect(() => {
    api.get<Dashboard>('/api/admin/dashboard').then(setData);
  }, []);

  if (!data) return <Div>Загрузка...</Div>;

  return (
    <Group>
      <Title level="2">Статистика</Title>
      <Cell subtitle="Пользователей">{data.totalUsers}</Cell>
      <Cell subtitle="Активных подписок">{data.totalActiveSubscriptions}</Cell>
      <Cell subtitle="Всего лидов">{data.totalLeads}</Cell>
      <Cell subtitle="Лидов за 24ч">{data.leadsLast24h}</Cell>
      <Cell subtitle="Лидов за 5 дней">{data.leadsLast5d}</Cell>
      <Cell subtitle="Групп всего">{data.totalGroups}</Cell>
      <Cell subtitle="Активных групп">{data.activeGroups}</Cell>
    </Group>
  );
}
