import { Router } from 'express';
import multer from 'multer';
import { requireAuth } from '../auth/auth.middleware';
import { validateRequest } from '../../shared/middleware/validate';
import { asyncHandler } from '../../shared/utils/http';
import * as vaultController from './vault.controller';
import {
  createBrandKitBodySchema,
  createCharacterBodySchema,
  createIngredientBodySchema,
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

const ingredientUpload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 10 * 1024 * 1024, // 10MB max
  },
  fileFilter: (_req, file, cb) => {
    const allowed = ['image/png', 'image/jpeg', 'image/jpg', 'image/webp'];
    if (allowed.includes(file.mimetype)) {
      cb(null, true);
    } else {
      cb(new Error('Only PNG, JPG, and WebP images are allowed for ingredients'));
    }
  },
});

const router = Router();

router.use(requireAuth);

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

// Ingredients (Visual Reference Vault)
router.get('/ingredients', asyncHandler(vaultController.listIngredients));
router.post(
  '/ingredients',
  ingredientUpload.single('file'),
  validateRequest({ body: createIngredientBodySchema }),
  asyncHandler(vaultController.createIngredient),
);
router.delete(
  '/ingredients/:id',
  validateRequest({ params: vaultIdParamsSchema }),
  asyncHandler(vaultController.deleteIngredient),
);

export const vaultRoutes = router;
