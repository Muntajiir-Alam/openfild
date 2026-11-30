import mongoose, { Document, Model, Schema, Types } from 'mongoose';
import {
  PUBLISH_PLATFORMS,
  PublishPlatform,
  SocialAccountDTO,
} from '@studio/shared-types';

export interface ISocialAccount extends Document {
  userId?: Types.ObjectId | null;
  platform: PublishPlatform;
  accountName: string;
  platformAccountId: string;
  accessTokenEncrypted: string;
  refreshTokenEncrypted: string | null;
  tokenExpiresAt: Date | null;
  isConnected: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const socialAccountSchema = new Schema<ISocialAccount>(
  {
    userId: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      default: null,
      index: true,
    },
    platform: {
      type: String,
      enum: PUBLISH_PLATFORMS,
      required: true,
      index: true,
    },
    accountName: { type: String, required: true, trim: true },
    platformAccountId: { type: String, required: true, trim: true },
    accessTokenEncrypted: { type: String, required: true },
    refreshTokenEncrypted: { type: String, default: null },
    tokenExpiresAt: { type: Date, default: null },
    isConnected: { type: Boolean, required: true, default: true },
  },
  {
    timestamps: true,
    versionKey: false,
  },
);

socialAccountSchema.index(
  { userId: 1, platform: 1, platformAccountId: 1 },
  { unique: true },
);

export const SocialAccountModel: Model<ISocialAccount> =
  mongoose.model<ISocialAccount>('SocialAccount', socialAccountSchema);

export function toSocialAccountDTO(doc: ISocialAccount): SocialAccountDTO {
  return {
    id: doc._id.toString(),
    platform: doc.platform,
    accountName: doc.accountName,
    platformAccountId: doc.platformAccountId,
    isConnected: doc.isConnected,
    tokenExpiresAt: doc.tokenExpiresAt ? doc.tokenExpiresAt.toISOString() : null,
    createdAt: doc.createdAt.toISOString(),
    updatedAt: doc.updatedAt.toISOString(),
  };
}
