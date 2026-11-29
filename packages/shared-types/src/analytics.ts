import { AspectRatio, ProjectStatus, PublishPlatform } from './domain';

export const ANALYTICS_RANGES = ['7d', '30d', '90d'] as const;
export type AnalyticsRange = (typeof ANALYTICS_RANGES)[number];

export interface AnalyticsKpis {
  totalVideosRendered: number;
  videosTrendPct: number;
  pipelineSuccessRate: number;
  failedJobsCount: number;
  totalViews: number;
  scheduledUploadsCount: number;
}

export interface AnalyticsActivityPoint {
  date: string;
  label: string;
  videosRendered: number;
  totalViews: number;
}

export interface AnalyticsPipelineSummary {
  totalScenes: number;
  audioReadyCount: number;
  visualsReadyCount: number;
}

export interface AnalyticsStylePerformanceItem {
  stylePreset: string;
  videoCount: number;
  totalViews: number;
  avgViews: number;
}

export interface AnalyticsRecentProjectItem {
  id: string;
  title: string;
  aspectRatio: AspectRatio;
  stylePreset: string;
  status: ProjectStatus;
  sceneCount: number;
  progressPct: number;
  totalViews: number;
  finalVideoUrl: string | null;
  thumbnailUrl: string | null;
  castCount: number;
}

export interface AnalyticsConnectedPlatformItem {
  platform: PublishPlatform;
  accountName: string | null;
  isConnected: boolean;
}

export interface AnalyticsQueueHealth {
  active: number;
  waiting: number;
  failed: number;
}

export interface AnalyticsOverviewDTO {
  range: AnalyticsRange;
  lastSyncedAt: string | null;
  kpis: AnalyticsKpis;
  activityChart: AnalyticsActivityPoint[];
  pipelineSummary: AnalyticsPipelineSummary;
  stylePerformance: AnalyticsStylePerformanceItem[];
  recentProjects: AnalyticsRecentProjectItem[];
  connectedPlatforms: AnalyticsConnectedPlatformItem[];
  queueHealth: AnalyticsQueueHealth;
}

export interface TriggerAnalyticsSyncResponse {
  queued: boolean;
  jobId: string | null;
  lastSyncedAt: string | null;
  message: string;
}
