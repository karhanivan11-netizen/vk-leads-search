# Production Checklist — VK Mini App End-to-End

## Status: blocked (backend 404)

Backend на Render пока не отвечает — нужен push в GitHub и deploy.

---

## Git readiness ✓

- `.gitignore`: node_modules, dist, .env, .env.local, *.tsbuildinfo, .vercel
- Секреты не попадут в git
- `git status` — убедись, что нет .env, node_modules

---

## Vercel settings

| Setting | Value |
|---------|-------|
| **Root Directory** | *(пусто — корень репо)* |
| **Build Command** | `npm run build -w @vk-leads/shared && npm run build -w @vk-leads/frontend` |
| **Output Directory** | `apps/frontend/dist` |
| **Required env** | `VITE_API_URL`, `VITE_VK_APP_ID` |

---

## Render settings

| Setting | Value |
|---------|-------|
| **Root Directory** | *(пусто)* |
| **Build Command** | `npm install && npm run build -w @vk-leads/shared && npm run build -w @vk-leads/backend && npm run db:generate -w @vk-leads/backend` |
| **Start Command** | `node apps/backend/dist/index.js` |
| **Release Command** | `npm run db:push -w @vk-leads/backend` |
| **Health Check Path** | `/health` |
| **Required env** | NODE_ENV, DATABASE_URL, CORS_ORIGIN, VK_SECRET_KEY, ADMIN_*, VK_ACCESS_TOKEN (cron) |

---

## VK Dev settings

```
Desktop URL = https://app-puce-gamma-65.vercel.app
Mobile URL  = https://app-puce-gamma-65.vercel.app
```

**Почему была карточка:** VK загружает этот URL в iframe. Если localhost / пусто / 404 — iframe не грузится → карточка. Нужен рабочий HTTPS frontend URL.

---

## Exact git commands

```powershell
cd c:\Users\msi12\app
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

---

## Exact deploy steps

1. **GitHub** — push (команды выше)
2. **Vercel** — Import repo → env: VITE_API_URL, VITE_VK_APP_ID → Deploy
3. **Render** — Blueprint или Web Service → connect repo → env → Deploy
4. **VK Dev** — Размещение → Desktop/Mobile URL = frontend URL → Save

---

## Final verification URLs

- **Frontend:** https://app-puce-gamma-65.vercel.app
- **Backend /health:** https://vk-leads-backend.onrender.com/health
- **Backend /health/db:** https://vk-leads-backend.onrender.com/health/db
- **Mini App:** https://vk.com/app54492675

---

## Expected final result

- Frontend открывается по HTTPS
- /health → `{"status":"ok"}`
- /health/db → `{"status":"ok","db":"connected"}`
- https://vk.com/app54492675 открывает приложение (LoginPage или Home)
- Auth, trial, subscription, search работают end-to-end
