import {
  ASPECT_RATIOS,
  CAMERA_MOTIONS,
  INGREDIENT_REF_TYPES,
  MEDIA_TYPES,
} from '@studio/shared-types';
import { z } from 'zod';
import { objectIdSchema } from '../../shared/utils/http';

export const sceneIdParamsSchema = z.object({
  id: objectIdSchema,
});

export const takeParamsSchema = z.object({
  id: objectIdSchema,
  takeId: z.string().trim().min(1).max(160),
});

export const projectScenesParamsSchema = z.object({
  projectId: objectIdSchema,
});

export const attachedIngredientSchema = z.object({
  refType: z.enum(INGREDIENT_REF_TYPES),
  assetId: z.string().trim().min(1).optional(),
  imageUrl: z.string().trim().min(1),
  label: z.string().trim().min(1).max(160),
});

export const updateSceneBodySchema = z
  .object({
    narrationText: z.string().trim().min(1).max(2000).optional(),
    visualPrompt: z.string().trim().min(1).max(3000).optional(),
    cameraMotion: z.enum(CAMERA_MOTIONS).optional(),
    mood: z.string().trim().min(1).max(100).optional(),
    estimatedDurationSec: z.number().min(1).max(30).optional(),
    characterSheetIds: z.array(z.string().trim().min(1)).optional(),
    voiceIdOverride: z.string().trim().max(120).nullable().optional(),
    attachedIngredients: z.array(attachedIngredientSchema).max(6).optional(),
    mediaUrl: z.string().trim().min(1).nullable().optional(),
    mediaType: z.enum(MEDIA_TYPES).optional(),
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
      data.voiceIdOverride !== undefined ||
      data.attachedIngredients !== undefined ||
      data.mediaUrl !== undefined ||
      data.regenerate === true,
    { message: 'Provide at least one field to update or set regenerate to true' },
  );

export const createSceneBodySchema = z.object({
  narrationText: z.string().trim().min(1).max(2000),
  visualPrompt: z.string().trim().min(1).max(3000),
  cameraMotion: z.enum(CAMERA_MOTIONS).optional().default('zoom_in'),
  mood: z.string().trim().max(100).nullable().optional(),
  estimatedDurationSec: z.number().min(1).max(30).nullable().optional().default(4),
  voiceIdOverride: z.string().trim().max(120).nullable().optional(),
  insertAtIndex: z.number().int().min(1).optional(),
});

export const reorderScenesBodySchema = z.object({
  orderedSceneIds: z.array(objectIdSchema).min(1),
});

export const assignMediaBodySchema = z.object({
  mediaUrl: z.string().trim().min(1),
  mediaType: z.enum(MEDIA_TYPES).optional().default('image'),
  label: z.string().trim().max(160).optional(),
});

export const crawlVideoBodySchema = z.object({
  query: z.string().trim().max(300).optional(),
  videoUrl: z.string().trim().url().optional(),
  mode: z.enum(['crawl', 'motion_mp4']).optional().default('crawl'),
  durationSec: z.coerce.number().int().min(3).max(12).optional().default(5),
});

export type UpdateSceneBody = z.infer<typeof updateSceneBodySchema>;
export type CreateSceneBody = z.infer<typeof createSceneBodySchema>;
export type ReorderScenesBody = z.infer<typeof reorderScenesBodySchema>;
export type AssignMediaBody = z.infer<typeof assignMediaBodySchema>;
export type CrawlVideoBody = z.infer<typeof crawlVideoBodySchema>;

export const regenerateVisualBodySchema = z.object({
  visualPrompt: z.string().trim().min(1).max(3000).optional(),
  seed: z.number().int().nonnegative().max(2_147_483_647).optional(),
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
