import { Router } from 'express';
import { createRateLimiter } from '../../shared/middleware/security';
import { validateRequest } from '../../shared/middleware/validate';
import { asyncHandler } from '../../shared/utils/http';
import * as authController from './auth.controller';
import { requireAuth } from './auth.middleware';
import { loginBodySchema, registerBodySchema } from './auth.schema';

const router = Router();

const authRateLimiter = createRateLimiter({
  windowMs: 5 * 60_000,
  maxRequests: 40,
});

router.post(
  '/register',
  authRateLimiter,
  validateRequest({ body: registerBodySchema }),
  asyncHandler(authController.register),
);

router.post(
  '/login',
  authRateLimiter,
  validateRequest({ body: loginBodySchema }),
  asyncHandler(authController.login),
);

router.get('/me', requireAuth, asyncHandler(authController.me));

router.post('/logout', asyncHandler(authController.logout));

export const authRoutes = router;
