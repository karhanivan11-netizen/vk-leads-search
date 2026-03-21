# VK Leads Search — Monorepo

VK Mini App для поиска заявок на услуги в Санкт-Петербурге и Ленинградской области.

## Структура

```
├── apps/
│   ├── backend/     # Fastify + Prisma + PostgreSQL
│   ├── frontend/    # React + Vite + VKUI + VK Bridge
│   └── worker/      # Worker для сбора постов из VK API
├── packages/
│   └── shared/      # Общие типы и константы
├── docker-compose.yml
└── .env.example
```

## Быстрый старт

### 1. Запуск инфраструктуры

```bash
docker-compose up -d
```

### 2. Установка зависимостей

```bash
npm install
```

### 3. База данных

```bash
# Создать .env (Prisma ищет в apps/backend и apps/worker)
cp .env.example .env
cp .env apps/backend/.env
cp .env apps/worker/.env

# Собрать shared, сгенерировать Prisma
npm run build -w @vk-leads/shared
npm run db:generate

# Применить схему
npm run db:push

# Заполнить тарифы и BillingConfig
npm run db:seed
```

> **BillingConfig**: создаётся автоматически при первом обращении к `/admin/billing` или при выполнении `db:seed`.

### 4. Запуск приложений

```bash
# Backend + Frontend
npm run dev

# Или по отдельности:
npm run dev:backend
npm run dev:frontend
npm run dev:worker
```

### 4.1. VK Mini App — локальная разработка

VK Mini App требует HTTPS. `localhost` не работает внутри iframe VK. По умолчанию используется **cloudflared** (без interstitial, надёжно для WebView).

**1. Установка cloudflared**

```bash
winget install cloudflare.cloudflared
# или: https://developers.cloudflare.com/cloudflare-one/connections/connect-apps/install-and-setup/installation/
```

**2. Запуск**

```bash
# Терминал 1: Backend
npm run dev:backend

# Терминал 2: Frontend + туннель
npm run dev:vk
```

Скрипт `dev:vk` автоматически:
- запускает cloudflared (или ngrok при `TUNNEL=ngrok`) и Vite на порту 5174
- получает HTTPS URL
- сохраняет `VITE_APP_URL` в `.env.local`
- выводит баннер с URL

**3. Настройка VK (один раз)**

- Открой [VK Dev](https://dev.vk.com) → приложение → **Размещение**
- Вставь ngrok URL из баннера в поле **«URL приложения»**
- Сохрани

**4. Проверка**

- Открой `vk.com/app<ID>` — приложение должно загрузиться
- Launch params приходят через VK Bridge
- Backend авторизует пользователя (при `VK_AUTH_BYPASS=true` или с валидной подписью)

**5. Где взять URL**

- В баннере после `npm run dev:vk` (автоматически)
- Или [http://localhost:4040](http://localhost:4040) — веб-интерфейс ngrok

**6. Автообновление URL в VK (опционально)**

Добавь в `.env`:
```
VK_APP_ID=12345678
VK_SERVICE_TOKEN=<service token из настроек приложения>
VK_GROUP_ID=<ID группы-владельца, если приложение привязано к группе>
```

Тогда `dev:vk` попытается обновить URL в VK через API. Если API не поддерживает обновление (standalone-приложения), выведется инструкция для ручной вставки.

**Важно:** с телефона `VITE_API_URL=http://localhost:3000` не работает (localhost = устройство пользователя). Запусти второй туннель: `cloudflared tunnel --url http://localhost:3000` и укажи `VITE_API_URL=https://xxx.trycloudflare.com` в `apps/frontend/.env.local`.

**Опционально:** ngrok static domain (платный) даёт постоянный URL. Альтернатива: [cloudflared](https://developers.cloudflare.com/cloudflare-one/connections/connect-apps/) (`cloudflared tunnel --url http://localhost:5174`).

### 5. Worker: сбор постов

```bash
# Добавить VK_ACCESS_TOKEN в apps/worker/.env (токен из настроек VK приложения)
# Запуск сбора:
npm run job:collect-posts -w @vk-leads/worker

# Или через админку: /admin/groups → кнопка "Запустить сбор"
# POST /api/admin/worker/run-once — ручной запуск
```

**Диагностика:** если кандидатов 0:
- Проверьте, что есть активные группы в /admin/groups
- Добавьте VK_ACCESS_TOKEN в apps/worker/.env
- Для отладки: `DEBUG_LEADS=true` в .env — сохраняет все посты без фильтров

## Auth

- **Admin**: логин/пароль на `/login` → доступ в `/admin`
- **User**: VK Mini App → доступ в `/`
- **Session**: `GET /api/v1/auth/session` — тип сессии (admin | user | none)

### VK Mini App auth

Для production требуется `VK_SECRET_KEY` (секретный ключ приложения из настроек VK). Backend проверяет подпись launch params.

Для локальной разработки без VK: `VK_AUTH_BYPASS=true` + `NODE_ENV=development` — тогда проверка подписи отключается.

## API

- `POST /api/v1/auth/login` — авторизация VK Mini App (устанавливает user cookie)
- `GET /api/v1/auth/me` — текущий пользователь
- `GET /api/v1/auth/session` — единая сессия
- `POST /api/admin/auth/login` — вход админа
- `POST /api/admin/auth/logout` — выход админа
- `GET /api/admin/auth/me` — текущий админ
- `GET /api/v1/search?q=...&service=...` — поиск заявок
- `GET /api/v1/subscription/status` — статус подписки
- `POST /api/v1/subscription/trial` — активация пробного периода
- `POST /api/v1/subscription/create-payment` — создание оплаты
- `POST /api/v1/payment/webhook` — webhook ЮKassa

## Production Deployment

См. **[DEPLOYMENT.md](DEPLOYMENT.md)** — деплой frontend (Vercel) и backend (Render), настройка VK Mini App.

## Тарифы

- **Пробный** — 1 час, один раз на аккаунт
- **3 дня** — платный
- **30 дней** — платный
