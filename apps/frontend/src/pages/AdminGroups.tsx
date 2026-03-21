import { useEffect, useState } from 'react';
import {
  Group,
  Cell,
  Div,
  Title,
  FormItem,
  Input,
  Button,
} from '@vkontakte/vkui';
import { createApiClient } from '../api/client';

const api = createApiClient(() => ({}));

interface GroupItem {
  id: string;
  vkGroupId: string;
  name: string | null;
  region: string | null;
  isActive: boolean;
  priority: number;
  createdAt: string;
}

interface WorkerStats {
  success: boolean;
  groups: number;
  groupsActive: number;
  posts: number;
  saved: number;
  candidatesProcessed: number;
  vkTokenSet: boolean;
}

export function AdminGroups() {
  const [groups, setGroups] = useState<GroupItem[]>([]);
  const [vkGroupId, setVkGroupId] = useState('');
  const [name, setName] = useState('');
  const [region, setRegion] = useState('');
  const [loading, setLoading] = useState(false);
  const [workerLoading, setWorkerLoading] = useState(false);
  const [workerStats, setWorkerStats] = useState<WorkerStats | null>(null);

  const load = () => api.get<GroupItem[]>('/api/admin/groups').then(setGroups);

  useEffect(() => {
    load();
  }, []);

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!vkGroupId.trim()) return;
    setLoading(true);
    try {
      await api.post('/api/admin/groups', {
        vkGroupId: vkGroupId.trim(),
        name: name.trim() || undefined,
        region: region.trim() || undefined,
      });
      setVkGroupId('');
      setName('');
      setRegion('');
      load();
    } finally {
      setLoading(false);
    }
  };

  const handleRunWorker = async () => {
    setWorkerLoading(true);
    setWorkerStats(null);
    try {
      const stats = await api.post<WorkerStats>('/api/admin/worker/run-once');
      setWorkerStats(stats);
      load();
    } catch {
      setWorkerStats({ success: false, groups: 0, groupsActive: 0, posts: 0, saved: 0, candidatesProcessed: 0, vkTokenSet: false });
    } finally {
      setWorkerLoading(false);
    }
  };

  return (
    <>
      <Group header="Добавить группу">
        <form onSubmit={handleAdd}>
          <FormItem top="VK Group ID">
            <Input
              value={vkGroupId}
              onChange={(e) => setVkGroupId(e.target.value)}
              placeholder="123456"
            />
          </FormItem>
          <FormItem top="Название">
            <Input
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Подслушано Мурино"
            />
          </FormItem>
          <FormItem top="Регион">
            <Input
              value={region}
              onChange={(e) => setRegion(e.target.value)}
              placeholder="ЛО"
            />
          </FormItem>
          <FormItem>
            <Button type="submit" loading={loading}>
              Добавить
            </Button>
          </FormItem>
        </form>
      </Group>
      <Group header="Сбор постов">
        <Div>
          <Button loading={workerLoading} onClick={handleRunWorker}>
            Запустить сбор
          </Button>
          {workerStats && (
            <Div style={{ marginTop: 8, fontSize: 14, color: 'var(--vkui--color_text_secondary)' }}>
              {workerStats.success ? (
                <>Групп: {workerStats.groupsActive}, постов: {workerStats.posts}, сохранено: {workerStats.saved}, кандидатов: {workerStats.candidatesProcessed}</>
              ) : (
                <>Ошибка. VK_ACCESS_TOKEN: {workerStats.vkTokenSet ? 'есть' : 'не задан'}</>
              )}
              {workerStats.success && workerStats.posts === 0 && (
                <Div style={{ marginTop: 4, color: 'var(--vkui--color_text_negative)', fontSize: 13 }}>
                  {!workerStats.vkTokenSet
                    ? 'Добавьте VK_ACCESS_TOKEN в apps/worker/.env'
                    : 'Нет постов. Проверьте VK_ACCESS_TOKEN или доступность групп.'}
                </Div>
              )}
            </Div>
          )}
        </Div>
      </Group>
      <Group header="Группы">
        {groups.map((g) => (
          <Cell
            key={g.id}
            subtitle={`${g.region ?? '-'} · ${g.isActive ? 'активна' : 'неактивна'}`}
          >
            {g.name ?? g.vkGroupId}
          </Cell>
        ))}
      </Group>
    </>
  );
}
