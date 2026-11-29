# syntax=docker/dockerfile:1

FROM node:22-bookworm-slim AS base
WORKDIR /app

FROM base AS deps
COPY package.json ./
COPY packages/shared-types/package.json ./packages/shared-types/
COPY packages/video-engine/package.json ./packages/video-engine/
COPY apps/api/package.json ./apps/api/
COPY apps/web/package.json ./apps/web/
RUN npm install --workspaces --include-workspace-root

FROM deps AS builder
COPY tsconfig.base.json ./
COPY packages/shared-types ./packages/shared-types
COPY packages/video-engine ./packages/video-engine
COPY apps/api ./apps/api
RUN npm run build -w @studio/shared-types && \
    npm run build -w @studio/video-engine && \
    npm run build -w @studio/api

FROM base AS worker
ENV NODE_ENV=production
ENV STORAGE_DIR=/app/storage
RUN apt-get update && \
    apt-get install -y --no-install-recommends \
      ffmpeg \
      python3 \
      python3-pip \
      libnss3 \
      libatk1.0-0 \
      libatk-bridge2.0-0 \
      libcups2 \
      libdrm2 \
      libxkbcommon0 \
      libxcomposite1 \
      libxdamage1 \
      libxfixes3 \
      libxrandr2 \
      libgbm1 \
      libasound2 \
      libpango-1.0-0 \
      libcairo2 \
      fonts-noto \
      fonts-noto-color-emoji \
      ca-certificates && \
    pip3 install --no-cache-dir --break-system-packages edge-tts && \
    rm -rf /var/lib/apt/lists/* && \
    mkdir -p /app/storage

COPY --from=deps /app/node_modules ./node_modules
COPY --from=builder /app/package.json ./package.json
COPY --from=builder /app/packages/shared-types/package.json ./packages/shared-types/package.json
COPY --from=builder /app/packages/shared-types/dist ./packages/shared-types/dist
COPY --from=builder /app/packages/video-engine ./packages/video-engine
COPY --from=builder /app/apps/api/package.json ./apps/api/package.json
COPY --from=builder /app/apps/api/dist ./apps/api/dist

# Pre-download and cache Remotion headless Chromium inside the Docker image
RUN npx remotion browser ensure

CMD ["node", "apps/api/dist/worker.js"]
