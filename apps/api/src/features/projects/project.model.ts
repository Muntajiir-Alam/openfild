import mongoose, { Document, Model, Schema, Types } from 'mongoose';
import {
  ASPECT_RATIOS,
  AUTO_PILOT_MACRO_IDS,
  AUTO_PILOT_STATES,
  AspectRatio,
  AutoPilotConfig,
  AutoPilotMacroId,
  AutoPilotState,
  PROJECT_STATUSES,
  PUBLISH_PLATFORMS,
  ProjectAudioConfig,
  ProjectDTO,
  ProjectStatus,
  PublishPlatform,
  ScriptCharacter,
  SuggestedMetadata,
  TimelineState,
} from '@studio/shared-types';

export interface IProjectAutoPilot {
  enabled: boolean;
  stopBeforePublish: boolean;
  macroId: AutoPilotMacroId | null;
  targetPlatforms: PublishPlatform[];
  scheduledAt: Date | null;
  state: AutoPilotState;
  currentStage: string | null;
  failedStage: string | null;
  failedSceneId: string | null;
  errorMessage: string | null;
}

export interface IProject extends Document {
  userId?: Types.ObjectId | null;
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
  thumbnailUrl: string | null;
  thumbnailHeadline: string | null;
  thumbnailBadgeText: string | null;
  characters: ScriptCharacter[];
  suggestedMetadata: SuggestedMetadata | null;
  timeline?: TimelineState | null;
  autoPilot?: IProjectAutoPilot;
  brandKitId?: Types.ObjectId | null;
  characterIds: Types.ObjectId[];
  batchId?: Types.ObjectId | null;
  createdAt: Date;
  updatedAt: Date;
}

const characterSubSchema = new Schema<ScriptCharacter>(
  {
    id: { type: String, required: true },
    name: { type: String, required: true },
    visualDescription: { type: String, required: true },
  },
  { _id: false },
);

const suggestedMetadataSubSchema = new Schema<SuggestedMetadata>(
  {
    title: { type: String, required: true },
    description: { type: String, required: true },
    hashtags: { type: [String], default: [] },
  },
  { _id: false },
);

const autoPilotSubSchema = new Schema<IProjectAutoPilot>(
  {
    enabled: { type: Boolean, default: false },
    stopBeforePublish: { type: Boolean, default: true },
    macroId: {
      type: String,
      enum: [...AUTO_PILOT_MACRO_IDS, null],
      default: 'VIRAL_SHORTS',
    },
    targetPlatforms: {
      type: [String],
      enum: PUBLISH_PLATFORMS,
      default: [],
    },
    scheduledAt: { type: Date, default: null },
    state: {
      type: String,
      enum: AUTO_PILOT_STATES,
      default: 'IDLE',
    },
    currentStage: { type: String, default: null },
    failedStage: { type: String, default: null },
    failedSceneId: { type: String, default: null },
    errorMessage: { type: String, default: null },
  },
  { _id: false },
);

const projectSchema = new Schema<IProject>(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', default: null, index: true },
    title: { type: String, required: true, trim: true, maxlength: 200 },
    rawScript: { type: String, required: true },
    stylePreset: { type: String, required: true, default: 'dark_documentary' },
    aspectRatio: {
      type: String,
      enum: ASPECT_RATIOS,
      required: true,
      default: '9:16',
    },
    voiceId: { type: String, required: true, default: 'en-US-AriaNeural' },
    voiceSpeed: { type: String, required: true, default: '+5%' },
    bgmUrl: { type: String, default: null },
    bgmVolume: { type: Number, min: 0, max: 1, default: 0.2 },
    audioConfig: {
      autoTrimSilence: { type: Boolean, default: true },
      studioVoiceEq: { type: Boolean, default: true },
    },
    status: {
      type: String,
      enum: PROJECT_STATUSES,
      required: true,
      default: 'DRAFT',
      index: true,
    },
    finalVideoUrl: { type: String, default: null },
    thumbnailUrl: { type: String, default: null },
    thumbnailHeadline: { type: String, default: null },
    thumbnailBadgeText: { type: String, default: null },
    characters: { type: [characterSubSchema], default: [] },
    suggestedMetadata: { type: suggestedMetadataSubSchema, default: null },
    timeline: { type: Schema.Types.Mixed, default: null },
    brandKitId: { type: Schema.Types.ObjectId, ref: 'BrandKit', default: null },
    characterIds: { type: [{ type: Schema.Types.ObjectId, ref: 'Character' }], default: [] },
    batchId: { type: Schema.Types.ObjectId, ref: 'Batch', default: null, index: true },
    autoPilot: {
      type: autoPilotSubSchema,
      default: () => ({
        enabled: false,
        stopBeforePublish: true,
        macroId: 'VIRAL_SHORTS',
        targetPlatforms: [],
        scheduledAt: null,
        state: 'IDLE',
        currentStage: null,
        failedStage: null,
        failedSceneId: null,
        errorMessage: null,
      }),
    },
  },
  {
    timestamps: true,
    versionKey: false,
  },
);

export const ProjectModel: Model<IProject> = mongoose.model<IProject>('Project', projectSchema);

export function toAutoPilotDTO(ap?: IProjectAutoPilot): AutoPilotConfig {
  return {
    enabled: ap?.enabled ?? false,
    stopBeforePublish: ap?.stopBeforePublish ?? true,
    macroId: ap?.macroId ?? 'VIRAL_SHORTS',
    targetPlatforms: ap?.targetPlatforms ?? [],
    scheduledAt: ap?.scheduledAt ? ap.scheduledAt.toISOString() : null,
    state: ap?.state ?? 'IDLE',
    currentStage: ap?.currentStage ?? null,
    failedStage: ap?.failedStage ?? null,
    failedSceneId: ap?.failedSceneId ?? null,
    errorMessage: ap?.errorMessage ?? null,
  };
}

export function toProjectDTO(doc: IProject): ProjectDTO {
  return {
    id: doc._id.toString(),
    title: doc.title,
    rawScript: doc.rawScript,
    stylePreset: doc.stylePreset,
    aspectRatio: doc.aspectRatio,
    voiceId: doc.voiceId,
    voiceSpeed: doc.voiceSpeed ?? '+5%',
    bgmUrl: doc.bgmUrl,
    bgmVolume: doc.bgmVolume,
    audioConfig: {
      autoTrimSilence: doc.audioConfig?.autoTrimSilence ?? true,
      studioVoiceEq: doc.audioConfig?.studioVoiceEq ?? true,
    },
    status: doc.status,
    finalVideoUrl: doc.finalVideoUrl,
    thumbnailUrl: doc.thumbnailUrl ?? null,
    thumbnailHeadline: doc.thumbnailHeadline ?? null,
    thumbnailBadgeText: doc.thumbnailBadgeText ?? null,
    characters: doc.characters ?? [],
    suggestedMetadata: doc.suggestedMetadata ?? null,
    timeline: doc.timeline ?? null,
    autoPilot: toAutoPilotDTO(doc.autoPilot),
    brandKitId: doc.brandKitId ? doc.brandKitId.toString() : null,
    characterIds: Array.isArray(doc.characterIds)
      ? doc.characterIds.map((id) => id.toString())
      : [],
    batchId: doc.batchId ? doc.batchId.toString() : null,
    createdAt: doc.createdAt.toISOString(),
    updatedAt: doc.updatedAt.toISOString(),
  };
}
