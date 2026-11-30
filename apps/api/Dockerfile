# syntax=docker/dockerfile:1

FROM node:22-alpine AS base
WORKDIR /app

FROM base AS deps
RUN apk add --no-cache python3 make g++
COPY package.json ./
COPY packages/shared-types/package.json ./packages/shared-types/
COPY packages/video-engine/package.json ./packages/video-engine/
COPY apps/api/package.json ./apps/api/
COPY apps/web/package.json ./apps/web/
RUN npm install --workspaces --include-workspace-root

FROM deps AS builder
COPY tsconfig.base.json ./
COPY packages/shared-types ./packages/shared-types
COPY apps/api ./apps/api
RUN npm run build -w @studio/shared-types && npm run build -w @studio/api

FROM base AS runtime-base
ENV NODE_ENV=production
COPY --from=deps /app/node_modules ./node_modules
COPY --from=builder /app/package.json ./package.json
COPY --from=builder /app/packages/shared-types/package.json ./packages/shared-types/package.json
COPY --from=builder /app/packages/shared-types/dist ./packages/shared-types/dist
COPY --from=builder /app/apps/api/package.json ./apps/api/package.json
COPY --from=builder /app/apps/api/dist ./apps/api/dist

FROM runtime-base AS api
RUN mkdir -p /app/storage
EXPOSE 4000
CMD ["node", "apps/api/dist/server.js"]

FROM runtime-base AS worker
RUN apk add --no-cache ffmpeg
CMD ["node", "apps/api/dist/worker.js"]
