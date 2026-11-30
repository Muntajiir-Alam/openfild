import {
  AutoPilotState,
  JobStatus,
  JobType,
  ProjectStatus,
  PublishPlatform,
  PublishStatus,
  SceneStatus,
  SceneTake,
} from './domain';

export const SOCKET_EVENTS = {
  JOIN_PROJECT: 'project:join',
  LEAVE_PROJECT: 'project:leave',
  JOB_PROGRESS: 'job:progress',
  JOB_FAILED: 'job:failed',
  SCENE_UPDATED: 'scene:updated',
  SCENE_TAKE_READY: 'scene:take_ready',
  PROJECT_UPDATED: 'project:updated',
  PROJECT_THUMBNAIL_READY: 'project:thumbnail_ready',
  PUBLISH_STATUS: 'publish:status',
  AUTOPILOT_PROGRESS: 'autopilot:progress',
  AUTOPILOT_READY_FOR_PUBLISH: 'autopilot:ready_for_publish',
  AUTOPILOT_FAILED: 'autopilot:failed',
} as const;

export interface JobProgressPayload {
  jobId: string;
  queueJobId: string | null;
  projectId: string;
  sceneId: string | null;
  jobType: JobType;
  status: JobStatus;
  progress: number;
  message?: string;
  audioUrl?: string | null;
  mediaUrl?: string | null;
  finalVideoUrl?: string | null;
  errorLog?: string | null;
  timestamp: string;
}

export interface JobFailedPayload {
  jobId: string;
  queueJobId: string | null;
  projectId: string;
  sceneId: string | null;
  jobType: JobType;
  errorLog: string;
  timestamp: string;
}

export interface SceneUpdatedPayload {
  projectId: string;
  sceneId: string;
  status: SceneStatus;
}

export interface SceneTakeReadyPayload {
  projectId: string;
  sceneId: string;
  take: SceneTake;
  timestamp: string;
}

export interface ProjectUpdatedPayload {
  projectId: string;
  status: ProjectStatus;
  finalVideoUrl?: string | null;
  thumbnailUrl?: string | null;
}

export interface ProjectThumbnailReadyPayload {
  projectId: string;
  thumbnailUrl: string;
  thumbnailHeadline: string;
  thumbnailBadgeText?: string | null;
  timestamp: string;
}

export interface PublishStatusPayload {
  projectId: string;
  logId: string;
  platform: PublishPlatform;
  status: PublishStatus;
  platformVideoId?: string | null;
  videoUrl?: string | null;
  errorMessage?: string | null;
  timestamp: string;
}

export interface AutoPilotProgressPayload {
  projectId: string;
  state: AutoPilotState;
  stage: string;
  progress: number;
  message: string;
  timestamp: string;
}

export interface AutoPilotReadyForPublishPayload {
  projectId: string;
  finalVideoUrl: string | null;
  timestamp: string;
}

export interface AutoPilotFailedPayload {
  projectId: string;
  failedStage: string;
  failedSceneId: string | null;
  errorMessage: string;
  timestamp: string;
}

export interface SocketServerToClientEvents {
  [SOCKET_EVENTS.JOB_PROGRESS]: (payload: JobProgressPayload) => void;
  [SOCKET_EVENTS.JOB_FAILED]: (payload: JobFailedPayload) => void;
  [SOCKET_EVENTS.SCENE_UPDATED]: (payload: SceneUpdatedPayload) => void;
  [SOCKET_EVENTS.SCENE_TAKE_READY]: (payload: SceneTakeReadyPayload) => void;
  [SOCKET_EVENTS.PROJECT_UPDATED]: (payload: ProjectUpdatedPayload) => void;
  [SOCKET_EVENTS.PROJECT_THUMBNAIL_READY]: (payload: ProjectThumbnailReadyPayload) => void;
  [SOCKET_EVENTS.PUBLISH_STATUS]: (payload: PublishStatusPayload) => void;
  [SOCKET_EVENTS.AUTOPILOT_PROGRESS]: (payload: AutoPilotProgressPayload) => void;
  [SOCKET_EVENTS.AUTOPILOT_READY_FOR_PUBLISH]: (
    payload: AutoPilotReadyForPublishPayload,
  ) => void;
  [SOCKET_EVENTS.AUTOPILOT_FAILED]: (payload: AutoPilotFailedPayload) => void;
}

export interface SocketClientToServerEvents {
  [SOCKET_EVENTS.JOIN_PROJECT]: (projectId: string) => void;
  [SOCKET_EVENTS.LEAVE_PROJECT]: (projectId: string) => void;
}

export function getProjectRoom(projectId: string): string {
  return `project:${projectId}`;
}
