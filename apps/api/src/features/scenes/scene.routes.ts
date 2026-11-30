import { Router } from 'express';
import multer from 'multer';
import path from 'path';
import { requireAuth } from '../auth/auth.middleware';
import { validateRequest } from '../../shared/middleware/validate';
import { asyncHandler } from '../../shared/utils/http';
import * as sceneController from './scene.controller';
import {
  generateTakesBodySchema,
  projectScenesParamsSchema,
  regenerateVisualBodySchema,
  sceneIdParamsSchema,
  selectTakeBodySchema,
  updateSceneBodySchema,
} from './scene.schema';

const mediaUpload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 100 * 1024 * 1024, // 100MB max for hybrid Flow/MP4 clips
  },
  fileFilter: (_req, file, cb) => {
    const allowedMimes = [
      'image/png',
      'image/jpeg',
      'image/jpg',
      'image/webp',
      'video/mp4',
      'video/webm',
    ];
    const allowedExts = ['.png', '.jpg', '.jpeg', '.webp', '.mp4', '.webm'];
    const ext = path.extname(file.originalname || '').toLowerCase();
    if (allowedMimes.includes(file.mimetype.toLowerCase()) || allowedExts.includes(ext)) {
      cb(null, true);
    } else {
      cb(new Error('Only .png, .jpg, .webp, .mp4, and .webm files are supported'));
    }
  },
});

const router = Router();

router.use(requireAuth);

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

router.post(
  '/:id/generate-takes',
  validateRequest({ params: sceneIdParamsSchema, body: generateTakesBodySchema }),
  asyncHandler(sceneController.generateSceneTakes),
);

router.patch(
  '/:id/select-take',
  validateRequest({ params: sceneIdParamsSchema, body: selectTakeBodySchema }),
  asyncHandler(sceneController.selectSceneTake),
);

router.post(
  '/:id/attach-media',
  validateRequest({ params: sceneIdParamsSchema }),
  mediaUpload.single('file'),
  asyncHandler(sceneController.attachMedia),
);

export const sceneRoutes = router;
