import {
  CameraMotion,
  ScriptCharacter,
  SuggestedMetadata,
} from './schemas/scriptAnalysis.schema';
import type { TimelineState } from './timeline';
import type { AttachedIngredient } from './vault';

export const ASPECT_RATIOS = ['9:16', '16:9'] as const;
export type AspectRatio = (typeof ASPECT_RATIOS)[number];

export const PROJECT_STATUSES = [
  'DRAFT',
  'ANALYZING',
  'GENERATING',
  'REVIEW',
  'RENDERING',
  'DONE',
] as const;
export type ProjectStatus = (typeof PROJECT_STATUSES)[number];

export const SCENE_STATUSES = [
  'PENDING',
  'AUDIO_READY',
  'MEDIA_READY',
  'FAILED',
] as const;
export type SceneStatus = (typeof SCENE_STATUSES)[number];

export const MEDIA_TYPES = ['image', 'video'] as const;
export type MediaType = (typeof MEDIA_TYPES)[number];

export const JOB_TYPES = [
  'SCRIPT_PARSE',
  'TTS',
  'SCENE_GEN',
  'RENDER',
  'THUMBNAIL',
  'PUBLISH',
] as const;
export type JobType = (typeof JOB_TYPES)[number];

export const JOB_STATUSES = [
  'QUEUED',
  'ACTIVE',
  'COMPLETED',
  'FAILED',
] as const;
export type JobStatus = (typeof JOB_STATUSES)[number];

export const PUBLISH_PLATFORMS = [
  'YOUTUBE',
  'INSTAGRAM',
  'FACEBOOK',
] as const;
export type PublishPlatform = (typeof PUBLISH_PLATFORMS)[number];

export const PUBLISH_STATUSES = [
  'PENDING',
  'SCHEDULED',
  'UPLOADING',
  'PUBLISHED',
  'FAILED',
] as const;
export type PublishStatus = (typeof PUBLISH_STATUSES)[number];

export const YOUTUBE_PRIVACY_STATUSES = ['public', 'unlisted', 'private'] as const;
export type YoutubePrivacyStatus = (typeof YOUTUBE_PRIVACY_STATUSES)[number];

export const AUTO_PILOT_STATES = [
  'IDLE',
  'RUNNING',
  'PAUSED',
  'COMPLETED',
  'FAILED',
] as const;
export type AutoPilotState = (typeof AUTO_PILOT_STATES)[number];

export const AUTO_PILOT_MACRO_IDS = [
  'VIRAL_SHORTS',
  'CINEMATIC',
  'AUTO_SFX',
  'HOOK_BOOSTER',
] as const;
export type AutoPilotMacroId = (typeof AUTO_PILOT_MACRO_IDS)[number];

export interface AutoPilotConfig {
  enabled: boolean;
  stopBeforePublish: boolean;
  macroId: AutoPilotMacroId | null;
  targetPlatforms: PublishPlatform[];
  scheduledAt: string | null;
  state: AutoPilotState;
  currentStage?: string | null;
  failedStage?: string | null;
  failedSceneId?: string | null;
  errorMessage?: string | null;
}

export const QUEUE_NAMES = {
  SCRIPT: 'script-queue',
  AUDIO: 'audio-queue',
  VISUAL: 'visual-queue',
  RENDER: 'render-queue',
  THUMBNAIL: 'thumbnail-queue',
  PUBLISH: 'publish-queue',
  ORCHESTRATOR: 'orchestrator-queue',
  BATCH_COORDINATOR: 'batch-coordinator-queue',
  ANALYTICS: 'analytics-queue',
} as const;
export type QueueName = (typeof QUEUE_NAMES)[keyof typeof QUEUE_NAMES];

export interface WordTimestamp {
  word: string;
  startMs: number;
  endMs: number;
}

export interface VoicePreset {
  id: string;
  name: string;
  language: string;
  gender: 'Male' | 'Female';
  /** Which TTS engine provides this voice */
  provider: 'edge-tts' | 'elevenlabs' | 'gemini' | 'openai';
  styleNote: string;
  /** Short sample sentence in the voice's language (shown in preview) */
  sampleText?: string;
  /** Searchable tags e.g. ['hindi', 'male', 'warm'] */
  tags?: string[];
}

export interface BgmTrackPreset {
  id: string;
  name: string;
  mood: string;
  url: string;
}

export interface ProjectAudioConfig {
  autoTrimSilence: boolean;
  studioVoiceEq: boolean;
}

export interface UpdateAudioSettingsInput {
  bgmUrl?: string | null;
  bgmVolume?: number;
  audioConfig?: Partial<ProjectAudioConfig>;
}

