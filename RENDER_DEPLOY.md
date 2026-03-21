# Render Backend — deploy instructions

## Root cause 404

Render deploys from **GitHub**. Если репо не подключён или код не запушен — backend не задеплоится.

**Проверка:** `git status` — если "not a git repository", сначала:
```bash
git init
git add .
git commit -m "Initial"
# Создай репо на github.com, затем:
git remote add origin https://github.com/<USER>/<REPO>.git
git branch -M main
git push -u origin main
```

---

## Exact Render settings

| Setting | Value |
|---------|-------|
| **Root Directory** | *(empty — repo root)* |
| **Build Command** | `npm install && npm run build -w @vk-leads/shared && npm run build -w @vk-leads/backend && npm run db:generate -w @vk-leads/backend` |
| **Start Command** | `node apps/backend/dist/index.js` |
| **Release Command** | `npm run db:push -w @vk-leads/backend` |
| **Health Check Path** | `/health` |

## Required env (backend)

| Key | Source |
|-----|--------|
| `NODE_ENV` | `production` (Blueprint sets) |
| `DATABASE_URL` | fromDatabase (Blueprint) or manual Postgres URL |
| `CORS_ORIGIN` | `https://app-puce-gamma-65.vercel.app` or `*` |
| `VK_SECRET_KEY` | VK Dev secret key |
| `ADMIN_LOGIN` | Admin login |
| `ADMIN_PASSWORD` | Admin password |
| `ADMIN_SESSION_SECRET` | Random string ≥16 chars |

---

## Variant A — Blueprint (one-click)

1. Push repo to GitHub
2. [dashboard.render.com](https://dashboard.render.com) → **New** → **Blueprint**
3. Connect GitHub repo
4. Render reads `render.yaml` → creates vk-leads-db + vk-leads-backend + cron
5. **vk-leads-backend** → **Environment** → set `sync:false` vars: CORS_ORIGIN, VK_SECRET_KEY, ADMIN_LOGIN, ADMIN_PASSWORD, ADMIN_SESSION_SECRET
6. Deploy completes automatically

---

## Variant B — Manual Web Service

1. [dashboard.render.com](https://dashboard.render.com) → **New** → **Web Service**
2. Connect GitHub repo
3. **Root Directory:** *(leave empty)*
4. **Build Command:** `npm install && npm run build -w @vk-leads/shared && npm run build -w @vk-leads/backend && npm run db:generate -w @vk-leads/backend`
5. **Start Command:** `node apps/backend/dist/index.js`
6. **Release Command:** `npm run db:push -w @vk-leads/backend`
7. **Health Check Path:** `/health`
8. **Environment:** Add all required vars (incl. DATABASE_URL from Render Postgres or external)
9. **Create Web Service** → wait for deploy

---

## Verify

- https://vk-leads-backend.onrender.com/health → `{"status":"ok"}`
- https://vk-leads-backend.onrender.com/health/db → `{"status":"ok","db":"connected"}`
