import { Router } from 'express';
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
  validateRequest({ params: projectPublishParamsSchema }),
  asyncHandler(publishController.listProjectPublishLogs),
);

router.post(
  '/',
  validateRequest({ body: createPublishLogBodySchema }),
  asyncHandler(publishController.createPublishLog),
);

router.post(
  '/logs/:logId/retry',
  validateRequest({ params: publishLogIdParamsSchema }),
  asyncHandler(publishController.retryPublishLog),
);

export const publishRoutes = router;
