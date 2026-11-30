import { AuthResponseDTO } from '@studio/shared-types';
import { Response } from 'express';
import { sendSuccess } from '../../shared/utils/http';
import { AuthenticatedRequest } from './auth.middleware';
import * as authService from './auth.service';

export async function register(req: AuthenticatedRequest, res: Response): Promise<void> {
  const { user } = await authService.registerUser(req.body);
  const payload: AuthResponseDTO = { user };
  sendSuccess(res, payload, 201);
}

export async function login(req: AuthenticatedRequest, res: Response): Promise<void> {
  const { token, user } = await authService.loginUser(req.body);
  res.cookie(authService.AUTH_COOKIE_NAME, token, authService.getAuthCookieOptions());
  const payload: AuthResponseDTO = { user };
  sendSuccess(res, payload, 200);
}

export async function me(req: AuthenticatedRequest, res: Response): Promise<void> {
  if (!req.authUser) {
    res.status(401).json({
      success: false,
      error: {
        code: 'UNAUTHORIZED',
        message: 'Authentication required',
      },
    });
    return;
  }
  sendSuccess(res, req.authUser, 200);
}

export async function logout(_req: AuthenticatedRequest, res: Response): Promise<void> {
  res.clearCookie(authService.AUTH_COOKIE_NAME, authService.getClearAuthCookieOptions());
  sendSuccess(res, { loggedOut: true }, 200);
}
