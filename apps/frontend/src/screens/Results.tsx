import { useEffect, useState } from 'react';
import {
  Root,
  View,
  Panel,
  PanelHeader,
  PanelHeaderBack,
  Group,
  Cell,
  Spinner,
  Placeholder,
  Button,
} from '@vkontakte/vkui';
import { useApp } from '../context/AppContext';

interface ResultsProps {
  params?: { query?: string; service?: string };
}

interface Post {
  id: string;
  text: string;
  publishedAt: string;
  relevanceScore: number;
  intentType?: string;
  intentScore?: number;
  serviceCategory?: string;
  serviceTags?: string[];
  source?: { vkGroupId?: string; vkPostId?: string };
  link?: string;
  group?: { name?: string; screenName?: string };
}

export function Results({ params }: ResultsProps) {
  const { navigate, api } = useApp();
  const [posts, setPosts] = useState<Post[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const query = params?.query ?? '';
  const service = params?.service ?? '';

  useEffect(() => {
    if (!query) {
      navigate('home');
      return;
    }

    api
      .get<{ posts: Post[]; total: number }>(
        `/api/v1/search?q=${encodeURIComponent(query)}${service ? `&service=${encodeURIComponent(service)}` : ''}`
      )
      .then((data) => setPosts(data.posts))
      .catch((e) => setError(e?.message === 'SUBSCRIPTION_REQUIRED' ? 'SUBSCRIPTION_REQUIRED' : e?.message ?? 'Ошибка загрузки'))
      .finally(() => setLoading(false));
  }, [query, service]);

  if (loading) {
    return (
      <Root activeView="main">
        <View id="main" activePanel="results">
          <Panel id="results">
            <PanelHeader
              before={<PanelHeaderBack onClick={() => navigate('search', { query, service })} />}
            >
              Результаты
            </PanelHeader>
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

  return (
    <Root activeView="main">
      <View id="main" activePanel="results">
        <Panel id="results">
          <PanelHeader
            before={<PanelHeaderBack onClick={() => navigate('search', { query, service })} />}
          >
            Результаты: {query}
          </PanelHeader>
          <Group>
            {error && (
              <Placeholder
                header={error === 'SUBSCRIPTION_REQUIRED' ? 'Требуется подписка' : 'Ошибка'}
                action={
                  error === 'SUBSCRIPTION_REQUIRED' ? (
                    <Button size="l" onClick={() => navigate('subscription')}>
                      Оформить подписку
                    </Button>
                  ) : undefined
                }
              >
                {error === 'SUBSCRIPTION_REQUIRED'
                  ? 'Оформите подписку для просмотра заявок'
                  : error}
              </Placeholder>
            )}
            {!error && posts.length === 0 && (
              <Placeholder header="Ничего не найдено">
                Попробуйте изменить запрос
              </Placeholder>
            )}
            {!error &&
              posts.map((post) => (
                <Cell key={post.id} multiline href={post.link} target="_blank" rel="noopener noreferrer">
                  <div style={{ whiteSpace: 'pre-wrap' }}>{post.text}</div>
                  <div style={{ fontSize: 12, color: '#666', marginTop: 4 }}>
                    {post.group?.name ?? post.group?.screenName} ·{' '}
                    {new Date(post.publishedAt).toLocaleDateString('ru')}
                    {post.serviceCategory && ` · ${post.serviceCategory}`}
                    {post.serviceTags?.length ? ` · ${post.serviceTags.slice(0, 3).join(', ')}` : ''}
                  </div>
                </Cell>
              ))}
          </Group>
        </Panel>
      </View>
    </Root>
  );
}
