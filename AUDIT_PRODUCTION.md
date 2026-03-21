# Production Audit — VK Mini App

Полный аудит проекта для запуска в production (Vercel + Render + PostgreSQL + VK Mini App).

---

## Critical issues (блокируют запуск)

### 1. ~~`runtime-config.json` с localhost в production~~ ✅ ИСПРАВЛЕНО
- **Было:** `public/runtime-config.json` содержал `http://localhost:3029`, попадал в production build
- **Исправлено:** Vite-плагин перезаписывает `runtime-config.json` при сборке из `VITE_API_URL`; файл добавлен в `.gitignore`

### 2. ~~Отсутствует импорт `Button` в `Results.tsx`~~ ✅ ИСПРАВЛЕНО
- **Было:** `Button` использовался без import → белый экран при ошибке SUBSCRIPTION_REQUIRED
- **Исправлено:** добавлен import `Button` из `@vkontakte/vkui`

### 3. ~~API search не возвращал `group` для Results~~ ✅ ИСПРАВЛЕНО
- **Было:** Results ожидает `post.group?.name`, API возвращал только `source`
- **Исправлено:** в ответ search добавлено поле `group: { name, screenName }`

### 4. VITE_API_URL обязателен при сборке frontend
- **Где:** Vercel Dashboard → Project → Settings → Environment Variables
- **Критично:** без `VITE_API_URL` fallback будет `localhost:3000`, все API-запросы провалятся

### 5. VK_SECRET_KEY обязателен для авторизации
- **Где:** Render Dashboard → Environment
- **Риск:** без него `/api/v1/auth/login` вернёт 500, вход через VK не сработает

### 6. DATABASE_URL и миграции
- **База:** PostgreSQL (Render, Railway, Neon, Supabase)
- **Действие:** `db:push` + `db:seed` перед первым деплоем backend

### 7. VITE_VK_APP_ID для redirect
- **Где:** `LoginPage.tsx` → `https://vk.com/app${VITE_VK_APP_ID}#`
- **Риск:** без него или с пустым значением redirect ведёт на `https://vk.com/app#`

---

## Warnings (могут сломаться)

### 1. Worker не в Render
- **Факт:** `render.yaml` разворачивает только backend. Worker (`job:collect-posts`) нужно запускать отдельно (cron, вручную, отдельный сервис)
- **Риск:** без worker в `LeadPost` нет данных, поиск возвращает пустой массив

### 2. VK_ACCESS_TOKEN для worker
- **Где:** `apps/worker/.env` или переменная окружения при запуске
- **Риск:** без токена `collectPosts` не получает посты из VK API

### 3. Seed группы — не подходят для лидов
- **Факт:** seed создаёт "Подслушано Мурино", "Подслушано СПб"
- **Риск:** контент может не содержать заявок (электрик, сантехник). Нужны группы с локальными объявлениями/запросами услуг

### 4. CORS_ORIGIN
- **Рекомендация:** задать явно `https://your-app.vercel.app` вместо `*` в production

### 5. Дублирование Prisma schema
- **Факт:** `apps/backend/prisma/schema.prisma` и `apps/worker/prisma/schema.prisma` — копии
- **Риск:** при изменениях нужна синхронизация вручную

### 6. Frontend build: `tsc` падает
- **Факт:** `npm run build` включает `tsc -b`, в проекте есть TS-ошибки
- **Текущее решение:** `build:prod` (только `vite build`) — используется в Vercel
- **Риск:** возможны ошибки типов в runtime

---

## Missing parts (чего не хватает)

### 1. План для trial пользователей
- **Факт:** `canAccessLeads` проверяет `trialEndsAt` и `accessEndsAt`, но логика выдачи trial при первом логине не очевидна
- **Нужно:** убедиться, что при первом входе через VK пользователю выдаётся trial (например, в auth/login или отдельный endpoint)

### 2. Worker в CI/CD
- **Факт:** нет расписания для `job:collect-posts`
- **Варианты:** Render Cron Job, GitHub Actions, внешний cron-сервис

### 3. YooKassa / оплата
- **Факт:** есть routes для payment, модель Payment
- **Статус:** для MVP может быть не критично, но для монетизации нужно настроить

### 4. Логирование и мониторинг
- **Факт:** только `console.log` / Fastify logger
- **Рекомендация:** Sentry, LogTail или аналог для production

