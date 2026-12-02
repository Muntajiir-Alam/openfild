import mongoose, { Document, Model, Schema, Types } from 'mongoose';
import {
  ASPECT_RATIOS,
  AspectRatio,
  VIDEO_TEMPLATE_CATEGORIES,
  VideoTemplate,
  VideoTemplateCategory,
} from '@studio/shared-types';

export interface ITemplate extends Document {
  userId: Types.ObjectId;
  title: string;
  description: string;
  category: VideoTemplateCategory;
  tags: string[];
  rawScript: string;
  stylePreset: string;
  voiceId: string;
  aspectRatio: AspectRatio;
  estimatedDurationSec: number;
  locale: string;
  createdAt: Date;
  updatedAt: Date;
}

const templateSchema = new Schema<ITemplate>(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    title: { type: String, required: true, trim: true, maxlength: 140 },
    description: { type: String, default: '', trim: true, maxlength: 400 },
    category: {
      type: String,
      enum: VIDEO_TEMPLATE_CATEGORIES,
      required: true,
      default: 'Education',
    },
    tags: { type: [String], default: [] },
    rawScript: { type: String, required: true, maxlength: 20000 },
    stylePreset: { type: String, required: true, default: 'dark_documentary' },
    voiceId: { type: String, required: true, default: 'hi-IN-MadhurNeural' },
    aspectRatio: {
      type: String,
      enum: ASPECT_RATIOS,
      required: true,
      default: '9:16',
    },
    estimatedDurationSec: { type: Number, default: 45, min: 5, max: 1800 },
    locale: { type: String, default: 'en-US' },
  },
  {
    timestamps: true,
    versionKey: false,
  },
);

export const TemplateModel: Model<ITemplate> = mongoose.model<ITemplate>(
  'Template',
  templateSchema,
);

export function toVideoTemplateDTO(doc: ITemplate): VideoTemplate {
  return {
    id: doc._id.toString(),
    title: doc.title,
    description: doc.description || 'Saved custom studio template',
    category: doc.category,
    tags: Array.isArray(doc.tags) ? doc.tags : [],
    rawScript: doc.rawScript,
    stylePreset: doc.stylePreset,
    voiceId: doc.voiceId,
    aspectRatio: doc.aspectRatio,
    estimatedDurationSec: doc.estimatedDurationSec,
    locale: doc.locale,
    isCustom: true,
  };
}
