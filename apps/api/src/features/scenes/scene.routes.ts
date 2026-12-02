import { Router } from 'express';
import multer from 'multer';
import path from 'path';
import { requireAuth } from '../auth/auth.middleware';
import { validateRequest } from '../../shared/middleware/validate';
import { asyncHandler } from '../../shared/utils/http';
import * as sceneController from './scene.controller';
import {
  assignMediaBodySchema,
  crawlVideoBodySchema,
  createSceneBodySchema,
  generateTakesBodySchema,
  projectScenesParamsSchema,
  regenerateVisualBodySchema,
  reorderScenesBodySchema,
  sceneIdParamsSchema,
  selectTakeBodySchema,
  takeParamsSchema,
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

const audioUpload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 25 * 1024 * 1024, // 25MB max for custom scene voiceovers
  },
  fileFilter: (_req, file, cb) => {
    const allowedMimes = [
      'audio/mpeg',
      'audio/mp3',
      'audio/wav',
      'audio/x-wav',
      'audio/mp4',
      'audio/m4a',
      'audio/ogg',
      'audio/webm',
    ];
    const allowedExts = ['.mp3', '.wav', '.m4a', '.ogg', '.webm'];
    const ext = path.extname(file.originalname || '').toLowerCase();
    if (allowedMimes.includes(file.mimetype.toLowerCase()) || allowedExts.includes(ext)) {
      cb(null, true);
    } else {
      cb(new Error('Only .mp3, .wav, .m4a, .ogg, and .webm audio files are supported'));
    }
  },
});

const router = Router();

router.use(requireAuth);

router.get('/crawl-videos', asyncHandler(sceneController.crawlVideosSearch));

router.get(
  '/project/:projectId',
  validateRequest({ params: projectScenesParamsSchema }),
  asyncHandler(sceneController.listProjectScenes),
);

router.post(
  '/project/:projectId',
  validateRequest({ params: projectScenesParamsSchema, body: createSceneBodySchema }),
  asyncHandler(sceneController.createScene),
);

router.patch(
  '/project/:projectId/reorder',
  validateRequest({ params: projectScenesParamsSchema, body: reorderScenesBodySchema }),
  asyncHandler(sceneController.reorderScenes),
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

router.delete(
  '/:id',
  validateRequest({ params: sceneIdParamsSchema }),
  asyncHandler(sceneController.deleteScene),
);

router.post(
  '/:id/duplicate',
  validateRequest({ params: sceneIdParamsSchema }),
  asyncHandler(sceneController.duplicateScene),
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

router.delete(
  '/:id/takes/:takeId',
  validateRequest({ params: takeParamsSchema }),
  asyncHandler(sceneController.deleteSceneTake),
);

router.post(
  '/:id/attach-media',
  validateRequest({ params: sceneIdParamsSchema }),
  mediaUpload.single('file'),
  asyncHandler(sceneController.attachMedia),
);

router.patch(
  '/:id/assign-media',
  validateRequest({ params: sceneIdParamsSchema, body: assignMediaBodySchema }),
  asyncHandler(sceneController.assignMedia),
);

router.post(
  '/:id/attach-audio',
  validateRequest({ params: sceneIdParamsSchema }),
  audioUpload.single('file'),
  asyncHandler(sceneController.attachAudio),
);

router.post(
  '/:id/crawl-video',
  validateRequest({ params: sceneIdParamsSchema, body: crawlVideoBodySchema }),
  asyncHandler(sceneController.crawlSceneVideo),
);

export const sceneRoutes = router;
