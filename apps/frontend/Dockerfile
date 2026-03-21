FROM node:20-alpine AS base
WORKDIR /app

FROM base AS deps
COPY package.json package-lock.json* ./
COPY apps ./apps
COPY packages ./packages
RUN npm install

FROM base AS builder
ARG VITE_API_URL=""
ENV VITE_API_URL=$VITE_API_URL
COPY --from=deps /app/node_modules ./node_modules
COPY --from=deps /app/package.json ./
COPY . .
RUN npm run build -w @vk-leads/shared
RUN npm run build:prod -w @vk-leads/frontend

FROM nginx:alpine AS runner
RUN apk add --no-cache curl
COPY --from=builder /app/apps/frontend/dist /usr/share/nginx/html
COPY apps/frontend/nginx.conf /etc/nginx/conf.d/default.conf
EXPOSE 80
CMD ["nginx", "-g", "daemon off;"]
