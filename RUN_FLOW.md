# Порядок запуска VK Leads Search

## Как устроено приложение

```
┌─────────────┐     GET /api/v1/search     ┌─────────────┐     prisma.leadPost.findMany()     ┌─────────────┐
│  Frontend   │ ─────────────────────────► │   Backend    │ ─────────────────────────────────► │  PostgreSQL │
│  (Vite)     │     данные в JSON          │  (Fastify)   │     таблица LeadPost               │  LeadPost   │
└─────────────┘                            └─────────────┘     ↑                              └─────────────┘
                                                               │
                                                               │ prisma.leadPost.upsert()
                                                               │
                                                      ┌────────┴────────┐
                                                      │     Worker      │
                                                      │ collect-posts   │
                                                      │ VK API → БД    │
                                                      └─────────────────┘
```

- **Frontend** не хранит данные: всё приходит с backend через API.
- **Backend** не генерирует данные: читает из PostgreSQL (таблица LeadPost).
- **База** наполняется только **Worker'ом**: он забирает посты из VK API и записывает в LeadPost.

Без worker (или без seed + ручного заполнения) таблица LeadPost пуста → search возвращает `posts: []` → UI показывает «Ничего не найдено».

---

## Почему «просто запустить сервер» недостаточно

| Что не сделано | Что произойдёт |
|----------------|----------------|
| **Backend без БД** | В production — `process.exit(1)` при отсутствии `DATABASE_URL`. В dev — ошибки Prisma при любом запросе. |
| **БД без schema** | Prisma не найдёт таблицы → ошибка при первом запросе к search. |
| **БД пустая (LeadPost пуст)** | Search возвращает `{ posts: [], total: 0 }` → «Ничего не найдено». |
| **Frontend без backend** | `fetch` к API падает → «API URL not configured» или «Failed to fetch» → белый экран или ошибка. |
| **Worker не запускался** | LeadPost пуста → search всегда пустой. |

---

## Локальный запуск (минимальный порядок)

### 1. Инфраструктура и env

```bash
# PostgreSQL (docker-compose или локально)
docker-compose up -d

# .env в корне и в apps
cp .env.example .env
cp .env apps/backend/.env
cp .env apps/worker/.env

# DATABASE_URL в .env обязателен
# VK_ACCESS_TOKEN в apps/worker/.env — для worker
```

### 2. Зависимости и Prisma

```bash
npm install
npm run build -w @vk-leads/shared
npm run db:generate -w @vk-leads/backend
```

### 3. Схема и начальные данные

```bash
npm run db:push -w @vk-leads/backend
npm run db:seed -w @vk-leads/backend
```

### 4. Наполнение LeadPost (worker)

```bash
# VK_ACCESS_TOKEN в apps/worker/.env
npm run job:collect-posts -w @vk-leads/worker
```

Без этого шага search будет возвращать пустой массив.

### 5. Backend и Frontend

```bash
# Терминал 1
npm run dev:backend

# Терминал 2
npm run dev:frontend
```

Или вместе: `npm run dev`

### 6. VK Mini App (опционально, локально)

- Нужен HTTPS (cloudflared/ngrok): `npm run dev:vk`
- VK Dev → Размещение → URL = туннель

---

## Production (минимальный порядок)

### 1. PostgreSQL

- Создать БД (Render, Railway, Neon)
- Получить `DATABASE_URL`

### 2. Backend (Render)

- Deploy: build + start по `render.yaml`
- Env: `DATABASE_URL`, `CORS_ORIGIN`, `VK_SECRET_KEY`, `ADMIN_*`
- После деплоя:
  ```bash
  DATABASE_URL="<url>" npm run db:push -w @vk-leads/backend
  DATABASE_URL="<url>" npm run db:seed -w @vk-leads/backend
  ```

### 3. Worker

- Запустить вручную или по cron:
  ```bash
  DATABASE_URL="<url>" VK_ACCESS_TOKEN="<token>" npm run job:collect-posts -w @vk-leads/worker
  ```
- Без worker LeadPost остаётся пустой.

### 4. Frontend (Vercel)

- Deploy по `vercel.json`
- Env: `VITE_API_URL` (URL backend), `VITE_VK_APP_ID`

### 5. VK Dev

- Desktop URL, Mobile URL = `https://<vercel-url>`

---

## Необходимые сервисы

| Сервис | Роль |
|--------|------|
| **PostgreSQL** | Хранит User, Group, LeadPost, Subscription и т.д. |
| **Backend** | API, auth, читает LeadPost для search |
| **Worker** | Сбор постов из VK API → запись в LeadPost |
| **Frontend** | UI, запросы к backend |
| **VK** | Хостинг Mini App (URL на frontend) |

---

## Проверка по коду

- **Search читает из LeadPost:** `apps/backend/src/routes/search.ts` → `prisma.leadPost.findMany()`
- **Worker пишет в LeadPost:** `apps/worker/src/jobs/collect-posts.ts` → `prisma.leadPost.upsert()`
- **Frontend зависит от backend:** `apps/frontend/src/api/client.ts` → `fetch(base + path)`; `apps/frontend/src/screens/Results.tsx` → `api.get('/api/v1/search?...')`
- **Backend без DATABASE_URL в prod:** `apps/backend/src/index.ts` → `process.exit(1)` при отсутствии `DATABASE_URL`
