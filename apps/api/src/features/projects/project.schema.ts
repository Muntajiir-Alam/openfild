import {
  ASPECT_RATIOS,
  AUTO_PILOT_MACRO_IDS,
  PROJECT_STATUSES,
  PUBLISH_PLATFORMS,
} from '@studio/shared-types';
import { z } from 'zod';
import { objectIdSchema } from '../../shared/utils/http';

export const projectIdParamsSchema = z.object({
  id: objectIdSchema,
});

export const createProjectBodySchema = z.object({
  title: z.string().trim().min(2, 'Title must be at least 2 characters').max(200),
  rawScript: z.string().trim().min(10, 'Script must be at least 10 characters').max(20000),
  stylePreset: z.string().trim().min(1).max(100).default('dark_documentary'),
  aspectRatio: z.enum(ASPECT_RATIOS).default('9:16'),
  voiceId: z.string().trim().min(1).max(100).default('en-US-AriaNeural'),
  voiceSpeed: z
    .string()
    .trim()
    .regex(/^[+-]\d{1,3}%$/, 'voiceSpeed must be a percentage offset like +5% or -10%')
    .optional()
    .default('+5%'),
  bgmUrl: z.string().url().nullable().optional(),
  bgmVolume: z.number().min(0).max(1).optional().default(0.2),
  brandKitId: objectIdSchema.nullable().optional(),
  characterIds: z.array(objectIdSchema).optional().default([]),
});

export const updateProjectBodySchema = z.object({
  title: z.string().trim().min(2).max(200).optional(),
  rawScript: z.string().trim().min(10).max(20000).optional(),
  stylePreset: z.string().trim().min(1).max(100).optional(),
  aspectRatio: z.enum(ASPECT_RATIOS).optional(),
  voiceId: z.string().trim().min(1).max(100).optional(),
  voiceSpeed: z
    .string()
    .trim()
    .regex(/^[+-]\d{1,3}%$/, 'voiceSpeed must be a percentage offset like +5% or -10%')
    .optional(),
  bgmUrl: z.string().url().nullable().optional(),
  bgmVolume: z.number().min(0).max(1).optional(),
  status: z.enum(PROJECT_STATUSES).optional(),
  brandKitId: objectIdSchema.nullable().optional(),
  characterIds: z.array(objectIdSchema).optional(),
});

export const generateAudioBodySchema = z.object({
  onlyMissing: z.boolean().optional().default(false),
});

export const generateVisualsBodySchema = z.object({
  onlyMissing: z.boolean().optional().default(false),
});

export const updateAudioSettingsBodySchema = z.object({
  bgmUrl: z
    .union([
      z.string().trim().url(),
      z.string().trim().regex(/^\/(storage|api)\/.+/),
      z.literal(''),
      z.null(),
    ])
    .optional()
    .transform((val) => (val === '' ? null : val)),
  bgmVolume: z.number().min(0).max(1).optional(),
  audioConfig: z
    .object({
      autoTrimSilence: z.boolean().optional(),
      studioVoiceEq: z.boolean().optional(),
    })
    .optional(),
});

export const startAutoPilotBodySchema = z.object({
  macroId: z.enum(AUTO_PILOT_MACRO_IDS).nullable().optional().default('VIRAL_SHORTS'),
  stopBeforePublish: z.boolean().optional().default(true),
  targetPlatforms: z.array(z.enum(PUBLISH_PLATFORMS)).optional().default([]),
  scheduledAt: z.string().datetime().nullable().optional().default(null),
});

export const generateThumbnailBodySchema = z.object({
  sceneId: objectIdSchema.optional(),
  headlineText: z.string().trim().min(1).max(80).optional(),
  badgeText: z.string().trim().max(24).optional(),
});

export type CreateProjectBody = z.infer<typeof createProjectBodySchema>;
export type UpdateProjectBody = z.infer<typeof updateProjectBodySchema>;
export type GenerateAudioBody = z.infer<typeof generateAudioBodySchema>;
export type GenerateVisualsBody = z.infer<typeof generateVisualsBodySchema>;
export type UpdateAudioSettingsBody = z.infer<typeof updateAudioSettingsBodySchema>;
export type StartAutoPilotBody = z.infer<typeof startAutoPilotBodySchema>;
export type GenerateThumbnailBody = z.infer<typeof generateThumbnailBodySchema>;
