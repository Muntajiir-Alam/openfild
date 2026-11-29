import mongoose, { Document, Model, Schema, Types } from 'mongoose';
import {
  JOB_STATUSES,
  JOB_TYPES,
  JobDTO,
  JobStatus,
  JobType,
} from '@studio/shared-types';

export interface IJob extends Document {
  projectId: Types.ObjectId;
  sceneId: Types.ObjectId | null;
  jobType: JobType;
  queueJobId: string | null;
  status: JobStatus;
  progress: number;
  attempts: number;
  errorLog: string | null;
  createdAt: Date;
  updatedAt: Date;
}

const jobSchema = new Schema<IJob>(
  {
    projectId: {
      type: Schema.Types.ObjectId,
      ref: 'Project',
      required: true,
      index: true,
    },
    sceneId: {
      type: Schema.Types.ObjectId,
      ref: 'Scene',
      default: null,
      index: true,
    },
    jobType: {
      type: String,
      enum: JOB_TYPES,
      required: true,
    },
    queueJobId: { type: String, default: null },
    status: {
      type: String,
      enum: JOB_STATUSES,
      required: true,
      default: 'QUEUED',
      index: true,
    },
    progress: { type: Number, min: 0, max: 100, default: 0 },
    attempts: { type: Number, min: 0, default: 0 },
    errorLog: { type: String, default: null },
  },
  {
    timestamps: true,
    versionKey: false,
  },
);

jobSchema.index({ projectId: 1, createdAt: -1 });

export const JobModel: Model<IJob> = mongoose.model<IJob>('Job', jobSchema);

export function toJobDTO(doc: IJob): JobDTO {
  return {
    id: doc._id.toString(),
    projectId: doc.projectId.toString(),
    sceneId: doc.sceneId ? doc.sceneId.toString() : null,
    jobType: doc.jobType,
    queueJobId: doc.queueJobId,
    status: doc.status,
    progress: doc.progress,
    attempts: doc.attempts,
    errorLog: doc.errorLog,
    createdAt: doc.createdAt.toISOString(),
    updatedAt: doc.updatedAt.toISOString(),
  };
}
