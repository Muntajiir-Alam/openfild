import { AuthUserDTO } from '@studio/shared-types';
import { NextFunction, Request, Response } from 'express';
import { AppError } from '../../shared/middleware/error-handler';
import { getCurrentUser, verifyAuthToken } from './auth.service';

export interface AuthenticatedRequest extends Request {
  authUser?: AuthUserDTO;
}

export function requireAuthUserId(req: AuthenticatedRequest): string {
  if (!req.authUser?.id) {
    throw new AppError('Authentication required', 401, 'UNAUTHORIZED');
  }
  return req.authUser.id;
}

export function extractBearerToken(req: Request): string {
  const authHeader = req.header('authorization')?.trim() ?? '';
  if (!authHeader.toLowerCase().startsWith('bearer ')) {
    return '';
  }
  return authHeader.slice(7).trim();
}

export async function requireAuth(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
): Promise<void> {
  const token = extractBearerToken(req);
  if (!token) {
    res.status(401).json({
      success: false,
      error: {
        code: 'UNAUTHORIZED',
        message: 'Authentication required',
      },
    });
    return;
  }

  const payload = verifyAuthToken(token);
  if (!payload) {
    res.status(401).json({
      success: false,
      error: {
        code: 'INVALID_TOKEN',
        message: 'Session expired or invalid. Please sign in again.',
      },
    });
    return;
  }

  try {
    req.authUser = await getCurrentUser(payload.sub);
    next();
  } catch {
    res.status(401).json({
      success: false,
      error: {
        code: 'UNAUTHORIZED',
        message: 'Session is no longer valid. Please sign in again.',
      },
    });
  }
}

export async function optionalAuth(
  req: AuthenticatedRequest,
  _res: Response,
  next: NextFunction,
): Promise<void> {
  const token = extractBearerToken(req);
  if (!token) {
    next();
    return;
  }

  const payload = verifyAuthToken(token);
  if (!payload) {
    next();
    return;
  }

  try {
    req.authUser = await getCurrentUser(payload.sub);
  } catch {
    // Ignore stale token on optional routes
  }
  next();
}
