import { Router } from 'express';
import { validateRequest } from '../../shared/middleware/validate';
import { asyncHandler } from '../../shared/utils/http';
import * as analyticsController from './analytics.controller';
import { analyticsOverviewQuerySchema } from './analytics.schema';

const router = Router();

router.get(
  '/overview',
  validateRequest({ query: analyticsOverviewQuerySchema }),
  asyncHandler(analyticsController.getOverview),
);

router.post('/sync', asyncHandler(analyticsController.triggerSync));

export const analyticsRoutes = router;
