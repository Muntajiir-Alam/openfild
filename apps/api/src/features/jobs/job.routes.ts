import { Router } from 'express';
import { requireAuth } from '../auth/auth.middleware';
import { validateRequest } from '../../shared/middleware/validate';
import { asyncHandler } from '../../shared/utils/http';
import * as jobController from './job.controller';

const router = Router();

router.use(requireAuth);

router.get(
  '/project/:projectId',
  validateRequest({ params: jobController.projectJobsParamsSchema }),
  asyncHandler(jobController.listProjectJobs),
);

router.get(
  '/:id',
  validateRequest({ params: jobController.jobIdParamsSchema }),
  asyncHandler(jobController.getJob),
);

router.post(
  '/:id/retry',
  validateRequest({ params: jobController.jobIdParamsSchema }),
  asyncHandler(jobController.retryJob),
);

router.delete(
  '/:id',
  validateRequest({ params: jobController.jobIdParamsSchema }),
  asyncHandler(jobController.deleteJob),
);

export const jobRoutes = router;
