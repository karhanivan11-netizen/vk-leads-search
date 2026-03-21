# VK Mini App Dev — чек-лист и фиксы

## Быстрый старт (2 команды)

```bash
# Терминал 1
npm run dev:backend

# Терминал 2
npm run dev:vk
```

dev:vk автоматически: поднимает backend tunnel (если VITE_API_URL=localhost), frontend tunnel, Vite, проверяет доступность.

## Быстрый чек "если снова сломается"

```
□ cloudflared: winget install cloudflare.cloudflared
□ Backend запущен? (npm run dev:backend)
□ Порт 5174 свободен? (закрой предыдущий dev:vk)
□ dev:vk запущен? (npm run dev:vk)
□ Подождал 5 сек после старта?
□ URL в VK Dev обновлён? (Размещение → URL приложения, без trailing slash)
□ VK_AUTH_BYPASS=true в .env для dev без подписи
```

---

## Архитектура dev-окружения

```
[VK WebView] → [cloudflared URL] → [Vite :5174]
                    ↓
[Frontend] → [VITE_API_URL] → [Backend :3000]
```

**Важно:** dev:vk автоматически поднимает backend tunnel при localhost.

---

## Команды

```bash
# Терминал 1: Backend
npm run dev:backend

# Терминал 2: Frontend + туннели (dev:vk поднимает backend tunnel автоматически)
npm run dev:vk
```

dev:vk при VITE_API_URL=localhost сам поднимает backend tunnel и пишет VITE_API_URL в .env.local.

---

## Переменные окружения

| Переменная | Где | Описание |
|------------|-----|----------|
| `VITE_APP_URL` | .env.local (frontend) | Публичный URL приложения (авто) |
| `VITE_API_URL` | .env / .env.local | URL backend. **Не localhost** при тесте с телефона |
| `TUNNEL` | .env | `ngrok` — использовать ngrok. По умолчанию cloudflared |
| `VK_APP_ID` | .env | ID приложения (для баннера и API) |
| `VK_SERVICE_TOKEN` | .env | Service token (опционально, для авто-обновления URL) |

---

## VK Bridge (обязательно)

В `main.tsx`:
- `VKWebAppInit` — при старте
- `VKWebAppReady` — сразу после Init

В `App.tsx`:
- `VKWebAppLoadingCompleted` — в useEffect при первом рендере (в течение ~8 сек)

---

## Анти-паттерны

| Нельзя | Почему |
|--------|--------|
| `VITE_API_URL=http://localhost:3000` при тесте с телефона | localhost = устройство пользователя |
| ngrok без обхода interstitial | WebView может не пройти "Visit Site" |
| Забыть VKWebAppLoadingCompleted | VK показывает "Не удалось загрузить" через 8 сек |
| URL в VK с trailing slash | Может ломать загрузку |
| Запускать dev:vk до backend | API не отвечает |

---

## Fallback: только ngrok

```bash
TUNNEL=ngrok npm run dev:vk
```

ngrok может показывать interstitial — если WebView не грузится, используй cloudflared.

---

## Стабильный URL (production-like)

- **ngrok paid:** static domain
- **cloudflared:** `cloudflared tunnel create` + named tunnel (требует Cloudflare аккаунт)
- **Локально:** деплой на Vercel/Netlify для dev-ветки
