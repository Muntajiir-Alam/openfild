import dotenv from 'dotenv';
import fs from 'fs';
import path from 'path';
import { z } from 'zod';

const envCandidates = [
  path.resolve(process.cwd(), '.env'),
  path.resolve(process.cwd(), '..', '..', '.env'),
];

for (const candidate of envCandidates) {
  if (fs.existsSync(candidate)) {
    dotenv.config({ path: candidate });
    break;
  }
}

function resolveDefaultStorageDir(): string {
  const cwd = process.cwd();
  if (cwd.endsWith(path.join('apps', 'api'))) {
    return path.resolve(cwd, '..', '..', 'storage');
  }
  return path.resolve(cwd, 'storage');
}

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().positive().default(4000),
  CORS_ORIGIN: z.string().default('http://localhost:5173,http://localhost:3000'),
  MONGO_URI: z.string().min(1).default('mongodb://localhost:27017/ai_video_studio'),
  REDIS_URL: z.string().min(1).default('redis://localhost:6379'),
  STORAGE_PROVIDER: z.enum(['local', 'r2']).default('local'),
  STORAGE_DIR: z.string().default(resolveDefaultStorageDir()),
  STORAGE_PUBLIC_BASE_URL: z.string().default(''),
  API_INTERNAL_URL: z.string().default('http://127.0.0.1:4000'),
  PUBLIC_BASE_URL: z.string().default(''),
  FRONTEND_URL: z.string().default('http://localhost:3000'),
  API_AUTH_KEY: z.string().optional().default(''),
  JWT_SECRET: z.string().optional().default(''),
  JWT_EXPIRES_IN_DAYS: z.coerce.number().int().positive().default(7),
  TOKEN_ENCRYPTION_KEY: z.string().optional().default(''),
  YOUTUBE_CLIENT_ID: z.string().optional().default(''),
  YOUTUBE_CLIENT_SECRET: z.string().optional().default(''),
  YOUTUBE_REDIRECT_URI: z
    .string()
    .default('http://localhost:4000/api/publish/auth/youtube/callback'),
  META_APP_ID: z.string().optional().default(''),
  META_APP_SECRET: z.string().optional().default(''),
  META_REDIRECT_URI: z
    .string()
    .default('http://localhost:4000/api/publish/auth/meta/callback'),
  TTS_PROVIDER: z
    .enum(['auto', 'edge-tts', 'gemini', 'openai', 'elevenlabs'])
    .default('auto'),
  VISUAL_PROVIDER: z
    .enum(['auto', 'opuscar', 'pollinations', 'fal', 'openai', 'gemini'])
    .default('auto'),
  OPENROUTER_API_KEY: z.string().optional().default(''),
  OPENROUTER_MODEL: z.string().default('openrouter/free'),
  GEMINI_API_KEY: z.string().optional().default(''),
  GEMINI_MODEL: z.string().default('gemini-2.5-flash'),
  GEMINI_TTS_MODEL: z.string().default('gemini-2.5-flash-preview-tts'),
  OPENAI_API_KEY: z.string().optional().default(''),
  OPENAI_MODEL: z.string().default('gpt-4o-mini'),
  ELEVENLABS_API_KEY: z.string().optional().default(''),
  FAL_KEY: z.string().optional().default(''),
  FAL_IMAGE_MODEL: z.string().default('fal-ai/flux/schnell'),
  POLLINATIONS_API_KEY: z.string().optional().default(''),
  PEXELS_API_KEY: z.string().optional().default(''),
  PIXABAY_API_KEY: z.string().optional().default(''),
  R2_ACCOUNT_ID: z.string().optional().default(''),
  R2_ACCESS_KEY_ID: z.string().optional().default(''),
  R2_SECRET_ACCESS_KEY: z.string().optional().default(''),
  R2_BUCKET_NAME: z.string().default('ai-video-studio-assets'),
  R2_ENDPOINT: z.string().optional().default(''),
  R2_PUBLIC_URL: z.string().optional().default(''),
  WORKER_CONCURRENCY_SCRIPT: z.coerce.number().int().positive().default(2),
  WORKER_CONCURRENCY_AUDIO: z.coerce.number().int().positive().default(3),
  WORKER_CONCURRENCY_VISUAL: z.coerce.number().int().positive().default(2),
  WORKER_CONCURRENCY_RENDER: z.coerce.number().int().positive().default(1),
  WORKER_CONCURRENCY_PUBLISH: z.coerce.number().int().positive().default(2),
  SIMULATION_STEP_DELAY_MS: z.coerce.number().int().nonnegative().default(400),
});

const parsed = envSchema.safeParse(process.env);

if (!parsed.success) {
  console.error('Invalid environment configuration:', parsed.error.flatten().fieldErrors);
  process.exit(1);
}

export const env = parsed.data;

export function getCorsOrigins(): string[] {
  const configured = env.CORS_ORIGIN.split(',')
    .map((origin) => origin.trim().replace(/\/+$/, ''))
    .filter(Boolean);
  const frontendOrigin = env.FRONTEND_URL.trim().replace(/\/+$/, '');
  if (frontendOrigin && !configured.includes(frontendOrigin)) {
    configured.unshift(frontendOrigin);
  }
  return configured;
}
