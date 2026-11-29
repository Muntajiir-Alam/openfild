import { ANALYTICS_RANGES } from '@studio/shared-types';
import { z } from 'zod';

export const analyticsOverviewQuerySchema = z.object({
  range: z.enum(ANALYTICS_RANGES).optional().default('7d'),
});

export type AnalyticsOverviewQuery = z.infer<typeof analyticsOverviewQuerySchema>;
