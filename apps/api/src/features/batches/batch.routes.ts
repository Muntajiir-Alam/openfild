import { Router } from 'express';
import { requireAuth } from '../auth/auth.middleware';
import { validateRequest } from '../../shared/middleware/validate';
import { asyncHandler } from '../../shared/utils/http';
import * as batchController from './batch.controller';
import { batchIdParamsSchema, createBatchBodySchema } from './batch.schema';

const router = Router();

router.use(requireAuth);

router.get('/', asyncHandler(batchController.listBatches));

router.post(
  '/',
  validateRequest({ body: createBatchBodySchema }),
  asyncHandler(batchController.createBatch),
);

router.get(
  '/:id',
  validateRequest({ params: batchIdParamsSchema }),
  asyncHandler(batchController.getBatch),
);

router.post(
  '/:id/pause',
  validateRequest({ params: batchIdParamsSchema }),
  asyncHandler(batchController.pauseBatch),
);

router.post(
  '/:id/resume',
  validateRequest({ params: batchIdParamsSchema }),
  asyncHandler(batchController.resumeBatch),
);

router.delete(
  '/:id',
  validateRequest({ params: batchIdParamsSchema }),
  asyncHandler(batchController.deleteBatch),
);

export const batchRoutes = router;
