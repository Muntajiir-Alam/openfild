import {
  ASPECT_RATIOS,
  AUTO_PILOT_MACRO_IDS,
  PUBLISH_PLATFORMS,
} from '@studio/shared-types';
import { z } from 'zod';
import { objectIdSchema } from '../../shared/utils/http';

export const batchIdParamsSchema = z.object({
  id: objectIdSchema,
});

export const createBatchBodySchema = z.object({
  name: z.string().trim().min(2, 'Series name must be at least 2 characters').max(150),
  items: z
    .array(
      z.object({
        title: z.string().trim().min(2).max(200),
        rawScript: z.string().trim().min(10).max(20000),
      }),
    )
    .min(1, 'Provide at least 1 script item')
    .max(30, 'Maximum 30 scripts per batch'),
  brandKitId: objectIdSchema.nullable().optional().default(null),
  stylePreset: z.string().trim().min(1).max(100).default('dark_documentary'),
  aspectRatio: z.enum(ASPECT_RATIOS).default('9:16'),
  voiceId: z.string().trim().min(1).max(100).optional(),
  macroId: z.enum(AUTO_PILOT_MACRO_IDS).nullable().optional().default('VIRAL_SHORTS'),
  scheduleConfig: z.object({
    startDate: z.string().datetime(),
    intervalHours: z.number().min(1).max(720).default(24),
    targetPlatforms: z.array(z.enum(PUBLISH_PLATFORMS)).default([]),
    stopBeforePublish: z.boolean().default(true),
  }),
});

export type CreateBatchBody = z.infer<typeof createBatchBodySchema>;
