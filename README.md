# AI Video Automation Studio

Production-ready, feature-based monorepo for an End-to-End AI Video Automation Studio.

## Architecture Overview

- **Monorepo (`npm` workspaces):**
  - `packages/shared-types` (`@studio/shared-types`) — Strict TypeScript domain DTOs, enums, and typed Socket.io event contracts shared between frontend and backend.
  - `apps/api` (`@studio/api`) — Express.js + Socket.io API server (`src/server.ts`) and separate BullMQ Worker process (`src/worker.ts`) communicating across containers via Redis (`@socket.io/redis-adapter` + `@socket.io/redis-emitter`).
  - `apps/web` (`@studio/web`) — React (Vite + TypeScript), Redux Toolkit + RTK Query, Tailwind CSS, and Socket.io-client.

## Domain Feature Structure

Both `apps/api/src/features` and `apps/web/src/features` are organized by domain:
- `projects` — Project lifecycle, script submission, and render triggering.
- `scenes` — Storyboard scenes stored in a dedicated Mongoose collection (never embedded in `Project`) to prevent parallel worker write races, with manual prompt editing and single-scene regeneration.
- `jobs` — Persistent job tracking (`SCRIPT_PARSE`, `TTS`, `SCENE_GEN`, `RENDER`, `PUBLISH`) and live queue progress feeds.
- `pipeline` — BullMQ queues (`script-queue`, `audio-queue`, `visual-queue`, `render-queue`) and stub workers simulating 0–100% progress.
- `publish` — Social publishing logs (`YOUTUBE`, `INSTAGRAM`, `FACEBOOK`).

## Quick Start (Docker)

1. Copy `.env.example` to `.env` and fill in provider keys as needed:
   ```bash
   cp .env.example .env
   ```
2. Build and start all services (`mongodb`, `redis`, `api`, `worker` with FFmpeg, and `web`):
   ```bash
   docker compose up --build
   ```
3. Open the studio UI at `http://localhost:3000` (API at `http://localhost:4000`).

## Local Development

```bash
npm install --workspaces --include-workspace-root
npm run build:shared

# Terminal 1: Express + Socket.io API
npm run dev:api

# Terminal 2: BullMQ Workers
npm run dev:worker

# Terminal 3: Vite React Web App
npm run dev:web
```

## Key API Endpoints

- `GET /health` — Health check
- `GET /api/projects` — List projects
- `POST /api/projects` — Create project (`DRAFT`)
- `POST /api/projects/:id/analyze` — Enqueue Stage 1 `SCRIPT_PARSE` job on `script-queue`
- `GET /api/projects/:id` — Get project with scenes, jobs, and publish logs
- `PATCH /api/projects/:id` — Update project metadata/status
- `DELETE /api/projects/:id` — Delete project and associated scenes, jobs, publish logs
- `POST /api/projects/:id/render` — Enqueue `RENDER` job on `render-queue`
- `GET /api/scenes/project/:projectId` — List scenes for a project
- `PATCH /api/scenes/:id` — Edit narration/visual prompt and optionally regenerate (`regenerate: true`)
- `GET /api/jobs/project/:projectId` — List jobs for a project
- `GET /api/publish/project/:projectId` — List publish logs for a project
- `POST /api/publish` — Create/schedule a publish log
