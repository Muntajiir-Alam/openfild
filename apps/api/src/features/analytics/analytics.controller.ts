import { Response } from 'express';
import { sendSuccess } from '../../shared/utils/http';
import { AuthenticatedRequest, requireAuthUserId } from '../auth/auth.middleware';
import { AnalyticsOverviewQuery } from './analytics.schema';
import * as analyticsService from './analytics.service';

export async function getOverview(
  req: AuthenticatedRequest,
  res: Response,
): Promise<void> {
  const userId = requireAuthUserId(req);
  const { range } = req.query as unknown as AnalyticsOverviewQuery;
  const overview = await analyticsService.getAnalyticsOverview(range ?? '7d', userId);
  sendSuccess(res, overview);
}

export async function triggerSync(
  req: AuthenticatedRequest,
  res: Response,
): Promise<void> {
  requireAuthUserId(req);
  const result = await analyticsService.triggerManualAnalyticsSync();
  sendSuccess(res, result, 202);
}
