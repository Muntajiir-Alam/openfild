import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import { RedisStore } from 'rate-limit-redis';
import { getSharedRedisClient } from '../../config/redis';
import { validateRequest } from '../../shared/middleware/validate';
import { asyncHandler } from '../../shared/utils/http';
import * as authController from './auth.controller';
import { requireAuth } from './auth.middleware';
import { loginBodySchema, registerBodySchema } from './auth.schema';

const router = Router();

const authRateLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  store: new RedisStore({
    prefix: 'rl:auth:',
    sendCommand: (...args: string[]) => {
      const [command, ...rest] = args;
      return getSharedRedisClient().call(command, ...rest) as Promise<number | string>;
    },
  }),
  handler: (_req, res) => {
    res.status(429).json({
      success: false,
      error: {
        code: 'RATE_LIMITED',
        message:
          'Too many authentication attempts. Please wait 15 minutes and try again.',
      },
    });
  },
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
