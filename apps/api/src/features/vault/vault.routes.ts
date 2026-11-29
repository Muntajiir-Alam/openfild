import { Router } from 'express';
import multer from 'multer';
import { validateRequest } from '../../shared/middleware/validate';
import { asyncHandler } from '../../shared/utils/http';
import * as vaultController from './vault.controller';
import {
  createBrandKitBodySchema,
  createCharacterBodySchema,
  updateBrandKitBodySchema,
  updateCharacterBodySchema,
  vaultIdParamsSchema,
} from './vault.schema';

const logoUpload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 2 * 1024 * 1024, // 2MB max
  },
  fileFilter: (_req, file, cb) => {
    if (file.mimetype === 'image/png' || file.mimetype === 'image/webp') {
      cb(null, true);
    } else {
      cb(new Error('Only PNG and WebP logos are allowed'));
    }
  },
});

const router = Router();

// Characters
router.get('/characters', asyncHandler(vaultController.listCharacters));
router.post(
  '/characters',
  validateRequest({ body: createCharacterBodySchema }),
  asyncHandler(vaultController.createCharacter),
);
router.patch(
  '/characters/:id',
  validateRequest({ params: vaultIdParamsSchema, body: updateCharacterBodySchema }),
  asyncHandler(vaultController.updateCharacter),
);
router.delete(
  '/characters/:id',
  validateRequest({ params: vaultIdParamsSchema }),
  asyncHandler(vaultController.deleteCharacter),
);
router.post(
  '/characters/:id/generate-preview',
  validateRequest({ params: vaultIdParamsSchema }),
  asyncHandler(vaultController.generateCharacterPreview),
);

// Brand Kits
router.get('/brand-kits', asyncHandler(vaultController.listBrandKits));
router.post(
  '/brand-kits',
  validateRequest({ body: createBrandKitBodySchema }),
  asyncHandler(vaultController.createBrandKit),
);
router.patch(
  '/brand-kits/:id',
  validateRequest({ params: vaultIdParamsSchema, body: updateBrandKitBodySchema }),
  asyncHandler(vaultController.updateBrandKit),
);
router.delete(
  '/brand-kits/:id',
  validateRequest({ params: vaultIdParamsSchema }),
  asyncHandler(vaultController.deleteBrandKit),
);
router.post(
  '/brand-kits/:id/logo',
  validateRequest({ params: vaultIdParamsSchema }),
  logoUpload.single('logo'),
  asyncHandler(vaultController.uploadBrandKitLogo),
);

export const vaultRoutes = router;
