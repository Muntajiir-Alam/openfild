import { Router } from 'express';
import { requireAuth } from '../auth/auth.middleware';
import { validateRequest } from '../../shared/middleware/validate';
import { asyncHandler } from '../../shared/utils/http';
import { oauthRoutes } from './oauth.routes';
import * as publishController from './publish.controller';
import {
  createPublishLogBodySchema,
  projectPublishParamsSchema,
  publishLogIdParamsSchema,
} from './publish.schema';

const router = Router();

router.use('/', oauthRoutes);

router.get(
  '/project/:projectId',
  requireAuth,
  validateRequest({ params: projectPublishParamsSchema }),
  asyncHandler(publishController.listProjectPublishLogs),
);

router.post(
  '/',
  requireAuth,
  validateRequest({ body: createPublishLogBodySchema }),
  asyncHandler(publishController.createPublishLog),
);

router.post(
  '/logs/:logId/retry',
  requireAuth,
  validateRequest({ params: publishLogIdParamsSchema }),
  asyncHandler(publishController.retryPublishLog),
);

router.delete(
  '/logs/:logId',
  requireAuth,
  validateRequest({ params: publishLogIdParamsSchema }),
  asyncHandler(publishController.deletePublishLog),
);

export const publishRoutes = router;
