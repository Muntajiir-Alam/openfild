import {
  ASPECT_RATIOS,
  CAMERA_MOTIONS,
  INGREDIENT_REF_TYPES,
} from '@studio/shared-types';
import { z } from 'zod';
import { objectIdSchema } from '../../shared/utils/http';

export const sceneIdParamsSchema = z.object({
  id: objectIdSchema,
});

export const projectScenesParamsSchema = z.object({
  projectId: objectIdSchema,
});

export const updateSceneBodySchema = z
  .object({
    narrationText: z.string().trim().min(1).max(2000).optional(),
    visualPrompt: z.string().trim().min(1).max(3000).optional(),
    cameraMotion: z.enum(CAMERA_MOTIONS).optional(),
    mood: z.string().trim().min(1).max(100).optional(),
    estimatedDurationSec: z.number().min(1).max(30).optional(),
    characterSheetIds: z.array(z.string().trim().min(1)).optional(),
    regenerate: z.boolean().optional().default(false),
    regenerateType: z.enum(['VISUAL', 'AUDIO', 'BOTH']).optional().default('VISUAL'),
  })
  .refine(
    (data) =>
      data.narrationText !== undefined ||
      data.visualPrompt !== undefined ||
      data.cameraMotion !== undefined ||
      data.mood !== undefined ||
      data.estimatedDurationSec !== undefined ||
      data.characterSheetIds !== undefined ||
      data.regenerate === true,
    { message: 'Provide at least one field to update or set regenerate to true' },
  );

export type UpdateSceneBody = z.infer<typeof updateSceneBodySchema>;

export const regenerateVisualBodySchema = z.object({
  visualPrompt: z.string().trim().min(1).max(3000).optional(),
  seed: z.number().int().nonnegative().max(2_147_483_647).optional(),
});

export const attachedIngredientSchema = z.object({
  refType: z.enum(INGREDIENT_REF_TYPES),
  assetId: z.string().trim().min(1).optional(),
  imageUrl: z.string().trim().min(1),
  label: z.string().trim().min(1).max(160),
});

export const generateTakesBodySchema = z.object({
  prompt: z.string().trim().min(1).max(3000).optional(),
  count: z.union([z.literal(1), z.literal(2), z.literal(4)]).optional().default(2),
  attachedIngredients: z.array(attachedIngredientSchema).max(6).optional().default([]),
  aspectRatio: z.enum(ASPECT_RATIOS).optional(),
});

export const selectTakeBodySchema = z.object({
  takeId: z.string().trim().min(1),
});

export type RegenerateVisualBody = z.infer<typeof regenerateVisualBodySchema>;
export type GenerateTakesBody = z.infer<typeof generateTakesBodySchema>;
export type SelectTakeBody = z.infer<typeof selectTakeBodySchema>;
