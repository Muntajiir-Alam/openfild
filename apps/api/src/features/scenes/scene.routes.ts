import { Router } from 'express';
import { validateRequest } from '../../shared/middleware/validate';
import { asyncHandler } from '../../shared/utils/http';
import * as sceneController from './scene.controller';
import {
  projectScenesParamsSchema,
  regenerateVisualBodySchema,
  sceneIdParamsSchema,
  updateSceneBodySchema,
} from './scene.schema';

const router = Router();

router.get(
  '/project/:projectId',
  validateRequest({ params: projectScenesParamsSchema }),
  asyncHandler(sceneController.listProjectScenes),
);

router.get(
  '/:id',
  validateRequest({ params: sceneIdParamsSchema }),
  asyncHandler(sceneController.getScene),
);

router.patch(
  '/:id',
  validateRequest({ params: sceneIdParamsSchema, body: updateSceneBodySchema }),
  asyncHandler(sceneController.updateScene),
);

router.post(
  '/:id/regenerate-audio',
  validateRequest({ params: sceneIdParamsSchema }),
  asyncHandler(sceneController.regenerateSceneAudio),
);

router.post(
  '/:id/regenerate-visual',
  validateRequest({ params: sceneIdParamsSchema, body: regenerateVisualBodySchema }),
  asyncHandler(sceneController.regenerateSceneVisual),
);

export const sceneRoutes = router;
