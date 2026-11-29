import http from 'http';
import { createApp } from './app';
import { connectDatabase, disconnectDatabase } from './config/database';
import { env } from './config/env';
import { closeSharedRedisClient } from './config/redis';
import { closeAllQueues } from './features/pipeline/queues';
import { initSocketServer } from './shared/realtime/socket';

async function bootstrapServer(): Promise<void> {
  await connectDatabase();

  const app = createApp();
  const httpServer = http.createServer(app);
  const io = initSocketServer(httpServer);

  httpServer.listen(env.PORT, () => {
    console.log(`[API Server] Listening on port ${env.PORT} (${env.NODE_ENV})`);
  });

  const shutdown = async (signal: string) => {
    console.log(`[API Server] Received ${signal}, shutting down gracefully...`);
    io.close();
    httpServer.close(async () => {
      await Promise.all([
        closeAllQueues(),
        closeSharedRedisClient(),
        disconnectDatabase(),
      ]);
      process.exit(0);
    });
  };

  process.on('SIGINT', () => void shutdown('SIGINT'));
  process.on('SIGTERM', () => void shutdown('SIGTERM'));
}

void bootstrapServer().catch((err) => {
  console.error('[API Server] Failed to start:', err);
  process.exit(1);
});
