import mongoose, { Document, Model, Schema, Types } from 'mongoose';
import {
  AttachedIngredient,
  CAMERA_MOTIONS,
  CameraMotion,
  INGREDIENT_REF_TYPES,
  MEDIA_TYPES,
  MediaType,
  SCENE_STATUSES,
  SceneDTO,
  SceneStatus,
  SceneTake,
  WordTimestamp,
} from '@studio/shared-types';

export interface ISceneTake {
  id: string;
  url: string;
  mediaType: MediaType;
  prompt: string;
  seed: number;
  createdAt: Date;
}

export interface IScene extends Document {
  projectId: Types.ObjectId;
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
  takes: ISceneTake[];
  attachedIngredients: AttachedIngredient[];
  status: SceneStatus;
  createdAt: Date;
  updatedAt: Date;
}

const sceneTakeSubSchema = new Schema<ISceneTake>(
  {
    id: { type: String, required: true },
    url: { type: String, required: true },
    mediaType: { type: String, enum: MEDIA_TYPES, default: 'image' },
    prompt: { type: String, required: true, default: '' },
    seed: { type: Number, required: true, default: 0 },
    createdAt: { type: Date, default: () => new Date() },
  },
  { _id: false },
);

const attachedIngredientSubSchema = new Schema<AttachedIngredient>(
  {
    refType: { type: String, enum: INGREDIENT_REF_TYPES, required: true },
    assetId: { type: String, default: undefined },
    imageUrl: { type: String, required: true },
    label: { type: String, required: true },
  },
  { _id: false },
);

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
    voiceIdOverride: { type: String, default: null },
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
    takes: { type: [sceneTakeSubSchema], default: [] },
    attachedIngredients: { type: [attachedIngredientSubSchema], default: [] },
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
    voiceIdOverride: doc.voiceIdOverride ?? null,
    audioUrl: doc.audioUrl,
    wordTimestamps: doc.wordTimestamps,
    durationMs: doc.durationMs,
    mediaUrl: doc.mediaUrl,
    mediaProvider: doc.mediaProvider,
    mediaType: doc.mediaType ?? 'image',
    seed: doc.seed ?? null,
    takes: Array.isArray(doc.takes)
      ? doc.takes.map(
          (t): SceneTake => ({
            id: t.id,
            url: t.url,
            mediaType: t.mediaType ?? 'image',
            prompt: t.prompt,
            seed: t.seed,
            createdAt:
              t.createdAt instanceof Date
                ? t.createdAt.toISOString()
                : String(t.createdAt),
          }),
        )
      : [],
    attachedIngredients: Array.isArray(doc.attachedIngredients)
      ? doc.attachedIngredients
      : [],
    status: doc.status,
    createdAt: doc.createdAt.toISOString(),
    updatedAt: doc.updatedAt.toISOString(),
  };
}
