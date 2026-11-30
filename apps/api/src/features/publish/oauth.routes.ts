import { Router } from 'express';
import { z } from 'zod';
import { requireAuth } from '../auth/auth.middleware';
import { validateRequest } from '../../shared/middleware/validate';
import { asyncHandler, objectIdSchema } from '../../shared/utils/http';
import * as oauthController from './oauth.controller';

const router = Router();

const accountIdParamsSchema = z.object({
  id: objectIdSchema,
});

router.get('/auth/youtube', asyncHandler(oauthController.startYouTubeAuth));
router.get('/auth/youtube/callback', asyncHandler(oauthController.handleYouTubeCallback));

router.get('/auth/meta', asyncHandler(oauthController.startMetaAuth));
router.get('/auth/meta/callback', asyncHandler(oauthController.handleMetaCallback));

router.get('/accounts', requireAuth, asyncHandler(oauthController.listConnectedAccounts));
router.delete(
  '/accounts/:id',
  requireAuth,
  validateRequest({ params: accountIdParamsSchema }),
  asyncHandler(oauthController.disconnectAccount),
);

export const oauthRoutes = router;
