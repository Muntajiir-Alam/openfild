import { connectDatabase, disconnectDatabase } from './config/database';
import { closeSharedRedisClient } from './config/redis';
import { ensureAnalyticsCronSchedule } from './features/analytics/analytics.worker';
import { startPipelineWorkers } from './features/pipeline';
import { closeAllQueues } from './features/pipeline/queues';
import { getRealtimeEmitter } from './shared/realtime/emitter';

async function bootstrapWorkers(): Promise<void> {
  await connectDatabase();

  // Initialize Redis emitter for cross-container Socket.io broadcasts
  getRealtimeEmitter();

  const workers = startPipelineWorkers();
  await ensureAnalyticsCronSchedule().catch((err) => {
    console.warn(
      '[Worker Process] Failed to schedule analytics repeatable job:',
      err instanceof Error ? err.message : String(err),
    );
  });
  console.log(`[Worker Process] Started ${workers.length} BullMQ pipeline workers`);

  const shutdown = async (signal: string) => {
    console.log(`[Worker Process] Received ${signal}, shutting down workers...`);
    await Promise.all(workers.map((worker) => worker.close()));
    await Promise.all([
      closeAllQueues(),
      closeSharedRedisClient(),
      disconnectDatabase(),
    ]);
    process.exit(0);
  };

  process.on('SIGINT', () => void shutdown('SIGINT'));
  process.on('SIGTERM', () => void shutdown('SIGTERM'));
}

void bootstrapWorkers().catch((err) => {
  console.error('[Worker Process] Failed to start:', err);
  process.exit(1);
});
