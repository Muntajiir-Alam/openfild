# Openfild — AI Video Automation Studio (Agent Rules)

## 1. Project Identity
- **App Name:** Openfild
- **Monorepo Workspaces:** `apps/web` (React + Vite + TypeScript + Redux Toolkit + Tailwind), `apps/api` (Express + TypeScript + Mongoose + BullMQ + Socket.io), `packages/shared-types`, `packages/video-engine` (Remotion).

## 2. Non-Negotiable Architecture Rules
- **Feature-Based Folders:** Organize both `apps/web/src/features` and `apps/api/src/features` strictly by domain (`projects`, `scenes`, `jobs`, `pipeline`, `timeline`, `vault`, `batches`, `publish`, `analytics`).
- **Separate Runtime Containers:** `apps/api/src/server.ts` (Express + Socket.io) and `apps/api/src/worker.ts` (BullMQ workers + FFmpeg + Chromium/Remotion) MUST run in separate Docker containers.
- **Mongoose Modeling:** NEVER embed `scenes` inside `Project`. Keep `Project`, `Scene`, `Job`, `PublishLog`, `SocialAccount`, `Character`, `BrandKit`, and `Batch` as separate collections linked by indexed `projectId`.
- **Strict Validation:** Validate all LLM JSON outputs and API payloads with **Zod** (`packages/shared-types`).
- **Real-Time Progress:** Emit BullMQ worker progress to Socket.io room `project:<projectId>` (`job:progress`, `publish:status`).

## 3. Zero-Cost (₹0) Default Providers (Adapter Pattern)
Always implement services behind provider interfaces so paid APIs can be swapped via `.env` later:
- **LLM:** OpenRouter free-tier / Gemini (`OPENROUTER_API_KEY`)
- **TTS + Word Timestamps:** `edge-tts` CLI inside worker container (`TTS_PROVIDER=edge-tts`)
- **Visuals:** Pollinations.ai Flux API (`VISUAL_PROVIDER=pollinations`, rate-limited concurrency: 2)
- **Video & Thumbnails:** Local Remotion + FFmpeg inside worker container (render concurrency: 1)
- **Storage:** Local Docker volume `./storage:/app/storage` served at `/storage` (`STORAGE_PROVIDER=local`, ready for Cloudflare R2)

## 4. UI Design System (Emerald Bento SaaS)
- **Shell:** Dark forest-obsidian outer frame & sidebar (`#0C140F`) + floating light off-white canvas (`#F5F7F6`, `rounded-3xl`).
- **Accents:** Emerald `#22C55E` (primary accent, playhead, active badges), Soft Sage `#DCEADF` (highlight bento cards), Coral `#EF4444` (errors), Dark Pill CTAs `#0F1712`.
- **UX:** Maintain Redux Undo/Redo for timeline edits, optimistic updates, and `Cmd/Ctrl+K` Command Palette support.