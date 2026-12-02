import { Router } from 'express';
import { requireAuth } from '../auth/auth.middleware';
import { validateRequest } from '../../shared/middleware/validate';
import { asyncHandler } from '../../shared/utils/http';
import * as templatesController from './templates.controller';

const router = Router();

router.get('/', asyncHandler(templatesController.listTemplates));
router.get('/:id', asyncHandler(templatesController.getTemplate));

router.post(
  '/',
  requireAuth,
  validateRequest({ body: templatesController.createTemplateBodySchema }),
  asyncHandler(templatesController.createTemplate),
);

router.patch(
  '/:id',
  requireAuth,
  validateRequest({
    params: templatesController.templateIdParamsSchema,
    body: templatesController.updateTemplateBodySchema,
  }),
  asyncHandler(templatesController.updateTemplate),
);

router.delete(
  '/:id',
  requireAuth,
  validateRequest({ params: templatesController.templateIdParamsSchema }),
  asyncHandler(templatesController.deleteTemplate),
);

export const templateRoutes = router;
