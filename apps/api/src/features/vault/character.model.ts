import mongoose, { Document, Model, Schema } from 'mongoose';
import { CharacterDTO } from '@studio/shared-types';

export interface ICharacter extends Document {
  name: string;
  role: string | null;
  visualDescription: string;
  defaultSeed: number;
  previewImageUrl: string | null;
  createdAt: Date;
  updatedAt: Date;
}

const characterSchema = new Schema<ICharacter>(
  {
    name: { type: String, required: true, trim: true, maxlength: 120 },
    role: { type: String, trim: true, maxlength: 120, default: null },
    visualDescription: { type: String, required: true, trim: true, maxlength: 1500 },
    defaultSeed: {
      type: Number,
      required: true,
      default: () => Math.floor(Math.random() * 900_000_000) + 1000,
    },
    previewImageUrl: { type: String, default: null },
  },
  {
    timestamps: true,
    versionKey: false,
  },
);

export const CharacterModel: Model<ICharacter> = mongoose.model<ICharacter>(
  'Character',
  characterSchema,
);

export function toCharacterDTO(doc: ICharacter): CharacterDTO {
  return {
    id: doc._id.toString(),
    name: doc.name,
    role: doc.role ?? null,
    visualDescription: doc.visualDescription,
    defaultSeed: doc.defaultSeed,
    previewImageUrl: doc.previewImageUrl ?? null,
    createdAt: doc.createdAt.toISOString(),
    updatedAt: doc.updatedAt.toISOString(),
  };
}
