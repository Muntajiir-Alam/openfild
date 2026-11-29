import { Worker } from 'bullmq';
import { QUEUE_NAMES } from '@studio/shared-types';
import { createRedisClient, getSharedRedisClient } from '../../config/redis';
import { AnalyticsSyncJobData, getAnalyticsQueue } from '../pipeline/queues';
import { ProjectModel } from '../projects/project.model';
import { PublishLogModel } from '../publish/publish-log.model';
import {
  fetchFacebookVideoMetrics,
  fetchInstagramReelMetrics,
} from '../publish/services/meta.service';
import { fetchYouTubeVideoStatsBatch } from '../publish/services/youtube.service';
import { SceneModel } from '../scenes/scene.model';
import { AnalyticsSnapshotModel } from './analyticsSnapshot.model';

export const ANALYTICS_LAST_SYNC_REDIS_KEY = 'analytics:last_synced_at';
export const ANALYTICS_CRON_PATTERN = '0 */6 * * *';

function formatUtcDateKey(date: Date): string {
  return date.toISOString().slice(0, 10);
}

export async function runAnalyticsSync(): Promise<{
  syncedLogsCount: number;
  totalViews: number;
  lastSyncedAt: string;
}> {
  const now = new Date();
  const todayKey = formatUtcDateKey(now);
  const dayStart = new Date(`${todayKey}T00:00:00.000Z`);
  const dayEnd = new Date(`${todayKey}T23:59:59.999Z`);

  const publishedLogs = await PublishLogModel.find({
    status: 'PUBLISHED',
    platformVideoId: { $ne: null },
  });

  let syncedLogsCount = 0;

  // 1. Batch YouTube video stats (1 quota unit per 50 videos)
  const ytLogs = publishedLogs.filter(
    (log) => log.platform === 'YOUTUBE' && Boolean(log.platformVideoId),
  );
  if (ytLogs.length > 0) {
    try {
      const ytStats = await fetchYouTubeVideoStatsBatch(
        ytLogs.map((l) => l.platformVideoId!),
      );
      for (const log of ytLogs) {
        const stats = ytStats.get(log.platformVideoId!);
        if (!stats) continue;
        log.metrics = {
          views: stats.views,
          likes: stats.likes,
          comments: stats.comments,
          lastSyncedAt: now,
        };
        await log.save();
        syncedLogsCount += 1;
      }
    } catch (err) {
      console.warn(
        '[AnalyticsSync] YouTube batch stats sync skipped:',
        err instanceof Error ? err.message : String(err),
      );
    }
  }

  // 2. Instagram & Facebook metrics sync
  const metaLogs = publishedLogs.filter(
    (log) =>
      (log.platform === 'INSTAGRAM' || log.platform === 'FACEBOOK') &&
      Boolean(log.platformVideoId),
  );

  for (const log of metaLogs) {
    try {
      const stats =
        log.platform === 'INSTAGRAM'
          ? await fetchInstagramReelMetrics(log.platformVideoId!)
          : await fetchFacebookVideoMetrics(log.platformVideoId!);
      if (!stats) continue;
      log.metrics = {
        views: stats.views,
        likes: stats.likes,
        comments: stats.comments,
        lastSyncedAt: now,
      };
      await log.save();
      syncedLogsCount += 1;
    } catch (err) {
      console.warn(
        `[AnalyticsSync] ${log.platform} stats sync skipped for '${log.platformVideoId}':`,
        err instanceof Error ? err.message : String(err),
      );
    }
  }

  // 3. Upsert today's AnalyticsSnapshot
  const [viewsAgg, videosRenderedToday, scenesGeneratedToday] = await Promise.all([
    PublishLogModel.aggregate<{ _id: string; views: number }>([
      { $match: { status: 'PUBLISHED' } },
      {
        $group: {
          _id: '$platform',
          views: { $sum: { $ifNull: ['$metrics.views', 0] } },
        },
      },
    ]),
    ProjectModel.countDocuments({
      status: 'DONE',
      updatedAt: { $gte: dayStart, $lte: dayEnd },
    }),
    SceneModel.countDocuments({
      createdAt: { $gte: dayStart, $lte: dayEnd },
    }),
  ]);

  const viewsByPlatform = { youtube: 0, instagram: 0, facebook: 0 };
  for (const row of viewsAgg) {
    if (row._id === 'YOUTUBE') viewsByPlatform.youtube = row.views;
    if (row._id === 'INSTAGRAM') viewsByPlatform.instagram = row.views;
    if (row._id === 'FACEBOOK') viewsByPlatform.facebook = row.views;
  }

  const totalViews =
    viewsByPlatform.youtube +
    viewsByPlatform.instagram +
    viewsByPlatform.facebook;

  await AnalyticsSnapshotModel.findOneAndUpdate(
    { date: todayKey },
    {
      $set: {
        date: todayKey,
        videosRendered: videosRenderedToday,
        scenesGenerated: scenesGeneratedToday,
        totalViews,
        viewsByPlatform,
        lastSyncedAt: now,
      },
    },
    { upsert: true, new: true },
  );

  const lastSyncedAt = now.toISOString();
  await getSharedRedisClient()
    .set(ANALYTICS_LAST_SYNC_REDIS_KEY, lastSyncedAt)
    .catch(() => undefined);

  return {
    syncedLogsCount,
    totalViews,
    lastSyncedAt,
  };
}

export async function ensureAnalyticsCronSchedule(): Promise<void> {
  await getAnalyticsQueue().add(
    'analytics-periodic-sync',
    {
      trigger: 'cron',
      requestedAt: new Date().toISOString(),
    },
    {
      repeat: { pattern: ANALYTICS_CRON_PATTERN },
      jobId: 'analytics-6h-cron',
    },
  );
}

export function createAnalyticsWorker(): Worker<AnalyticsSyncJobData> {
  return new Worker<AnalyticsSyncJobData>(
    QUEUE_NAMES.ANALYTICS,
    async () => {
      await runAnalyticsSync();
    },
    {
      connection: createRedisClient('worker:analytics'),
      concurrency: 1,
    },
  );
}
