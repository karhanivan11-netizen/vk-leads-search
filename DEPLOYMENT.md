# VK Leads Search — Production Deployment

Production-ready deploy VK Mini App (Vercel + Render, без ngrok).

---

## Status

**working** — при корректной настройке env и VK Dev работает по схеме:
- `https://app.<domain>` → frontend
- `https://api.<domain>` → backend  
- `https://vk.com/app<ID>` → Mini App

---

## 1. Подготовка

- [Vercel](https://vercel.com) — frontend
- [Render](https://render.com) — backend + cron workers
- PostgreSQL (Render Postgres / Neon / Supabase)
- [VK Dev](https://dev.vk.com) — Mini App

---

## 2. Backend (Render)

### 2.1 Blueprint (render.yaml)

В корне репо есть `render.yaml`. Dashboard → New → Blueprint → указать репозиторий.

Создаёт:
- **vk-leads-backend** — web service
- **vk-leads-discover-groups** — cron (ежедневно 02:00 UTC)
- **vk-leads-collect-posts** — cron (каждые 6 часов)

### 2.2 PostgreSQL

1. Render Dashboard → New → PostgreSQL
2. Создать БД, скопировать **Internal Database URL**
3. В сервисах (backend + оба cron) → Environment → добавить `DATABASE_URL`

### 2.3 Ручная настройка (без Blueprint)

**Build:**
```bash
npm install && npm run build -w @vk-leads/shared && npm run build -w @vk-leads/backend && npm run db:generate -w @vk-leads/backend
```

**Start:**
```bash
npm run start -w @vk-leads/backend
```

**Release Command** (применение schema перед деплоем):
```bash
npm run db:push -w @vk-leads/backend
```

### 2.4 Seed (первый раз)

После первого деплоя, при необходимости:
```bash
DATABASE_URL="<prod_url>" npm run db:seed -w @vk-leads/backend
```

### 2.5 Результат

- **Backend URL:** `https://vk-leads-backend.onrender.com` (или кастомный домен)
- Проверка: `GET https://<backend-url>/health` → `{"status":"ok"}`
- Проверка DB: `GET https://<backend-url>/health/db` → `{"status":"ok","db":"connected"}`

---

## 3. Frontend (Vercel)

### 3.1 Импорт

1. [Vercel](https://vercel.com) → Add New → Project
2. Импорт репо, Root Directory = корень
3. Build подхватывается из `vercel.json`

### 3.2 Environment Variables

| Ключ | Описание |
|------|----------|
| `VITE_API_URL` | URL backend, **обязательно HTTPS**, напр. `https://vk-leads-backend.onrender.com` |
| `VITE_VK_APP_ID` | ID приложения из VK Dev |

### 3.3 Результат

- **Frontend URL:** `https://app-puce-gamma-65.vercel.app` (текущий prod, см. также `VK_DEV_SETTINGS.md`)
- SPA routing через rewrites в `vercel.json`
- `runtime-config.json` генерируется из `VITE_API_URL` при сборке

---

## 4. Cookie / Session (production)

Для работы в VK iframe используются cookies с `SameSite=None; Secure`:
- User session и Admin session автоматически переключаются в production
- CORS должен разрешать origin frontend-а с `credentials: true` (уже настроено)
- **CORS_ORIGIN** на backend: `*` или `https://your-app.vercel.app` (рекомендуется явно указать frontend URL)

---

## 5. Required Production Env

### Frontend (Vercel)

| Ключ | Обязательно | Пример |
|------|-------------|--------|
| `VITE_API_URL` | да | `https://vk-leads-backend.onrender.com` |
| `VITE_VK_APP_ID` | да | `12345678` |

### Backend (Render)

| Ключ | Обязательно | Пример |
|------|-------------|--------|
| `NODE_ENV` | да | `production` |
| `PORT` | да (Render подставляет) | `3000` |
| `DATABASE_URL` | да | `postgresql://...` |
| `CORS_ORIGIN` | да | `https://vk-leads-search.vercel.app` или `*` |
| `VK_SECRET_KEY` | да | Секретный ключ VK Dev |
| `ADMIN_LOGIN` | да | Логин админа |
| `ADMIN_PASSWORD` | да | bcrypt-хеш или plaintext (хешируется при seed) |
| `ADMIN_SESSION_SECRET` | да | Случайная строка ≥16 символов |

### Worker / Cron (Render)

| Ключ | Обязательно | Пример |
|------|-------------|--------|
| `DATABASE_URL` | да | Тот же, что у backend |
| `VK_ACCESS_TOKEN` | да | Сервисный токен VK (https://vkhost.github.io/) |

### Опционально (billing)

| Ключ | Описание |
|------|----------|
| `YOOKASSA_SHOP_ID` | YooKassa Shop ID |
| `YOOKASSA_SECRET_KEY` | YooKassa Secret Key |
| `YOOKASSA_WEBHOOK_SECRET` | Webhook secret |

---

## 6. Domain / HTTPS Plan

### Вариант A: Стандартные URL (без кастомного домена)

| Компонент | URL |
|-----------|-----|
| Frontend | `https://vk-leads-search.vercel.app` |
| Backend | `https://vk-leads-backend.onrender.com` |

HTTPS уже включён. DNS не нужен.

### Вариант B: Кастомный домен

1. **Домен** (example.com)
2. **Frontend:** Vercel → Settings → Domains → `app.example.com`
3. **Backend:** Render → Settings → Custom Domain → `api.example.com`
4. **DNS:** A/CNAME записи по инструкциям Vercel и Render
5. **HTTPS:** автоматически через Let's Encrypt

| Компонент | URL |
|-----------|-----|
| Frontend | `https://app.example.com` |
| Backend | `https://api.example.com` |

### VK Mini App URL

В VK Dev → Размещение указывать **фронтенд URL**:
- Без кастомного домена: `https://vk-leads-search.vercel.app`
- С кастомным: `https://app.example.com`

---

## 7. VK Settings to Apply

1. [VK Dev](https://dev.vk.com) → приложение → **Размещение**
2. **Desktop URL:** `https://<frontend-url>` (Vercel или app.example.com)
3. **Mobile URL:** `https://<frontend-url>`
4. Сохранить

5. **Настройки** → **Состояние:** «Доступно всем» (для публичного доступа)
6. **Секретный ключ:** скопировать в `VK_SECRET_KEY` на backend
7. **Сервисный ключ:** для worker → `VK_ACCESS_TOKEN` (https://vkhost.github.io/)

---

## 8. Scheduled Worker Plan

### Render Cron (из render.yaml)

| Job | Schedule (UTC) | Описание |
|-----|----------------|----------|
| `vk-leads-discover-groups` | `0 2 * * *` (02:00 ежедневно) | Поиск новых групп через VK API |
| `vk-leads-collect-posts` | `0 */6 * * *` (каждые 6 часов) | Сбор постов из validated групп |

### Ручной запуск (локально)

```bash
# Discover groups
DATABASE_URL="<prod_url>" VK_ACCESS_TOKEN="<token>" npm run start:discover-groups -w @vk-leads/worker

# Collect posts
DATABASE_URL="<prod_url>" VK_ACCESS_TOKEN="<token>" npm run start:collect-posts -w @vk-leads/worker
```

### Альтернативы

- **Railway / Fly.io:** cron через их scheduler или отдельный worker
- **VPS:** `crontab` с `0 2 * * *` и `0 */6 * * *`

---

## 9. DB Rollout (Prisma)

Проект использует **prisma db push** (без migrate):

1. **Первый deploy:** `releaseCommand` в render.yaml выполняет `db:push` перед стартом
2. **Ручной:** `DATABASE_URL="<url>" npm run db:push -w @vk-leads/backend`
3. **Миграции:** при переходе на `prisma migrate` использовать `prisma migrate deploy`

Важно: backend и worker используют одну БД; schema в `apps/backend/prisma/schema.prisma` и `apps/worker/prisma/schema.prisma` должны совпадать.

---

## 10. Final Production URLs

| Роль | URL (пример без домена) |
|------|-------------------------|
| Frontend | `https://vk-leads-search.vercel.app` |
| Backend | `https://vk-leads-backend.onrender.com` |
| Mini App | `https://vk.com/app<ID>` |

---

## 11. Final Verification Checklist

- [ ] Backend: `GET /health` → `{"status":"ok"}`
- [ ] Backend: `GET /health/db` → `{"status":"ok","db":"connected"}`
- [ ] Frontend открывается по HTTPS
- [ ] VK Dev: Desktop URL и Mobile URL = frontend URL
- [ ] `https://vk.com/app<ID>` открывает Mini App
- [ ] Auth: логин через VK проходит
- [ ] Cookie: сессия сохраняется (нет белого экрана после refresh)
- [ ] Search: запрос возвращает данные (с активной подпиской/триалом)
- [ ] Worker: cron jobs выполняются (проверить логи в Render)
- [ ] Логи: `[app] mode= production api url= ...`, `[server] db configured= yes`

---

## 12. Production Diagnostic Logs

| Компонент | Лог |
|-----------|-----|
| Frontend | `[app] mode=... api url=... vk app id=...` |
| Backend | `[server] env=... port=... cors=... db configured=yes/no` |
| Worker | `[worker] fetched=... saved=... group= access=ok/denied` |
| Search | `[search] query=... final results=... subscription active=yes/no` |

---

## Альтернативы

| Компонент | Варианты |
|-----------|----------|
| Frontend | Vercel, Netlify, Cloudflare Pages |
| Backend | Render, Railway, Fly.io |
| БД | Render Postgres, Neon, Supabase |
| Worker | Render Cron, Railway Cron, GitHub Actions, VPS crontab |
