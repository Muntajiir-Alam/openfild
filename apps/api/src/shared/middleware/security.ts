import crypto from 'crypto';
import { NextFunction, Request, Response } from 'express';
import { env } from '../../config/env';

interface RateBucket {
  count: number;
  resetAt: number;
}

const buckets = new Map<string, RateBucket>();

/**
 * Lightweight zero-dependency sliding-window rate limiter for /api routes.
 */
export function createRateLimiter(options?: { windowMs?: number; maxRequests?: number }) {
  const windowMs = options?.windowMs ?? 60_000;
  const maxRequests = options?.maxRequests ?? 180;

  return (req: Request, res: Response, next: NextFunction): void => {
    const ip = req.ip || req.socket.remoteAddress || 'unknown';
    const now = Date.now();
    const bucket = buckets.get(ip);

    if (!bucket || now >= bucket.resetAt) {
      buckets.set(ip, { count: 1, resetAt: now + windowMs });
      // Prevent unbounded map growth
      if (buckets.size > 5000) {
        for (const [key, entry] of buckets.entries()) {
          if (now >= entry.resetAt) buckets.delete(key);
        }
      }
      next();
      return;
    }

    bucket.count += 1;
    if (bucket.count > maxRequests) {
      const retryAfterSec = Math.max(1, Math.ceil((bucket.resetAt - now) / 1000));
      res.setHeader('Retry-After', String(retryAfterSec));
      res.status(429).json({
        success: false,
        error: {
          code: 'RATE_LIMITED',
          message: `Too many requests. Please retry after ${retryAfterSec}s.`,
        },
      });
      return;
    }

    next();
  };
}

/**
 * Optional API key middleware: enforced only when API_AUTH_KEY is set in .env.
 * Browser OAuth callback endpoints are exempted so external redirects succeed.
 */
export function optionalApiKeyAuth(
  req: Request,
  res: Response,
  next: NextFunction,
): void {
  const configuredKey = env.API_AUTH_KEY?.trim();
  if (!configuredKey) {
    next();
    return;
  }

  if (req.path.startsWith('/auth/') || (req.path.includes('/auth/') && req.path.endsWith('/callback'))) {
    next();
    return;
  }

  const headerKey = req.header('x-api-key')?.trim() ?? '';
  const authHeader = req.header('authorization')?.trim() ?? '';
  const bearerKey = authHeader.toLowerCase().startsWith('bearer ')
    ? authHeader.slice(7).trim()
    : '';

  const provided = headerKey || bearerKey;
  if (!provided) {
    res.status(401).json({
      success: false,
      error: {
        code: 'UNAUTHORIZED',
        message: 'Missing API key',
      },
    });
    return;
  }

  const a = Buffer.from(provided);
  const b = Buffer.from(configuredKey);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
    res.status(401).json({
      success: false,
      error: {
        code: 'UNAUTHORIZED',
        message: 'Invalid API key',
      },
    });
    return;
  }

  next();
}