---

## What works already

| Компонент | Статус |
|-----------|--------|
| Frontend production build | ✅ `build:prod` работает |
| VITE_API_URL в prod | ✅ используется как fallback; runtime-config перезаписывается при сборке |
| VK Bridge | ✅ init, ready, loadingCompleted; безопасно вне WebView |
| Backend PORT | ✅ `process.env.PORT` в production |
| CORS | ✅ `CORS_ORIGIN` или `*` |
| DATABASE_URL | ✅ используется в Prisma |
| /health, /health/db | ✅ есть |
| Dev-only writePortToEnv | ✅ не вызывается в production |
| API /search | ✅ читает LeadPost, возвращает posts |
| SPA routing (vercel.json) | ✅ rewrites на index.html |
| Auth (VK sign) | ✅ `verifyVkSign`, VK_AUTH_BYPASS только в dev |
| Results error handling | ✅ 401, SUBSCRIPTION_REQUIRED, empty state |

---

## Exact steps to launch

### 1. База данных
```bash
# Создать PostgreSQL (Render / Railway / Neon)
# Скопировать DATABASE_URL
```

### 2. Backend (Render)
1. New → Web Service, подключить репо
2. Build: `npm install && npm run build -w @vk-leads/shared && npm run build -w @vk-leads/backend && npm run db:generate -w @vk-leads/backend`
3. Start: `npm run start -w @vk-leads/backend`
4. Env: `NODE_ENV=production`, `DATABASE_URL`, `CORS_ORIGIN`, `VK_SECRET_KEY`, `ADMIN_*`
5. После деплоя:
```bash
DATABASE_URL="<url>" npm run db:push -w @vk-leads/backend
DATABASE_URL="<url>" npm run db:seed -w @vk-leads/backend
```

### 3. Frontend (Vercel)
1. Import project
2. Build — по умолчанию используется `vercel.json`
3. Env: `VITE_API_URL=https://vk-leads-backend.onrender.com`, `VITE_VK_APP_ID=<app_id>`
4. Deploy

### 4. VK Dev
1. Размещение → Desktop URL / Mobile URL = `https://<vercel-app>.vercel.app`
2. Убедиться, что HTTPS и URL совпадают

### 5. Worker (опционально, для данных)
```bash
DATABASE_URL="<url>" VK_ACCESS_TOKEN="<token>" npm run job:collect-posts -w @vk-leads/worker
```
Запускать по расписанию (cron) или вручную после добавления групп в /admin/groups.

---

## Required env variables

### Frontend (Vercel)
| Переменная | Описание |
|------------|----------|
| `VITE_API_URL` | URL backend, напр. `https://vk-leads-backend.onrender.com` |
| `VITE_VK_APP_ID` | ID приложения VK из dev.vk.com |

### Backend (Render)
| Переменная | Описание |
|------------|----------|
| `NODE_ENV` | `production` |
| `DATABASE_URL` | PostgreSQL connection string |
| `CORS_ORIGIN` | `https://your-app.vercel.app` или `*` |
| `VK_SECRET_KEY` | Секретный ключ приложения VK |
| `ADMIN_LOGIN` | Логин админа |
| `ADMIN_PASSWORD` | Пароль админа |
| `ADMIN_SESSION_SECRET` | Случайная строка (≥16 символов) |

### Worker (локально / cron)
| Переменная | Описание |
|------------|----------|
| `DATABASE_URL` | Тот же, что у backend |
| `VK_ACCESS_TOKEN` | Токен VK API с правами на wall |

---

## Files to change (уже внесены)

| Файл | Изменение |
|------|-----------|
| `apps/frontend/src/screens/Results.tsx` | Добавлен import `Button` |
| `apps/backend/src/routes/search.ts` | Добавлено поле `group` в ответ |
| `apps/frontend/vite.config.ts` | Плагин записи `runtime-config.json` из `VITE_API_URL` |
| `.gitignore` | Игнорирование `**/public/runtime-config.json` |

---

## Дополнительно: остановить отслеживание runtime-config в git

Если `public/runtime-config.json` уже в репозитории:
```bash
git rm --cached apps/frontend/public/runtime-config.json
git commit -m "Stop tracking runtime-config.json"
```
