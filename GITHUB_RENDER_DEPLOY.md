# GitHub → Render: deploy backend

## Git readiness

- `.gitignore` исключает: `node_modules`, `dist`, `.env`, `.env.local`, `.env.*.local`, `.vercel`, логи
- Секреты в `.env` **не попадут** в git
- Перед push: убедись, что в `git status` нет `.env`, `.env.local`, `node_modules`

---

## Exact git commands (PowerShell / Windows)

```powershell
cd c:\Users\msi12\app

# Первый раз: задать имя и email для коммитов
git config user.email "your@email.com"
git config user.name "Your Name"

git init
git add .
git status
git commit -m "Initial commit"
git branch -M main
git remote add origin https://github.com/<USER>/<REPO>.git
git push -u origin main
```

Подставь `<USER>` и `<REPO>` (например, `myuser` и `vk-leads-search`).

Перед push: создай пустой репо на [github.com/new](https://github.com/new), без README/license.

---

## Exact Render backend settings

| Setting | Value |
|---------|-------|
| **Root Directory** | *(оставить пустым)* |
| **Build Command** | `npm install && npm run build -w @vk-leads/shared && npm run build -w @vk-leads/backend && npm run db:generate -w @vk-leads/backend` |
| **Start Command** | `node apps/backend/dist/index.js` |
| **Release Command** | `npm run db:push -w @vk-leads/backend` |
| **Health Check Path** | `/health` |

---

## Required env (Render backend)

| Key | Value |
|-----|-------|
| `NODE_ENV` | `production` |
| `DATABASE_URL` | Postgres connection string (Render Postgres или внешний) |
| `CORS_ORIGIN` | `https://app-puce-gamma-65.vercel.app` или `*` |
| `VK_SECRET_KEY` | Секретный ключ VK Dev |
| `ADMIN_LOGIN` | Логин админа |
| `ADMIN_PASSWORD` | Пароль админа |
| `ADMIN_SESSION_SECRET` | Случайная строка ≥16 символов |

---

## Exact Render deploy steps

### Вариант A — Blueprint

1. [dashboard.render.com](https://dashboard.render.com) → **New** → **Blueprint**
2. **Connect account** → GitHub
3. Выбрать репо, **Connect**
4. Render подхватит `render.yaml` → vk-leads-db + vk-leads-backend + cron
5. **vk-leads-backend** → **Environment** → задать: CORS_ORIGIN, VK_SECRET_KEY, ADMIN_LOGIN, ADMIN_PASSWORD, ADMIN_SESSION_SECRET

### Вариант B — Web Service (только backend)

1. Render Dashboard → **New** → **Web Service**
2. **Connect repository** → GitHub → выбрать репо
3. **Name:** `vk-leads-backend`
4. **Root Directory:** *(пусто)*
5. **Build Command:** скопировать из таблицы выше
6. **Start Command:** `node apps/backend/dist/index.js`
7. **Release Command:** `npm run db:push -w @vk-leads/backend`
8. **Health Check Path:** `/health`
9. **Instance Type:** Free
10. **Environment:** New PostgreSQL (или подключить существующий) → добавить все env
11. **Create Web Service**

---

## Final verification

- https://vk-leads-backend.onrender.com/health → `{"status":"ok"}`
- https://vk-leads-backend.onrender.com/health/db → `{"status":"ok","db":"connected"}`
