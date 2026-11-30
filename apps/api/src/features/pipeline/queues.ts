import { JobsOptions, Queue } from 'bullmq';
import { AspectRatio, ProjectStatus, QUEUE_NAMES } from '@studio/shared-types';
import { createRedisClient } from '../../config/redis';

export interface ScriptParseJobData {
  jobId: string;
  projectId: string;
  previousStatus?: ProjectStatus;
}

export interface AudioTtsJobData {
  jobId: string;
  projectId: string;
  sceneId: string;
}

export interface VisualGenJobData {
  jobId: string;
  projectId: string;
  sceneId: string;
  customSeed?: number;
  promptOverride?: string;
  aspectRatioOverride?: AspectRatio;
  isTakeGeneration?: boolean;
}

export interface RenderVideoJobData {
  jobId: string;
  projectId: string;
}

export interface ThumbnailGenJobData {
  jobId: string;
  projectId: string;
  sceneId?: string;
  headlineText?: string;
  badgeText?: string;
}

export interface BatchCoordinatorJobData {
  batchId: string;
  action: 'PROCESS_NEXT' | 'PROJECT_FINISHED';
  completedProjectId?: string;
}

export interface AnalyticsSyncJobData {
  trigger: 'cron' | 'manual';
  requestedAt: string;
}

export interface PublishVideoJobData {
  publishLogId: string;
  projectId: string;
  jobId?: string;
}

export type OrchestratorEventType =
  | 'SCRIPT_COMPLETED'
  | 'ASSET_COMPLETED'
  | 'RENDER_COMPLETED'
  | 'STAGE_FAILED';

export interface OrchestratorEventJobData {
  projectId: string;
  event: OrchestratorEventType;
  stage?: string;
  sceneId?: string | null;
  errorMessage?: string;
}

const defaultJobOptions: JobsOptions = {
  attempts: 3,
  backoff: {
    type: 'exponential',
    delay: 2000,
  },
  removeOnComplete: 200,
  removeOnFail: 500,
};

let scriptQueue: Queue<ScriptParseJobData> | null = null;
let audioQueue: Queue<AudioTtsJobData> | null = null;
let visualQueue: Queue<VisualGenJobData> | null = null;
let renderQueue: Queue<RenderVideoJobData> | null = null;
let thumbnailQueue: Queue<ThumbnailGenJobData> | null = null;
let publishQueue: Queue<PublishVideoJobData> | null = null;
let orchestratorQueue: Queue<OrchestratorEventJobData> | null = null;
let batchCoordinatorQueue: Queue<BatchCoordinatorJobData> | null = null;
let analyticsQueue: Queue<AnalyticsSyncJobData> | null = null;

function createQueue<T>(name: string, optionsOverride?: JobsOptions): Queue<T> {
  return new Queue<T>(name, {
    connection: createRedisClient(`queue:${name}`),
    defaultJobOptions: {
      ...defaultJobOptions,
      ...optionsOverride,
    },
  });
}

export function getScriptQueue(): Queue<ScriptParseJobData> {
  if (!scriptQueue) {
    scriptQueue = createQueue<ScriptParseJobData>(QUEUE_NAMES.SCRIPT);
  }
  return scriptQueue;
}

export function getAudioQueue(): Queue<AudioTtsJobData> {
  if (!audioQueue) {
    audioQueue = createQueue<AudioTtsJobData>(QUEUE_NAMES.AUDIO);
  }
  return audioQueue;
}

export function getVisualQueue(): Queue<VisualGenJobData> {
  if (!visualQueue) {
    visualQueue = createQueue<VisualGenJobData>(QUEUE_NAMES.VISUAL, {
      attempts: 4,
      backoff: {
        type: 'exponential',
        delay: 4000,
      },
    });
  }
  return visualQueue;
}

export function getRenderQueue(): Queue<RenderVideoJobData> {
  if (!renderQueue) {
    renderQueue = createQueue<RenderVideoJobData>(QUEUE_NAMES.RENDER);
  }
  return renderQueue;
}

export function getThumbnailQueue(): Queue<ThumbnailGenJobData> {
  if (!thumbnailQueue) {
    thumbnailQueue = createQueue<ThumbnailGenJobData>(QUEUE_NAMES.THUMBNAIL, {
      attempts: 2,
      backoff: {
        type: 'exponential',
        delay: 2000,
      },
    });
  }
  return thumbnailQueue;
}

export function getBatchCoordinatorQueue(): Queue<BatchCoordinatorJobData> {
  if (!batchCoordinatorQueue) {
    batchCoordinatorQueue = createQueue<BatchCoordinatorJobData>(
      QUEUE_NAMES.BATCH_COORDINATOR,
      {
        attempts: 3,
        backoff: {
          type: 'exponential',
          delay: 1500,
        },
      },
    );
  }
  return batchCoordinatorQueue;
}

export function getAnalyticsQueue(): Queue<AnalyticsSyncJobData> {
  if (!analyticsQueue) {
    analyticsQueue = createQueue<AnalyticsSyncJobData>(QUEUE_NAMES.ANALYTICS, {
      attempts: 2,
      backoff: {
        type: 'exponential',
        delay: 5000,
      },
    });
  }
  return analyticsQueue;
}

export function getPublishQueue(): Queue<PublishVideoJobData> {
  if (!publishQueue) {
    publishQueue = createQueue<PublishVideoJobData>(QUEUE_NAMES.PUBLISH, {
      attempts: 3,
      backoff: {
        type: 'exponential',
        delay: 10000,
      },
    });
  }
  return publishQueue;
}

export function getOrchestratorQueue(): Queue<OrchestratorEventJobData> {
  if (!orchestratorQueue) {
    orchestratorQueue = createQueue<OrchestratorEventJobData>(QUEUE_NAMES.ORCHESTRATOR, {
      attempts: 3,
      backoff: {
        type: 'exponential',
        delay: 1000,
      },
    });
  }
  return orchestratorQueue;
}

export async function closeAllQueues(): Promise<void> {
  const queues = [
    scriptQueue,
    audioQueue,
    visualQueue,
    renderQueue,
    thumbnailQueue,
    publishQueue,
    orchestratorQueue,
    batchCoordinatorQueue,
    analyticsQueue,
  ].filter((q): q is Queue => q !== null);
  await Promise.all(queues.map((q) => q.close()));
  scriptQueue = null;
  audioQueue = null;
  visualQueue = null;
  renderQueue = null;
  thumbnailQueue = null;
  publishQueue = null;
  orchestratorQueue = null;
  batchCoordinatorQueue = null;
  analyticsQueue = null;
}
