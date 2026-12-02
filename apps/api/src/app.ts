import cookieParser from 'cookie-parser';
import cors from 'cors';
import express, { Express } from 'express';
import fs from 'fs';
import helmet from 'helmet';
import { getCorsOrigins } from './config/env';
import { getLocalStorageRootDir } from './config/storage';
import { templateRoutes } from './features/projects/templates.routes';
import { analyticsRoutes } from './features/analytics/analytics.routes';
import { audioRoutes } from './features/audio/audio.routes';
import { authRoutes } from './features/auth/auth.routes';
import { optionalAuth } from './features/auth/auth.middleware';
import { batchRoutes } from './features/batches/batch.routes';
import { jobRoutes } from './features/jobs/job.routes';
import { projectRoutes } from './features/projects/project.routes';
import { publishRoutes } from './features/publish/publish.routes';
import { sceneRoutes } from './features/scenes/scene.routes';
import { vaultRoutes } from './features/vault/vault.routes';
import { errorHandler } from './shared/middleware/error-handler';
import { createRateLimiter, optionalApiKeyAuth } from './shared/middleware/security';

export function createApp(): Express {
  const app = express();

  app.set('trust proxy', 1);
  app.use(
    helmet({
      crossOriginResourcePolicy: { policy: 'cross-origin' },
    }),
  );
  app.use(
    cors({
      origin: getCorsOrigins(),
      credentials: true,
    }),
  );
  app.use(cookieParser());
  app.use(express.json({ limit: '2mb' }));

  const storageRoot = getLocalStorageRootDir();
  fs.mkdirSync(storageRoot, { recursive: true });
  app.use('/storage', express.static(storageRoot));

  app.get('/health', (_req, res) => {
    res.json({
      success: true,
      data: {
        status: 'ok',
        service: 'ai-video-studio-api',
        timestamp: new Date().toISOString(),
      },
    });
  });

  app.use('/api', createRateLimiter({ windowMs: 60_000, maxRequests: 180 }));
  app.use('/api', optionalApiKeyAuth);
  app.use('/api', optionalAuth);

  app.use('/api/auth', authRoutes);
  app.use('/api/analytics', analyticsRoutes);
  app.use('/api/audio', audioRoutes);
  app.use('/api/batches', batchRoutes);
  app.use('/api/projects', projectRoutes);
  app.use('/api/templates', templateRoutes);
  app.use('/api/scenes', sceneRoutes);
  app.use('/api/jobs', jobRoutes);
  app.use('/api/publish', publishRoutes);
  app.use('/api/vault', vaultRoutes);

  app.use((_req, res) => {
    res.status(404).json({
      success: false,
      error: {
        code: 'ROUTE_NOT_FOUND',
        message: 'Endpoint not found',
      },
    });
  });

  app.use(errorHandler);

  return app;
}