export interface ProjectDTO {
  id: string;
  title: string;
  rawScript: string;
  stylePreset: string;
  aspectRatio: AspectRatio;
  voiceId: string;
  voiceSpeed: string;
  bgmUrl: string | null;
  bgmVolume: number;
  audioConfig?: ProjectAudioConfig;
  status: ProjectStatus;
  finalVideoUrl: string | null;
  thumbnailUrl?: string | null;
  thumbnailHeadline?: string | null;
  thumbnailBadgeText?: string | null;
  characters: ScriptCharacter[];
  suggestedMetadata: SuggestedMetadata | null;
  timeline?: TimelineState | null;
  autoPilot?: AutoPilotConfig;
  brandKitId?: string | null;
  characterIds?: string[];
  batchId?: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface SceneTake {
  id: string;
  url: string;
  mediaType: MediaType;
  prompt: string;
  seed: number;
  createdAt: string;
}

export interface SceneDTO {
  id: string;
  projectId: string;
  orderIndex: number;
  narrationText: string;
  visualPrompt: string;
  cameraMotion: CameraMotion;
  mood: string | null;
  estimatedDurationSec: number | null;
  characterSheetIds: string[];
  voiceIdOverride?: string | null;
  audioUrl: string | null;
  wordTimestamps: WordTimestamp[] | Record<string, unknown> | null;
  durationMs: number | null;
  mediaUrl: string | null;
  mediaProvider: string | null;
  mediaType: MediaType;
  seed: number | null;
  takes?: SceneTake[];
  attachedIngredients?: AttachedIngredient[];
  status: SceneStatus;
  createdAt: string;
  updatedAt: string;
}

export interface JobDTO {
  id: string;
  projectId: string;
  sceneId: string | null;
  jobType: JobType;
  queueJobId: string | null;
  status: JobStatus;
  progress: number;
  attempts: number;
  errorLog: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface PublishLogMetrics {
  views: number;
  likes: number;
  comments: number;
  lastSyncedAt: string | null;
}

export interface PublishLogDTO {
  id: string;
  projectId: string;
  platform: PublishPlatform;
  captionTitle: string;
  description: string;
  hashtags: string[];
  privacyStatus: YoutubePrivacyStatus;
  scheduledAt: string | null;
  platformVideoId: string | null;
  videoUrl: string | null;
  status: PublishStatus;
  errorMessage: string | null;
  metrics?: PublishLogMetrics;
  createdAt: string;
  updatedAt: string;
}

export interface SocialAccountDTO {
  id: string;
  platform: PublishPlatform;
  accountName: string;
  platformAccountId: string;
  isConnected: boolean;
  tokenExpiresAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface PublishProjectInput {
  platforms: PublishPlatform[];
  captionTitle: string;
  description: string;
  hashtags: string[];
  privacyStatus?: YoutubePrivacyStatus;
  scheduledAt?: string | null;
}

export interface CreateProjectInput {
  title: string;
  rawScript: string;
  stylePreset: string;
  aspectRatio: AspectRatio;
  voiceId: string;
  voiceSpeed?: string;
  bgmUrl?: string | null;
  bgmVolume?: number;
  brandKitId?: string | null;
  characterIds?: string[];
}

export interface UpdateProjectInput {
  title?: string;
  rawScript?: string;
  stylePreset?: string;
  aspectRatio?: AspectRatio;
  voiceId?: string;
  voiceSpeed?: string;
  bgmUrl?: string | null;
  bgmVolume?: number;
  status?: ProjectStatus;
  brandKitId?: string | null;
  characterIds?: string[];
}

export interface UpdateSceneInput {
  narrationText?: string;
  visualPrompt?: string;
  cameraMotion?: CameraMotion;
  mood?: string;
  estimatedDurationSec?: number;
  characterSheetIds?: string[];
  voiceIdOverride?: string | null;
  attachedIngredients?: AttachedIngredient[];
  mediaUrl?: string | null;
  mediaType?: MediaType;
  regenerate?: boolean;
  regenerateType?: 'VISUAL' | 'AUDIO' | 'BOTH';
}

export interface CreateSceneInput {
  narrationText: string;
  visualPrompt: string;
  cameraMotion?: CameraMotion;
  mood?: string | null;
  estimatedDurationSec?: number | null;
  voiceIdOverride?: string | null;
  insertAtIndex?: number;
}

export interface CreatePublishLogInput {
  projectId: string;
  platform: PublishPlatform;
  captionTitle: string;
  description: string;
  hashtags?: string[];
  scheduledAt?: string | null;
}

export interface StartAutoPilotInput {
  macroId?: AutoPilotMacroId | null;
  stopBeforePublish?: boolean;
  targetPlatforms?: PublishPlatform[];
  scheduledAt?: string | null;
}

export interface ProjectDetailDTO {
  project: ProjectDTO;
  scenes: SceneDTO[];
  jobs: JobDTO[];
  publishLogs: PublishLogDTO[];
}

export interface ApiSuccessResponse<T> {
  success: true;
  data: T;
}

export interface ApiErrorResponse {
  success: false;
  error: {
    code: string;
    message: string;
    details?: unknown;
  };
}
