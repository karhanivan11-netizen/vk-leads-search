import { useEffect, useState } from 'react';
import { Group, Cell, Div, Title, Button } from '@vkontakte/vkui';
import { createApiClient } from '../api/client';

const api = createApiClient(() => ({}));

interface LeadItem {
  id: string;
  postDate: string;
  isRelevant: boolean;
  relevanceScore: number;
  intentType: string;
  intentScore: number;
  postUrl: string;
  text: string;
}

interface LeadsResponse {
  items: LeadItem[];
  total: number;
  page: number;
  limit: number;
}

export function AdminLeads() {
  const [data, setData] = useState<LeadsResponse | null>(null);
  const [page, setPage] = useState(1);
  const [intentFilter, setIntentFilter] = useState<string>('');

  useEffect(() => {
    const params = new URLSearchParams({ page: String(page), limit: '20' });
    if (intentFilter) params.set('intent', intentFilter);
    api.get<LeadsResponse>(`/api/admin/leads?${params}`).then(setData);
  }, [page, intentFilter]);

  if (!data) return <Div>Загрузка...</Div>;

  return (
    <Group>
      <Title level="2">Лиды ({data.total})</Title>
      <Div style={{ display: 'flex', gap: 8, marginBottom: 8 }}>
        <Button size="s" mode={!intentFilter ? 'primary' : 'secondary'} onClick={() => setIntentFilter('')}>
          Все
        </Button>
        <Button size="s" mode={intentFilter === 'demand' ? 'primary' : 'secondary'} onClick={() => setIntentFilter('demand')}>
          Demand
        </Button>
        <Button size="s" mode={intentFilter === 'offer' ? 'primary' : 'secondary'} onClick={() => setIntentFilter('offer')}>
          Offer
        </Button>
        <Button size="s" mode={intentFilter === 'neutral' ? 'primary' : 'secondary'} onClick={() => setIntentFilter('neutral')}>
          Neutral
        </Button>
      </Div>
      {data.items.map((l) => (
        <Cell
          key={l.id}
          subtitle={`${new Date(l.postDate).toLocaleString('ru')} · ${l.intentType} ${(l.intentScore * 100).toFixed(0)}% · релевантность ${(l.relevanceScore * 100).toFixed(0)}%`}
          after={
            <Button
              size="s"
              href={l.postUrl}
              target="_blank"
              rel="noopener"
            >
              Открыть
            </Button>
          }
        >
          {l.text}
        </Cell>
      ))}
      <Div>
        <Button
          disabled={page <= 1}
          onClick={() => setPage((p) => p - 1)}
        >
          Назад
        </Button>
        <span style={{ margin: '0 12px' }}>Стр. {page}</span>
        <Button
          disabled={page * data.limit >= data.total}
          onClick={() => setPage((p) => p + 1)}
        >
          Вперёд
        </Button>
      </Div>
    </Group>
  );
}
