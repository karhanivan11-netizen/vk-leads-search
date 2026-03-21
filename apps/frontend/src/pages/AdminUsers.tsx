import { useEffect, useState } from 'react';
import { Group, Cell, Div, Title } from '@vkontakte/vkui';
import { createApiClient } from '../api/client';

const api = createApiClient(() => ({}));

interface UserItem {
  id: string;
  vkUserId: number;
  trialUsed: boolean;
  trialEndsAt: string | null;
  accessEndsAt: string | null;
  createdAt: string;
}

export function AdminUsers() {
  const [users, setUsers] = useState<UserItem[]>([]);

  useEffect(() => {
    api.get<UserItem[]>('/api/admin/users').then(setUsers);
  }, []);

  return (
    <Group>
      <Title level="2">Пользователи</Title>
      {users.map((u) => (
        <Cell
          key={u.id}
          subtitle={`VK ${u.vkUserId} · ${new Date(u.createdAt).toLocaleDateString('ru')}`}
        >
          {u.trialUsed ? 'Пробный использован' : 'Пробный доступен'} ·{' '}
          {u.accessEndsAt ? `до ${new Date(u.accessEndsAt).toLocaleDateString('ru')}` : 'нет доступа'}
        </Cell>
      ))}
    </Group>
  );
}
