import { useEffect, useState } from 'react';
import {
  Group,
  Cell,
  Div,
  Title,
  Button,
  Spinner,
  FormItem,
  ModalRoot,
  ModalPage,
  ModalPageHeader,
} from '@vkontakte/vkui';
import { createApiClient } from '../api/client';

const api = createApiClient(() => ({}));

interface Example {
  postId: string;
  groupId: string;
  text: string;
  publishedAt: string;
}

interface CandidateItem {
  id: string;
  normalizedValue: string;
  occurrences: number;
  demandOccurrences: number;
  sourceCount: number;
  sourceDays: number;
  status: string;
  rawExamples: Example[] | null;
  createdAt: string;
  updatedAt: string;
  mappedService: { id: string; name: string } | null;
}

interface ServiceItem {
  id: string;
  name: string;
}

interface CandidateResponse {
  items: CandidateItem[];
  total: number;
  page: number;
  limit: number;
}

export function AdminServiceCandidates() {
  const [data, setData] = useState<CandidateResponse | null>(null);
  const [services, setServices] = useState<ServiceItem[]>([]);
  const [page, setPage] = useState(1);
  const [sort, setSort] = useState<'occurrences' | 'updatedAt'>('occurrences');
  const [loading, setLoading] = useState(false);
  const [mapModal, setMapModal] = useState<CandidateItem | null>(null);
  const [selectedServiceId, setSelectedServiceId] = useState('');

  const load = () => {
    setLoading(true);
    api
      .get<CandidateResponse>(`/api/admin/service-candidates?page=${page}&limit=20&sort=${sort}`)
      .then(setData)
      .finally(() => setLoading(false));
  };

  const loadServices = () => api.get<{ items: ServiceItem[] }>('/api/admin/service-candidates/services').then((r) => setServices(r.items));

  useEffect(() => {
    load();
    loadServices();
  }, [page, sort]);

  useEffect(() => {
    if (mapModal && services.length > 0 && !selectedServiceId) {
      setSelectedServiceId(services[0].id);
    }
  }, [mapModal, services]);

  const handleApprove = async (c: CandidateItem) => {
    setLoading(true);
    try {
      await api.post(`/api/admin/service-candidates/${c.id}/approve`);
      load();
    } finally {
      setLoading(false);
    }
  };

  const handleReject = async (c: CandidateItem) => {
    setLoading(true);
    try {
      await api.post(`/api/admin/service-candidates/${c.id}/reject`);
      load();
    } finally {
      setLoading(false);
    }
  };

  const handleMap = async () => {
    if (!mapModal || !selectedServiceId) return;
    setLoading(true);
    try {
      await api.post(`/api/admin/service-candidates/${mapModal.id}/map`, { serviceId: selectedServiceId });
      setMapModal(null);
      setSelectedServiceId('');
      load();
      loadServices();
    } finally {
      setLoading(false);
    }
  };

  if (!data) return <Div><Spinner size="large" /></Div>;

  return (
    <>
      <Group>
        <Title level="2">Кандидаты услуг ({data.total})</Title>
        <Div>
          <Button
            size="s"
            mode={sort === 'occurrences' ? 'primary' : 'secondary'}
            onClick={() => setSort('occurrences')}
          >
            По вхождениям
          </Button>
          <Button
            size="s"
            mode={sort === 'updatedAt' ? 'primary' : 'secondary'}
            onClick={() => setSort('updatedAt')}
            style={{ marginLeft: 8 }}
          >
            По дате
          </Button>
        </Div>
        {loading ? (
          <Div><Spinner /></Div>
        ) : data.items.length === 0 ? (
          <Div>
            <Div>Нет кандидатов.</Div>
            <Div style={{ marginTop: 8, fontSize: 14, color: 'var(--vkui--color_text_secondary)' }}>
              Проверьте: /admin/groups → «Запустить сбор». Убедитесь, что VK_ACCESS_TOKEN задан в apps/worker/.env. При posts=0 — проверьте токен или доступность групп.
            </Div>
          </Div>
        ) : (
          data.items.map((c) => (
            <Cell
              key={c.id}
              subtitle={`${c.occurrences} вхожд. · ${c.demandOccurrences} demand · ${c.sourceCount} источников · ${c.sourceDays} дней${c.rawExamples?.length ? ' · ' + c.rawExamples.slice(0, 2).map((e) => e.text.slice(0, 100) + (e.text.length > 100 ? '…' : '')).join(' | ') : ''}`}
              after={
                <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                  <Button size="s" mode="primary" onClick={() => handleApprove(c)}>
                    Одобрить
                  </Button>
                  <Button size="s" mode="secondary" onClick={() => { setMapModal(c); setSelectedServiceId(services[0]?.id ?? ''); loadServices(); }}>
                    Привязать
                  </Button>
                  <Button size="s" mode="tertiary" onClick={() => handleReject(c)}>
                    Отклонить
                  </Button>
                </div>
              }
            >
              {c.normalizedValue}
            </Cell>
          ))
        )}
        <Div>
          <Button disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>
            Назад
          </Button>
          <span style={{ margin: '0 12px' }}>Стр. {page}</span>
          <Button disabled={page * data.limit >= data.total} onClick={() => setPage((p) => p + 1)}>
            Вперёд
          </Button>
        </Div>
      </Group>

      {mapModal && (
        <ModalRoot activeModal="map" onClose={() => { setMapModal(null); setSelectedServiceId(''); }}>
          <ModalPage id="map" onClose={() => { setMapModal(null); setSelectedServiceId(''); }}>
            <ModalPageHeader>Привязать к услуге</ModalPageHeader>
            <Group>
              <Div>Кандидат: {mapModal.normalizedValue}</Div>
              <FormItem top="Существующая услуга">
                <select
                  value={selectedServiceId}
                  onChange={(e) => setSelectedServiceId(e.target.value)}
                  style={{ width: '100%', padding: 8, borderRadius: 8 }}
                >
                  {services.map((s) => (
                    <option key={s.id} value={s.id}>{s.name}</option>
                  ))}
                </select>
              </FormItem>
              <Div>
                <Button onClick={handleMap} disabled={!selectedServiceId}>
                  Привязать
                </Button>
              </Div>
            </Group>
          </ModalPage>
        </ModalRoot>
      )}
    </>
  );
}
