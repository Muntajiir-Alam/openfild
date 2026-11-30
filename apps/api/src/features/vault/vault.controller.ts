import { Response } from 'express';
import { sendSuccess } from '../../shared/utils/http';
import { AuthenticatedRequest, requireAuthUserId } from '../auth/auth.middleware';
import {
  CreateBrandKitBody,
  CreateCharacterBody,
  CreateIngredientBody,
  UpdateBrandKitBody,
  UpdateCharacterBody,
} from './vault.schema';
import * as vaultService from './vault.service';

export async function listCharacters(
  req: AuthenticatedRequest,
  res: Response,
): Promise<void> {
  const userId = requireAuthUserId(req);
  const data = await vaultService.listCharacters(userId);
  sendSuccess(res, data);
}

export async function createCharacter(
  req: AuthenticatedRequest,
  res: Response,
): Promise<void> {
  const userId = requireAuthUserId(req);
  const data = await vaultService.createCharacter(
    req.body as CreateCharacterBody,
    userId,
  );
  sendSuccess(res, data, 201);
}

export async function updateCharacter(
  req: AuthenticatedRequest,
  res: Response,
): Promise<void> {
  const userId = requireAuthUserId(req);
  const data = await vaultService.updateCharacter(
    req.params.id as string,
    req.body as UpdateCharacterBody,
    userId,
  );
  sendSuccess(res, data);
}

export async function deleteCharacter(
  req: AuthenticatedRequest,
  res: Response,
): Promise<void> {
  const userId = requireAuthUserId(req);
  const data = await vaultService.deleteCharacter(req.params.id as string, userId);
  sendSuccess(res, data);
}

export async function generateCharacterPreview(
  req: AuthenticatedRequest,
  res: Response,
): Promise<void> {
  const userId = requireAuthUserId(req);
  const data = await vaultService.generateCharacterPreview(
    req.params.id as string,
    userId,
  );
  sendSuccess(res, data);
}

export async function listBrandKits(
  req: AuthenticatedRequest,
  res: Response,
): Promise<void> {
  const userId = requireAuthUserId(req);
  const data = await vaultService.listBrandKits(userId);
  sendSuccess(res, data);
}

export async function createBrandKit(
  req: AuthenticatedRequest,
  res: Response,
): Promise<void> {
  const userId = requireAuthUserId(req);
  const data = await vaultService.createBrandKit(
    req.body as CreateBrandKitBody,
    userId,
  );
  sendSuccess(res, data, 201);
}

export async function updateBrandKit(
  req: AuthenticatedRequest,
  res: Response,
): Promise<void> {
  const userId = requireAuthUserId(req);
  const data = await vaultService.updateBrandKit(
    req.params.id as string,
    req.body as UpdateBrandKitBody,
    userId,
  );
  sendSuccess(res, data);
}

export async function deleteBrandKit(
  req: AuthenticatedRequest,
  res: Response,
): Promise<void> {
  const userId = requireAuthUserId(req);
  const data = await vaultService.deleteBrandKit(req.params.id as string, userId);
  sendSuccess(res, data);
}

export async function uploadBrandKitLogo(
  req: AuthenticatedRequest,
  res: Response,
): Promise<void> {
  const userId = requireAuthUserId(req);
  const data = await vaultService.uploadBrandKitLogo(
    req.params.id as string,
    req.file,
    userId,
  );
  sendSuccess(res, data);
}

export async function listIngredients(
  req: AuthenticatedRequest,
  res: Response,
): Promise<void> {
  const userId = requireAuthUserId(req);
  const data = await vaultService.listIngredients(userId);
  sendSuccess(res, data);
}

export async function createIngredient(
  req: AuthenticatedRequest,
  res: Response,
): Promise<void> {
  const userId = requireAuthUserId(req);
  const data = await vaultService.createIngredient(
    req.body as CreateIngredientBody,
    req.file,
    userId,
  );
  sendSuccess(res, data, 201);
}

export async function deleteIngredient(
  req: AuthenticatedRequest,
  res: Response,
): Promise<void> {
  const userId = requireAuthUserId(req);
  const data = await vaultService.deleteIngredient(req.params.id as string, userId);
  sendSuccess(res, data);
}
