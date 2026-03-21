import { useState } from 'react';
import {
  Root,
  View,
  Panel,
  PanelHeader,
  PanelHeaderBack,
  FormItem,
  Input,
  Button,
  Group,
} from '@vkontakte/vkui';
import { useApp } from '../context/AppContext';

interface SearchProps {
  params?: { query?: string; service?: string };
}

export function Search({ params }: SearchProps) {
  const { navigate } = useApp();
  const [query, setQuery] = useState(params?.query ?? '');
  const [service, setService] = useState(params?.service ?? '');
  const handleSearch = () => {
    if (!query.trim()) return;
    navigate('results', { query: query.trim(), service: service.trim() });
  };

  return (
    <Root activeView="main">
      <View id="main" activePanel="search">
        <Panel id="search">
          <PanelHeader
            before={<PanelHeaderBack onClick={() => navigate('home')} />}
          >
            Поиск
          </PanelHeader>
          <Group>
            <FormItem top="Услуга или ключевые слова">
              <Input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Например: сантехник, ремонт"
              />
            </FormItem>
            <FormItem top="Дополнительный фильтр (опционально)">
              <Input
                value={service}
                onChange={(e) => setService(e.target.value)}
                placeholder="Например: замена труб"
              />
            </FormItem>
            <FormItem>
              <Button
                size="l"
                stretched
                onClick={handleSearch}
              >
                Искать
              </Button>
            </FormItem>
          </Group>
        </Panel>
      </View>
    </Root>
  );
}
