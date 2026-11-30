import mongoose, { Document, Model, Schema, Types } from 'mongoose';
import {
  BrandKitCaptionTheme,
  BrandKitDTO,
  LOGO_POSITIONS,
  LogoPosition,
} from '@studio/shared-types';

export interface IBrandKit extends Document {
  userId?: Types.ObjectId | null;
  name: string;
  logoUrl: string | null;
  logoPosition: LogoPosition;
  logoOpacity: number;
  defaultStylePreset: string;
  defaultVoiceId: string;
  captionTheme: BrandKitCaptionTheme;
  createdAt: Date;
  updatedAt: Date;
}

const captionThemeSubSchema = new Schema<BrandKitCaptionTheme>(
  {
    fontFamily: {
      type: String,
      default: '"Noto Sans", "Noto Sans Devanagari", "Plus Jakarta Sans", Arial, sans-serif',
    },
    primaryColor: { type: String, default: '#FFFFFF' },
    highlightColor: { type: String, default: '#FACC15' },
    strokeColor: { type: String, default: '#000000' },
  },
  { _id: false },
);

const brandKitSchema = new Schema<IBrandKit>(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', default: null, index: true },
    name: { type: String, required: true, trim: true, maxlength: 120 },
    logoUrl: { type: String, default: null },
    logoPosition: {
      type: String,
      enum: LOGO_POSITIONS,
      required: true,
      default: 'top-right',
    },
    logoOpacity: { type: Number, min: 0, max: 1, default: 0.75 },
    defaultStylePreset: { type: String, default: 'dark_documentary' },
    defaultVoiceId: { type: String, default: 'hi-IN-MadhurNeural' },
    captionTheme: {
      type: captionThemeSubSchema,
      default: () => ({
        fontFamily:
          '"Noto Sans", "Noto Sans Devanagari", "Plus Jakarta Sans", Arial, sans-serif',
        primaryColor: '#FFFFFF',
        highlightColor: '#FACC15',
        strokeColor: '#000000',
      }),
    },
  },
  {
    timestamps: true,
    versionKey: false,
  },
);

export const BrandKitModel: Model<IBrandKit> = mongoose.model<IBrandKit>(
  'BrandKit',
  brandKitSchema,
);

export function toBrandKitDTO(doc: IBrandKit): BrandKitDTO {
  return {
    id: doc._id.toString(),
    name: doc.name,
    logoUrl: doc.logoUrl ?? null,
    logoPosition: doc.logoPosition ?? 'top-right',
    logoOpacity: doc.logoOpacity ?? 0.75,
    defaultStylePreset: doc.defaultStylePreset ?? 'dark_documentary',
    defaultVoiceId: doc.defaultVoiceId ?? 'hi-IN-MadhurNeural',
    captionTheme: {
      fontFamily:
        doc.captionTheme?.fontFamily ??
        '"Noto Sans", "Noto Sans Devanagari", "Plus Jakarta Sans", Arial, sans-serif',
      primaryColor: doc.captionTheme?.primaryColor ?? '#FFFFFF',
      highlightColor: doc.captionTheme?.highlightColor ?? '#FACC15',
      strokeColor: doc.captionTheme?.strokeColor ?? '#000000',
    },
    createdAt: doc.createdAt.toISOString(),
    updatedAt: doc.updatedAt.toISOString(),
  };
}
