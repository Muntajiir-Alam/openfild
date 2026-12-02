import { INGREDIENT_CATEGORIES, LOGO_POSITIONS } from '@studio/shared-types';
import { z } from 'zod';
import { objectIdSchema } from '../../shared/utils/http';

export const vaultIdParamsSchema = z.object({
  id: objectIdSchema,
});

export const createCharacterBodySchema = z.object({
  name: z.string().trim().min(2).max(120),
  role: z.string().trim().max(120).nullable().optional(),
  visualDescription: z.string().trim().min(5).max(1500),
  defaultSeed: z.coerce.number().int().min(1).max(2_000_000_000).optional(),
});

export const updateCharacterBodySchema = z.object({
  name: z.string().trim().min(2).max(120).optional(),
  role: z.string().trim().max(120).nullable().optional(),
  visualDescription: z.string().trim().min(5).max(1500).optional(),
  defaultSeed: z.coerce.number().int().min(1).max(2_000_000_000).optional(),
});

const captionThemePatchSchema = z.object({
  fontFamily: z.string().trim().min(1).max(160).optional(),
  primaryColor: z.string().trim().min(3).max(40).optional(),
  highlightColor: z.string().trim().min(3).max(40).optional(),
  strokeColor: z.string().trim().min(3).max(40).optional(),
});

export const createBrandKitBodySchema = z.object({
  name: z.string().trim().min(2).max(120),
  logoPosition: z.enum(LOGO_POSITIONS).optional().default('top-right'),
  logoOpacity: z.coerce.number().min(0).max(1).optional().default(0.75),
  defaultStylePreset: z.string().trim().min(1).max(100).optional().default('dark_documentary'),
  defaultVoiceId: z.string().trim().min(1).max(100).optional().default('hi-IN-MadhurNeural'),
  captionTheme: captionThemePatchSchema.optional(),
});

export const updateBrandKitBodySchema = z.object({
  name: z.string().trim().min(2).max(120).optional(),
  logoPosition: z.enum(LOGO_POSITIONS).optional(),
  logoOpacity: z.coerce.number().min(0).max(1).optional(),
  defaultStylePreset: z.string().trim().min(1).max(100).optional(),
  defaultVoiceId: z.string().trim().min(1).max(100).optional(),
  captionTheme: captionThemePatchSchema.optional(),
});

export const createIngredientBodySchema = z.object({
  name: z.string().trim().min(1).max(120),
  category: z.enum(INGREDIENT_CATEGORIES).optional().default('prop'),
  imageUrl: z.string().trim().min(1).optional(),
  promptNotes: z.string().trim().max(1000).nullable().optional(),
});

export const updateIngredientBodySchema = z.object({
  name: z.string().trim().min(1).max(120).optional(),
  category: z.enum(INGREDIENT_CATEGORIES).optional(),
  promptNotes: z.string().trim().max(1000).nullable().optional(),
});

export const updateMediaAssetBodySchema = z.object({
  name: z.string().trim().min(1).max(160).optional(),
  tags: z.array(z.string().trim().min(1).max(40)).max(15).optional(),
});

export type CreateCharacterBody = z.infer<typeof createCharacterBodySchema>;
export type UpdateCharacterBody = z.infer<typeof updateCharacterBodySchema>;
export type CreateBrandKitBody = z.infer<typeof createBrandKitBodySchema>;
export type UpdateBrandKitBody = z.infer<typeof updateBrandKitBodySchema>;
export type CreateIngredientBody = z.infer<typeof createIngredientBodySchema>;
export type UpdateIngredientBody = z.infer<typeof updateIngredientBodySchema>;
export type UpdateMediaAssetBody = z.infer<typeof updateMediaAssetBodySchema>;
