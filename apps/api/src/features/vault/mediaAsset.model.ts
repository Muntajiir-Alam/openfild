import mongoose, { Document, Model, Schema, Types } from 'mongoose';
import {
  MEDIA_ASSET_CATEGORIES,
  MediaAssetCategory,
  MediaAssetDTO,
} from '@studio/shared-types';

export interface IMediaAsset extends Document {
  userId?: Types.ObjectId | null;
  name: string;
  category: MediaAssetCategory;
  mediaUrl: string;
  mimeType: string;
  fileSizeBytes: number;
  tags: string[];
  createdAt: Date;
  updatedAt: Date;
}

const mediaAssetSchema = new Schema<IMediaAsset>(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', default: null, index: true },
    name: { type: String, required: true, trim: true, maxlength: 160 },
    category: {
      type: String,
      enum: MEDIA_ASSET_CATEGORIES,
      required: true,
      index: true,
    },
    mediaUrl: { type: String, required: true },
    mimeType: { type: String, required: true },
    fileSizeBytes: { type: Number, required: true, min: 0 },
    tags: { type: [String], default: [] },
  },
  {
    timestamps: true,
    versionKey: false,
  },
);

mediaAssetSchema.index({ userId: 1, category: 1, createdAt: -1 });

export const MediaAssetModel: Model<IMediaAsset> = mongoose.model<IMediaAsset>(
  'MediaAsset',
  mediaAssetSchema,
);

export function toMediaAssetDTO(doc: IMediaAsset): MediaAssetDTO {
  return {
    id: doc._id.toString(),
    name: doc.name,
    category: doc.category,
    mediaUrl: doc.mediaUrl,
    mimeType: doc.mimeType,
    fileSizeBytes: doc.fileSizeBytes,
    tags: Array.isArray(doc.tags) ? doc.tags : [],
    createdAt: doc.createdAt.toISOString(),
    updatedAt: doc.updatedAt.toISOString(),
  };
}
