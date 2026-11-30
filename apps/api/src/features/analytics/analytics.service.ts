import {
  AnalyticsActivityPoint,
  AnalyticsConnectedPlatformItem,
  AnalyticsOverviewDTO,
  AnalyticsQueueHealth,
  AnalyticsRange,
  AnalyticsRecentProjectItem,
  AnalyticsStylePerformanceItem,
  PUBLISH_PLATFORMS,
  ProjectStatus,
  TriggerAnalyticsSyncResponse,
} from '@studio/shared-types';
import { Types } from 'mongoose';
import { getSharedRedisClient } from '../../config/redis';
import { AppError } from '../../shared/middleware/error-handler';
import { JobModel } from '../jobs/job.model';
import {
  getAnalyticsQueue,
  getAudioQueue,
  getPublishQueue,
  getRenderQueue,
  getScriptQueue,
  getThumbnailQueue,
  getVisualQueue,
} from '../pipeline/queues';
import { ProjectModel } from '../projects/project.model';
import { PublishLogModel } from '../publish/publish-log.model';
import { SocialAccountModel } from '../publish/socialAccount.model';
import { SceneModel } from '../scenes/scene.model';
import { ANALYTICS_LAST_SYNC_REDIS_KEY } from './analytics.worker';
import { AnalyticsSnapshotModel } from './analyticsSnapshot.model';

const MANUAL_SYNC_COOLDOWN_KEY = 'analytics:manual_sync_cooldown';
const MANUAL_SYNC_COOLDOWN_SEC = 600; // 10 minutes

const PROGRESS_BY_STATUS: Record<ProjectStatus, number> = {
  DRAFT: 15,
  ANALYZING: 30,
  GENERATING: 55,
  REVIEW: 75,
  RENDERING: 90,
  DONE: 100,
};

export function parseRangeDays(range: AnalyticsRange): number {
  if (range === '90d') return 90;
  if (range === '30d') return 30;
  return 7;
}

export function buildActivityBuckets(params: {
  range: AnalyticsRange;
  now?: Date;
  snapshotByDate: Map<string, { videosRendered: number; totalViews: number }>;
  renderedProjectsByDate: Map<string, number>;
}): AnalyticsActivityPoint[] {
  const { range, snapshotByDate, renderedProjectsByDate } = params;
  const now = params.now ?? new Date();
  const totalDays = parseRangeDays(range);
  const groupDays = range === '90d' ? 10 : range === '30d' ? 3 : 1;
  const bucketCount = Math.ceil(totalDays / groupDays);

  const buckets: AnalyticsActivityPoint[] = [];

  for (let b = bucketCount - 1; b >= 0; b -= 1) {
    const endOffset = b * groupDays;
    const startOffset = endOffset + groupDays - 1;

    const bucketEndDate = new Date(now);
    bucketEndDate.setUTCHours(0, 0, 0, 0);
    bucketEndDate.setUTCDate(bucketEndDate.getUTCDate() - endOffset);

    const bucketStartDate = new Date(now);
    bucketStartDate.setUTCHours(0, 0, 0, 0);
    bucketStartDate.setUTCDate(bucketStartDate.getUTCDate() - startOffset);

    let videosRendered = 0;
    let totalViews = 0;

    for (let d = 0; d < groupDays; d += 1) {
      const cursor = new Date(bucketStartDate);
      cursor.setUTCDate(bucketStartDate.getUTCDate() + d);
      const key = cursor.toISOString().slice(0, 10);

      const snap = snapshotByDate.get(key);
      const liveRendered = renderedProjectsByDate.get(key) ?? 0;
      videosRendered += Math.max(snap?.videosRendered ?? 0, liveRendered);
      if (snap && snap.totalViews > totalViews) {
        totalViews = snap.totalViews;
      }
    }

    const label = bucketEndDate.toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      timeZone: 'UTC',
    });

    buckets.push({
      date: bucketEndDate.toISOString().slice(0, 10),
      label,
      videosRendered,
      totalViews,
    });
  }

  return buckets;
}

async function readQueueHealth(): Promise<AnalyticsQueueHealth> {
  try {
    const queues = [
      getScriptQueue(),
      getAudioQueue(),
      getVisualQueue(),
      getRenderQueue(),
      getThumbnailQueue(),
      getPublishQueue(),
    ];
    const countsList = await Promise.all(
      queues.map((q) => q.getJobCounts('active', 'waiting', 'delayed', 'failed')),
    );
    return countsList.reduce<AnalyticsQueueHealth>(
      (acc, c) => ({
        active: acc.active + (c.active ?? 0),
        waiting: acc.waiting + (c.waiting ?? 0) + (c.delayed ?? 0),
        failed: acc.failed + (c.failed ?? 0),
      }),
      { active: 0, waiting: 0, failed: 0 },
    );
  } catch {
    return { active: 0, waiting: 0, failed: 0 };
  }
}

