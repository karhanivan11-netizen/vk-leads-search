#!/bin/sh
set -e
cd /app/apps/backend
echo "[backend] prisma generate"
npx prisma generate
echo "[backend] prisma db push"
npx prisma db push
echo "[backend] prisma db seed"
npx prisma db seed
echo "[backend] starting server"
exec node dist/index.js
