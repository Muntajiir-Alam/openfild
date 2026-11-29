import mongoose, { Document, Model, Schema, Types } from 'mongoose';
import {
  PUBLISH_PLATFORMS,
  PUBLISH_STATUSES,
  PublishLogDTO,
  PublishLogMetrics,
  PublishPlatform,
  PublishStatus,
  YOUTUBE_PRIVACY_STATUSES,
  YoutubePrivacyStatus,
} from '@studio/shared-types';

export interface IPublishLogMetrics {
  views: number;
  likes: number;
  comments: number;
  lastSyncedAt: Date | null;
}

export interface IPublishLog extends Document {
  projectId: Types.ObjectId;
  platform: PublishPlatform;
  captionTitle: string;
  description: string;
  hashtags: string[];
  privacyStatus: YoutubePrivacyStatus;
  scheduledAt: Date | null;
  platformVideoId: string | null;
  videoUrl: string | null;
  status: PublishStatus;
  errorMessage: string | null;
  metrics?: IPublishLogMetrics;
  createdAt: Date;
  updatedAt: Date;
}

const publishLogSchema = new Schema<IPublishLog>(
  {
    projectId: {
      type: Schema.Types.ObjectId,
      ref: 'Project',
      required: true,
      index: true,
    },
    platform: {
      type: String,
      enum: PUBLISH_PLATFORMS,
      required: true,
    },
    captionTitle: { type: String, required: true, trim: true, maxlength: 150 },
    description: { type: String, required: true, default: '' },
    hashtags: { type: [String], default: [] },
    privacyStatus: {
      type: String,
      enum: YOUTUBE_PRIVACY_STATUSES,
      required: true,
      default: 'public',
    },
    scheduledAt: { type: Date, default: null },
    platformVideoId: { type: String, default: null },
    videoUrl: { type: String, default: null },
    status: {
      type: String,
      enum: PUBLISH_STATUSES,
      required: true,
      default: 'PENDING',
      index: true,
    },
    errorMessage: { type: String, default: null },
    metrics: {
      views: { type: Number, default: 0, min: 0 },
      likes: { type: Number, default: 0, min: 0 },
      comments: { type: Number, default: 0, min: 0 },
      lastSyncedAt: { type: Date, default: null },
    },
  },
  {
    timestamps: true,
    versionKey: false,
  },
);

publishLogSchema.index({ projectId: 1, createdAt: -1 });

export const PublishLogModel: Model<IPublishLog> = mongoose.model<IPublishLog>(
  'PublishLog',
  publishLogSchema,
);

export function toPublishLogDTO(doc: IPublishLog): PublishLogDTO {
  const metrics: PublishLogMetrics = {
    views: doc.metrics?.views ?? 0,
    likes: doc.metrics?.likes ?? 0,
    comments: doc.metrics?.comments ?? 0,
    lastSyncedAt: doc.metrics?.lastSyncedAt
      ? doc.metrics.lastSyncedAt.toISOString()
      : null,
  };

  return {
    id: doc._id.toString(),
    projectId: doc.projectId.toString(),
    platform: doc.platform,
    captionTitle: doc.captionTitle,
    description: doc.description,
    hashtags: doc.hashtags,
    privacyStatus: doc.privacyStatus ?? 'public',
    scheduledAt: doc.scheduledAt ? doc.scheduledAt.toISOString() : null,
    platformVideoId: doc.platformVideoId,
    videoUrl: doc.videoUrl ?? null,
    status: doc.status,
    errorMessage: doc.errorMessage,
    metrics,
    createdAt: doc.createdAt.toISOString(),
    updatedAt: doc.updatedAt.toISOString(),
  };
}
