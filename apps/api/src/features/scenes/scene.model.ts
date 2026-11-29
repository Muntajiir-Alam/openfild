import mongoose, { Document, Model, Schema, Types } from 'mongoose';
import {
  CAMERA_MOTIONS,
  CameraMotion,
  MEDIA_TYPES,
  MediaType,
  SCENE_STATUSES,
  SceneDTO,
  SceneStatus,
  WordTimestamp,
} from '@studio/shared-types';

export interface IScene extends Document {
  projectId: Types.ObjectId;
  orderIndex: number;
  narrationText: string;
  visualPrompt: string;
  cameraMotion: CameraMotion;
  mood: string | null;
  estimatedDurationSec: number | null;
  characterSheetIds: string[];
  audioUrl: string | null;
  wordTimestamps: WordTimestamp[] | Record<string, unknown> | null;
  durationMs: number | null;
  mediaUrl: string | null;
  mediaProvider: string | null;
  mediaType: MediaType;
  seed: number | null;
  status: SceneStatus;
  createdAt: Date;
  updatedAt: Date;
}

const sceneSchema = new Schema<IScene>(
  {
    projectId: {
      type: Schema.Types.ObjectId,
      ref: 'Project',
      required: true,
      index: true,
    },
    orderIndex: { type: Number, required: true, min: 0 },
    narrationText: { type: String, required: true },
    visualPrompt: { type: String, required: true },
    cameraMotion: {
      type: String,
      enum: CAMERA_MOTIONS,
      required: true,
      default: 'static',
    },
    mood: { type: String, default: null },
    estimatedDurationSec: { type: Number, default: null, min: 1 },
    characterSheetIds: { type: [String], default: [] },
    audioUrl: { type: String, default: null },
    wordTimestamps: { type: Schema.Types.Mixed, default: null },
    durationMs: { type: Number, default: null, min: 0 },
    mediaUrl: { type: String, default: null },
    mediaProvider: { type: String, default: null },
    mediaType: {
      type: String,
      enum: MEDIA_TYPES,
      required: true,
      default: 'image',
    },
    seed: { type: Number, default: null },
    status: {
      type: String,
      enum: SCENE_STATUSES,
      required: true,
      default: 'PENDING',
      index: true,
    },
  },
  {
    timestamps: true,
    versionKey: false,
  },
);

sceneSchema.index({ projectId: 1, orderIndex: 1 });

export const SceneModel: Model<IScene> = mongoose.model<IScene>('Scene', sceneSchema);

export function toSceneDTO(doc: IScene): SceneDTO {
  return {
    id: doc._id.toString(),
    projectId: doc.projectId.toString(),
    orderIndex: doc.orderIndex,
    narrationText: doc.narrationText,
    visualPrompt: doc.visualPrompt,
    cameraMotion: doc.cameraMotion ?? 'static',
    mood: doc.mood ?? null,
    estimatedDurationSec: doc.estimatedDurationSec ?? null,
    characterSheetIds: doc.characterSheetIds,
    audioUrl: doc.audioUrl,
    wordTimestamps: doc.wordTimestamps,
    durationMs: doc.durationMs,
    mediaUrl: doc.mediaUrl,
    mediaProvider: doc.mediaProvider,
    mediaType: doc.mediaType ?? 'image',
    seed: doc.seed ?? null,
    status: doc.status,
    createdAt: doc.createdAt.toISOString(),
    updatedAt: doc.updatedAt.toISOString(),
  };
}
