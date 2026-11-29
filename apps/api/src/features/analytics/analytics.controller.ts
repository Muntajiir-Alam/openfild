import { Request, Response } from 'express';
import { sendSuccess } from '../../shared/utils/http';
import { AnalyticsOverviewQuery } from './analytics.schema';
import * as analyticsService from './analytics.service';

export async function getOverview(req: Request, res: Response): Promise<void> {
  const { range } = req.query as unknown as AnalyticsOverviewQuery;
  const overview = await analyticsService.getAnalyticsOverview(range ?? '7d');
  sendSuccess(res, overview);
}

export async function triggerSync(_req: Request, res: Response): Promise<void> {
  const result = await analyticsService.triggerManualAnalyticsSync();
  sendSuccess(res, result, 202);
}
