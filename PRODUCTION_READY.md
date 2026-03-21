# Production Readiness — Execution Summary

## Critical fixes applied

1. **Frontend apiConfig** — No localhost in production; VITE_API_URL enforced; runtime-config only used if HTTPS
2. **Frontend main.tsx** — VK Bridge init wrapped in try/catch; debug logs (mode, vk app id)
3. **Frontend api client** — Guard for empty API URL; throws clear error
4. **Backend index.ts** — Startup logs (env, port, cors, db); DATABASE_URL required in production (exit 1 if missing)
5. **Backend session.ts** — Fixed setCookie type (name, value, opts) to match @fastify/cookie
6. **Search routes** — Added console.log ([search] query, before/after filters)
7. **Worker collect-posts** — Skip posts with empty text; filter fetch results; [worker] fetched/saved/skipped logs
8. **vercel.json** — SPA rewrite excludes assets/, index.html, runtime-config.json
9. **render.yaml** — Clarified monorepo root; start command correct

## Files changed

- `apps/frontend/src/lib/apiConfig.ts`
- `apps/frontend/src/main.tsx`
- `apps/frontend/src/api/client.ts`
- `apps/backend/src/index.ts`
- `apps/backend/src/lib/session.ts`
- `apps/backend/src/routes/search.ts`
- `apps/worker/src/jobs/collect-posts.ts`
- `vercel.json`
- `render.yaml`

## Remaining risks

1. **Worker not on Render** — Run `job:collect-posts` manually or via cron; no data without it
2. **VK_ACCESS_TOKEN** — Worker needs it; add to env when running
3. **Seed groups** — May not contain service leads (electrician, plumber); add relevant VK groups in /admin/groups
4. **Backend TS** — Build passes; any future session/cookie type changes may need review

## Exact deploy steps

### 1. Database
```bash
# Create PostgreSQL (Render, Railway, Neon)
# Copy DATABASE_URL
```

### 2. Backend (Render)
1. New Web Service → Connect repo
2. Build: `npm install && npm run build -w @vk-leads/shared && npm run build -w @vk-leads/backend && npm run db:generate -w @vk-leads/backend`
3. Start: `npm run start -w @vk-leads/backend`
4. Root directory: leave empty (repo root)
5. Set env: NODE_ENV, DATABASE_URL, CORS_ORIGIN, VK_SECRET_KEY, ADMIN_LOGIN, ADMIN_PASSWORD, ADMIN_SESSION_SECRET
6. Deploy
7. Run migrations:
```bash
DATABASE_URL="<url>" npm run db:push -w @vk-leads/backend
DATABASE_URL="<url>" npm run db:seed -w @vk-leads/backend
```

### 3. Frontend (Vercel)
1. Import project
2. Root directory: repo root
3. Build uses vercel.json
4. Env: VITE_API_URL=<backend-url>, VITE_VK_APP_ID=<app_id>
5. Deploy

### 4. VK Dev
1. Размещение → Desktop URL, Mobile URL = https://<vercel-app>.vercel.app
2. HTTPS required

### 5. Worker (ingestion)
```bash
DATABASE_URL="<url>" VK_ACCESS_TOKEN="<token>" npm run job:collect-posts -w @vk-leads/worker
```
Schedule via cron or run periodically.

## Required env variables

### Frontend (Vercel)
| Key | Value |
|-----|-------|
| VITE_API_URL | https://vk-leads-backend.onrender.com (or backend URL) |
| VITE_VK_APP_ID | App ID from VK Dev |

### Backend (Render)
| Key | Value |
|-----|-------|
| NODE_ENV | production |
| DATABASE_URL | PostgreSQL URL |
| CORS_ORIGIN | https://your-app.vercel.app or * |
| VK_SECRET_KEY | VK app secret |
| ADMIN_LOGIN | admin |
| ADMIN_PASSWORD | secure password |
| ADMIN_SESSION_SECRET | random 16+ chars |

### Worker (local/cron)
| Key | Value |
|-----|-------|
| DATABASE_URL | same as backend |
| VK_ACCESS_TOKEN | VK API token |

### VK
- Desktop URL, Mobile URL: HTTPS frontend URL
- Secret key: same as VK_SECRET_KEY

## Final verification checklist

- [ ] Frontend URL opens (no 404)
- [ ] Backend /health returns 200
- [ ] Backend /health/db returns 200 (DB connected)
- [ ] /api/v1/search returns data (with valid auth + subscription)
- [ ] VK Mini App opens without white screen
- [ ] Frontend successfully calls backend (check [app] api url= in console)
