import mongoose, { Document, Model, Schema, Types } from 'mongoose';
import {
  ASPECT_RATIOS,
  AUTO_PILOT_MACRO_IDS,
  AspectRatio,
  AutoPilotMacroId,
  BATCH_STATUSES,
  BatchDTO,
  BatchProjectSummaryDTO,
  BatchStatus,
  PUBLISH_PLATFORMS,
  PublishPlatform,
} from '@studio/shared-types';

export interface IBatchScheduleConfig {
  startDate: Date;
  intervalHours: number;
  targetPlatforms: PublishPlatform[];
  stopBeforePublish: boolean;
}

export interface IBatch extends Document {
  userId?: Types.ObjectId | null;
  name: string;
  projectIds: Types.ObjectId[];
  brandKitId: Types.ObjectId | null;
  stylePreset: string;
  aspectRatio: AspectRatio;
  voiceId: string;
  macroId: AutoPilotMacroId | null;
  scheduleConfig: IBatchScheduleConfig;
  status: BatchStatus;
  currentProjectId: Types.ObjectId | null;
  createdAt: Date;
  updatedAt: Date;
}

const batchScheduleSubSchema = new Schema<IBatchScheduleConfig>(
  {
    startDate: { type: Date, required: true },
    intervalHours: { type: Number, required: true, min: 1, max: 720, default: 24 },
    targetPlatforms: {
      type: [String],
      enum: PUBLISH_PLATFORMS,
      default: [],
    },
    stopBeforePublish: { type: Boolean, default: true },
  },
  { _id: false },
);

const batchSchema = new Schema<IBatch>(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', default: null, index: true },
    name: { type: String, required: true, trim: true, maxlength: 150 },
    projectIds: {
      type: [{ type: Schema.Types.ObjectId, ref: 'Project' }],
      default: [],
    },
    brandKitId: {
      type: Schema.Types.ObjectId,
      ref: 'BrandKit',
      default: null,
    },
    stylePreset: { type: String, required: true, default: 'dark_documentary' },
    aspectRatio: {
      type: String,
      enum: ASPECT_RATIOS,
      required: true,
      default: '9:16',
    },
    voiceId: { type: String, required: true, default: 'en-US-AriaNeural' },
    macroId: {
      type: String,
      enum: [...AUTO_PILOT_MACRO_IDS, null],
      default: 'VIRAL_SHORTS',
    },
    scheduleConfig: { type: batchScheduleSubSchema, required: true },
    status: {
      type: String,
      enum: BATCH_STATUSES,
      required: true,
      default: 'QUEUED',
      index: true,
    },
    currentProjectId: {
      type: Schema.Types.ObjectId,
      ref: 'Project',
      default: null,
    },
  },
  {
    timestamps: true,
    versionKey: false,
  },
);

export const BatchModel: Model<IBatch> = mongoose.model<IBatch>('Batch', batchSchema);

export function toBatchDTO(
  doc: IBatch,
  projects?: BatchProjectSummaryDTO[],
): BatchDTO {
  return {
    id: doc._id.toString(),
    name: doc.name,
    projectIds: doc.projectIds.map((id) => id.toString()),
    brandKitId: doc.brandKitId ? doc.brandKitId.toString() : null,
    stylePreset: doc.stylePreset,
    aspectRatio: doc.aspectRatio,
    voiceId: doc.voiceId,
    macroId: doc.macroId ?? 'VIRAL_SHORTS',
    scheduleConfig: {
      startDate: doc.scheduleConfig.startDate.toISOString(),
      intervalHours: doc.scheduleConfig.intervalHours,
      targetPlatforms: doc.scheduleConfig.targetPlatforms ?? [],
      stopBeforePublish: doc.scheduleConfig.stopBeforePublish ?? true,
    },
    status: doc.status,
    currentProjectId: doc.currentProjectId ? doc.currentProjectId.toString() : null,
    ...(projects ? { projects } : {}),
    createdAt: doc.createdAt.toISOString(),
    updatedAt: doc.updatedAt.toISOString(),
  };
}
