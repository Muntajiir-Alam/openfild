import { Router } from 'express';
import { validateRequest } from '../../shared/middleware/validate';
import { asyncHandler } from '../../shared/utils/http';
import * as jobController from './job.controller';

const router = Router();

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

export const jobRoutes = router;
