import mongoose, { Document, Model, Schema, Types } from 'mongoose';
import {
  INGREDIENT_CATEGORIES,
  IngredientCategory,
  IngredientDTO,
} from '@studio/shared-types';

export interface IIngredient extends Document {
  userId?: Types.ObjectId | null;
  name: string;
  category: IngredientCategory;
  imageUrl: string;
  promptNotes: string | null;
  createdAt: Date;
  updatedAt: Date;
}

const ingredientSchema = new Schema<IIngredient>(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', default: null, index: true },
    name: { type: String, required: true, trim: true, maxlength: 120 },
    category: {
      type: String,
      enum: INGREDIENT_CATEGORIES,
      required: true,
      default: 'prop',
    },
    imageUrl: { type: String, required: true },
    promptNotes: { type: String, default: null, maxlength: 1000 },
  },
  {
    timestamps: true,
    versionKey: false,
  },
);

export const IngredientModel: Model<IIngredient> = mongoose.model<IIngredient>(
  'Ingredient',
  ingredientSchema,
);

export function toIngredientDTO(doc: IIngredient): IngredientDTO {
  return {
    id: doc._id.toString(),
    name: doc.name,
    category: doc.category,
    imageUrl: doc.imageUrl,
    promptNotes: doc.promptNotes ?? null,
    createdAt: doc.createdAt.toISOString(),
    updatedAt: doc.updatedAt.toISOString(),
  };
}
