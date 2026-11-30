import { Response } from 'express';
import { sendSuccess } from '../../shared/utils/http';
import { AuthenticatedRequest } from './auth.middleware';
import * as authService from './auth.service';

export async function register(req: AuthenticatedRequest, res: Response): Promise<void> {
  const result = await authService.registerUser(req.body);
  sendSuccess(res, result, 201);
}

export async function login(req: AuthenticatedRequest, res: Response): Promise<void> {
  const result = await authService.loginUser(req.body);
  sendSuccess(res, result, 200);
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
  sendSuccess(res, { loggedOut: true }, 200);
}
