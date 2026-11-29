import { PUBLISH_PLATFORMS, YOUTUBE_PRIVACY_STATUSES } from '@studio/shared-types';
import { z } from 'zod';
import { objectIdSchema } from '../../shared/utils/http';

export const projectPublishParamsSchema = z.object({
  projectId: objectIdSchema,
});

export const publishLogIdParamsSchema = z.object({
  logId: objectIdSchema,
});

export const createPublishLogBodySchema = z.object({
  projectId: objectIdSchema,
  platform: z.enum(PUBLISH_PLATFORMS),
  captionTitle: z.string().trim().min(1).max(150),
  description: z.string().trim().max(5000).default(''),
  hashtags: z.array(z.string().trim().min(1)).optional().default([]),
  privacyStatus: z.enum(YOUTUBE_PRIVACY_STATUSES).optional().default('public'),
  scheduledAt: z.string().datetime().nullable().optional(),
});

export const publishProjectBodySchema = z.object({
  platforms: z
    .array(z.enum(PUBLISH_PLATFORMS))
    .min(1, 'Select at least one platform to publish'),
  captionTitle: z.string().trim().min(1, 'Title is required').max(150),
  description: z.string().trim().max(5000).default(''),
  hashtags: z.array(z.string().trim().min(1)).optional().default([]),
  privacyStatus: z.enum(YOUTUBE_PRIVACY_STATUSES).optional().default('public'),
  scheduledAt: z.string().datetime().nullable().optional(),
});

export type CreatePublishLogBody = z.infer<typeof createPublishLogBodySchema>;
export type PublishProjectBody = z.infer<typeof publishProjectBodySchema>;