export async function getAnalyticsOverview(
  range: AnalyticsRange = '7d',
  userId?: string,
): Promise<AnalyticsOverviewDTO> {
  const userObjectId = userId ? new Types.ObjectId(userId) : null;
  const projectFilter = userObjectId ? { userId: userObjectId } : {};
  const userProjectIds = userObjectId
    ? await ProjectModel.find(projectFilter).distinct('_id')
    : null;
  const projectRefFilter = userProjectIds
    ? { projectId: { $in: userProjectIds } }
    : {};

  const now = new Date();
  const rangeDays = parseRangeDays(range);
  const currentStart = new Date(now);
  currentStart.setUTCHours(0, 0, 0, 0);
  currentStart.setUTCDate(currentStart.getUTCDate() - (rangeDays - 1));

  const prevStart = new Date(currentStart);
  prevStart.setUTCDate(prevStart.getUTCDate() - rangeDays);

  const rangeStartKey = currentStart.toISOString().slice(0, 10);

  const [
    totalVideosRendered,
    currentPeriodRendered,
    prevPeriodRendered,
    totalJobsCount,
    failedJobsCount,
    scheduledUploadsCount,
    viewsAgg,
    viewsByProjectAgg,
    snapshots,
    renderedInRange,
    sceneStatsAgg,
    recentProjectDocs,
    socialAccounts,
    queueHealth,
    redisLastSynced,
    latestSnapshot,
  ] = await Promise.all([
    ProjectModel.countDocuments({ ...projectFilter, status: 'DONE' }),
    ProjectModel.countDocuments({
      ...projectFilter,
      status: 'DONE',
      updatedAt: { $gte: currentStart },
    }),
    ProjectModel.countDocuments({
      ...projectFilter,
      status: 'DONE',
      updatedAt: { $gte: prevStart, $lt: currentStart },
    }),
    JobModel.countDocuments(projectRefFilter),
    JobModel.countDocuments({ ...projectRefFilter, status: 'FAILED' }),
    PublishLogModel.countDocuments({ ...projectRefFilter, status: 'SCHEDULED' }),
    PublishLogModel.aggregate<{ totalViews: number }>([
      { $match: { ...projectRefFilter, status: 'PUBLISHED' } },
      {
        $group: {
          _id: null,
          totalViews: { $sum: { $ifNull: ['$metrics.views', 0] } },
        },
      },
    ]),
    PublishLogModel.aggregate<{ _id: string; totalViews: number }>([
      { $match: { ...projectRefFilter, status: 'PUBLISHED' } },
      {
        $group: {
          _id: { $toString: '$projectId' },
          totalViews: { $sum: { $ifNull: ['$metrics.views', 0] } },
        },
      },
    ]),
    userObjectId
      ? Promise.resolve([])
      : AnalyticsSnapshotModel.find({ date: { $gte: rangeStartKey } }).sort({ date: 1 }),
    ProjectModel.find({
      ...projectFilter,
      status: 'DONE',
      updatedAt: { $gte: currentStart },
    }).select('updatedAt'),
    SceneModel.aggregate<{
      _id: null;
      totalScenes: number;
      audioReadyCount: number;
      visualsReadyCount: number;
    }>([
      ...(userProjectIds ? [{ $match: { projectId: { $in: userProjectIds } } }] : []),
      {
        $group: {
          _id: null,
          totalScenes: { $sum: 1 },
          audioReadyCount: {
            $sum: { $cond: [{ $ne: ['$audioUrl', null] }, 1, 0] },
          },
          visualsReadyCount: {
            $sum: { $cond: [{ $ne: ['$mediaUrl', null] }, 1, 0] },
          },
        },
      },
    ]),
    ProjectModel.find(projectFilter).sort({ createdAt: -1 }).limit(6),
    SocialAccountModel.find({
      ...(userObjectId ? { userId: userObjectId } : {}),
      isConnected: true,
    }),
    readQueueHealth(),
    getSharedRedisClient()
      .get(ANALYTICS_LAST_SYNC_REDIS_KEY)
      .catch(() => null),
    AnalyticsSnapshotModel.findOne().sort({ lastSyncedAt: -1 }),
  ]);

  const videosTrendPct =
    prevPeriodRendered === 0
      ? currentPeriodRendered > 0
        ? 100
        : 0
      : Math.round(
          ((currentPeriodRendered - prevPeriodRendered) / prevPeriodRendered) * 100,
        );

  const pipelineSuccessRate =
    totalJobsCount === 0
      ? 100
      : Number(
          (((totalJobsCount - failedJobsCount) / totalJobsCount) * 100).toFixed(1),
        );

  const totalViews = viewsAgg[0]?.totalViews ?? 0;

  const projectViewsMap = new Map<string, number>(
    viewsByProjectAgg.map((row) => [row._id, row.totalViews]),
  );

  // Activity Chart
  const snapshotByDate = new Map(
    snapshots.map((s) => [
      s.date,
      { videosRendered: s.videosRendered, totalViews: s.totalViews },
    ]),
  );
  const renderedProjectsByDate = new Map<string, number>();
  for (const proj of renderedInRange) {
    const key = proj.updatedAt.toISOString().slice(0, 10);
    renderedProjectsByDate.set(key, (renderedProjectsByDate.get(key) ?? 0) + 1);
  }
  const activityChart = buildActivityBuckets({
    range,
    now,
    snapshotByDate,
    renderedProjectsByDate,
  });

  // Pipeline Summary
  const sceneRow = sceneStatsAgg[0];
  const pipelineSummary = {
    totalScenes: sceneRow?.totalScenes ?? 0,
    audioReadyCount: sceneRow?.audioReadyCount ?? 0,
    visualsReadyCount: sceneRow?.visualsReadyCount ?? 0,
  };

  // Style Performance aggregation (grouping projects by stylePreset + joining PublishLog views)
  const allProjectsForStyle = await ProjectModel.find(projectFilter).select('_id stylePreset');
  const styleBucket = new Map<string, { videoCount: number; totalViews: number }>();
  for (const proj of allProjectsForStyle) {
    const entry = styleBucket.get(proj.stylePreset) ?? {
      videoCount: 0,
      totalViews: 0,
    };
    entry.videoCount += 1;
    entry.totalViews += projectViewsMap.get(proj._id.toString()) ?? 0;
    styleBucket.set(proj.stylePreset, entry);
  }
  const stylePerformance: AnalyticsStylePerformanceItem[] = Array.from(
    styleBucket.entries(),
  )
    .map(([stylePreset, data]) => ({
      stylePreset,
      videoCount: data.videoCount,
      totalViews: data.totalViews,
      avgViews:
        data.videoCount > 0 ? Math.round(data.totalViews / data.videoCount) : 0,
    }))
    .sort((a, b) => b.totalViews - a.totalViews || b.videoCount - a.videoCount);

  // Recent 6 Projects with scene count & combined views
  const recentIds = recentProjectDocs.map((p) => p._id);
  const recentSceneCountsAgg = recentIds.length
    ? await SceneModel.aggregate<{ _id: string; count: number }>([
        { $match: { projectId: { $in: recentIds } } },
        { $group: { _id: { $toString: '$projectId' }, count: { $sum: 1 } } },
      ])
    : [];
  const recentSceneCountMap = new Map(
    recentSceneCountsAgg.map((r) => [r._id, r.count]),
  );

  const recentProjects: AnalyticsRecentProjectItem[] = recentProjectDocs.map((p) => {
    const id = p._id.toString();
    return {
      id,
      title: p.title,
      aspectRatio: p.aspectRatio,
      stylePreset: p.stylePreset,
      status: p.status,
      sceneCount: recentSceneCountMap.get(id) ?? 0,
      progressPct: PROGRESS_BY_STATUS[p.status] ?? 20,
      totalViews: projectViewsMap.get(id) ?? 0,
      finalVideoUrl: p.finalVideoUrl ?? null,
      thumbnailUrl: p.thumbnailUrl ?? null,
      castCount: Array.isArray(p.characters) ? p.characters.length : 0,
    };
  });

  // Connected platforms status
  const connectedAccountByPlatform = new Map(
    socialAccounts.map((acc) => [acc.platform, acc]),
  );
  const connectedPlatforms: AnalyticsConnectedPlatformItem[] =
    PUBLISH_PLATFORMS.map((platform) => {
      const acc = connectedAccountByPlatform.get(platform);
      return {
        platform,
        accountName: acc?.accountName ?? null,
        isConnected: Boolean(acc?.isConnected),
      };
    });

  const lastSyncedAt =
    redisLastSynced ??
    (latestSnapshot?.lastSyncedAt
      ? latestSnapshot.lastSyncedAt.toISOString()
      : null);

  return {
    range,
    lastSyncedAt,
    kpis: {
      totalVideosRendered,
      videosTrendPct,
      pipelineSuccessRate,
      failedJobsCount,
      totalViews,
      scheduledUploadsCount,
    },
    activityChart,
    pipelineSummary,
    stylePerformance,
    recentProjects,
    connectedPlatforms,
    queueHealth,
  };
}

export async function triggerManualAnalyticsSync(): Promise<TriggerAnalyticsSyncResponse> {
  const redis = getSharedRedisClient();
  const acquired = await redis.set(
    MANUAL_SYNC_COOLDOWN_KEY,
    '1',
    'EX',
    MANUAL_SYNC_COOLDOWN_SEC,
    'NX',
  );

  if (acquired !== 'OK') {
    const ttl = await redis.ttl(MANUAL_SYNC_COOLDOWN_KEY).catch(() => 600);
    const waitMins = Math.max(1, Math.ceil(ttl / 60));
    throw new AppError(
      `Manual analytics sync is rate-limited to once every 10 minutes. Try again in ~${waitMins}m.`,
      429,
      'RATE_LIMITED',
    );
  }

  const job = await getAnalyticsQueue().add('analytics-manual-sync', {
    trigger: 'manual',
    requestedAt: new Date().toISOString(),
  });

  const lastSyncedAt = await redis
    .get(ANALYTICS_LAST_SYNC_REDIS_KEY)
    .catch(() => null);

  return {
    queued: true,
    jobId: job.id ?? null,
    lastSyncedAt,
    message: 'Queued immediate platform stats sync',
  };
}
