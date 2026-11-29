import {
  AspectRatio,
  AutoPilotMacroId,
  ProjectStatus,
  PublishPlatform,
} from './domain';

export const BATCH_STATUSES = [
  'QUEUED',
  'PROCESSING',
  'COMPLETED',
  'PAUSED',
] as const;
export type BatchStatus = (typeof BATCH_STATUSES)[number];

export interface BatchScheduleConfig {
  startDate: string;
  intervalHours: number;
  targetPlatforms: PublishPlatform[];
  stopBeforePublish: boolean;
}

export interface GenerateThumbnailInput {
  sceneId?: string;
  headlineText?: string;
  badgeText?: string;
}

export interface BatchItemInput {
  title: string;
  rawScript: string;
}

export interface CreateBatchInput {
  name: string;
  items: BatchItemInput[];
  brandKitId?: string | null;
  stylePreset: string;
  aspectRatio: AspectRatio;
  voiceId?: string;
  macroId: AutoPilotMacroId | null;
  scheduleConfig: BatchScheduleConfig;
}

export interface BatchProjectSummaryDTO {
  id: string;
  title: string;
  status: ProjectStatus;
  finalVideoUrl: string | null;
  thumbnailUrl: string | null;
  scheduledAt: string | null;
  autoPilotState: string;
  currentStage: string | null;
  errorMessage: string | null;
  progress: number;
}

export interface BatchDTO {
  id: string;
  name: string;
  projectIds: string[];
  brandKitId: string | null;
  stylePreset: string;
  aspectRatio: AspectRatio;
  voiceId: string;
  macroId: AutoPilotMacroId | null;
  scheduleConfig: BatchScheduleConfig;
  status: BatchStatus;
  currentProjectId: string | null;
  projects?: BatchProjectSummaryDTO[];
  createdAt: string;
  updatedAt: string;
}
