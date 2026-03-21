FROM node:20-slim AS base
WORKDIR /app

FROM base AS deps
COPY package.json package-lock.json* ./
COPY apps ./apps
COPY packages ./packages
RUN npm install

FROM base AS builder
COPY --from=deps /app/node_modules ./node_modules
COPY --from=deps /app/package.json ./
COPY . .
RUN npm run build -w @vk-leads/shared
RUN npm run build -w @vk-leads/worker
ENV PRISMA_CLI_BINARY_TARGETS=debian-openssl-3.0.x
RUN npm run db:generate -w @vk-leads/worker

FROM base AS runner
RUN apt-get update && apt-get install -y --no-install-recommends openssl ca-certificates && rm -rf /var/lib/apt/lists/*
COPY --from=builder /app/node_modules ./node_modules
COPY --from=builder /app/apps/worker/dist ./apps/worker/dist
COPY --from=builder /app/apps/worker/prisma ./apps/worker/prisma
COPY --from=builder /app/packages/shared ./packages/shared
COPY --from=builder /app/package.json ./
WORKDIR /app/apps/worker
ENV NODE_ENV=production
CMD ["node", "dist/index.js", "collect-posts"]
