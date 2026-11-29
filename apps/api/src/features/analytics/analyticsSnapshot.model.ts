import mongoose, { Document, Model, Schema } from 'mongoose';

export interface IViewsByPlatform {
  youtube: number;
  instagram: number;
  facebook: number;
}

export interface IAnalyticsSnapshot extends Document {
  date: string;
  videosRendered: number;
  scenesGenerated: number;
  totalViews: number;
  viewsByPlatform: IViewsByPlatform;
  lastSyncedAt: Date;
  createdAt: Date;
  updatedAt: Date;
}

const analyticsSnapshotSchema = new Schema<IAnalyticsSnapshot>(
  {
    date: {
      type: String,
      required: true,
      unique: true,
      index: true,
      match: /^\d{4}-\d{2}-\d{2}$/,
    },
    videosRendered: { type: Number, required: true, default: 0, min: 0 },
    scenesGenerated: { type: Number, required: true, default: 0, min: 0 },
    totalViews: { type: Number, required: true, default: 0, min: 0 },
    viewsByPlatform: {
      youtube: { type: Number, default: 0, min: 0 },
      instagram: { type: Number, default: 0, min: 0 },
      facebook: { type: Number, default: 0, min: 0 },
    },
    lastSyncedAt: { type: Date, required: true, default: () => new Date() },
  },
  {
    timestamps: true,
    versionKey: false,
  },
);

export const AnalyticsSnapshotModel: Model<IAnalyticsSnapshot> =
  mongoose.model<IAnalyticsSnapshot>('AnalyticsSnapshot', analyticsSnapshotSchema);
