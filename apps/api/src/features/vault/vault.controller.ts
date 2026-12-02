import { Response } from 'express';
import { sendSuccess } from '../../shared/utils/http';
import { AuthenticatedRequest, requireAuthUserId } from '../auth/auth.middleware';
import {
  CreateBrandKitBody,
  CreateCharacterBody,
  CreateIngredientBody,
  UpdateBrandKitBody,
  UpdateCharacterBody,
  UpdateIngredientBody,
  UpdateMediaAssetBody,
} from './vault.schema';
import { MEDIA_ASSET_CATEGORIES, MediaAssetCategory } from '@studio/shared-types';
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

export async function updateIngredient(
  req: AuthenticatedRequest,
  res: Response,
): Promise<void> {
  const userId = requireAuthUserId(req);
  const data = await vaultService.updateIngredient(
    req.params.id as string,
    req.body as UpdateIngredientBody,
    userId,
  );
  sendSuccess(res, data);
}

export async function deleteIngredient(
  req: AuthenticatedRequest,
  res: Response,
): Promise<void> {
  const userId = requireAuthUserId(req);
  const data = await vaultService.deleteIngredient(req.params.id as string, userId);
  sendSuccess(res, data);
}

export async function listMediaAssets(
  req: AuthenticatedRequest,
  res: Response,
): Promise<void> {
  const userId = requireAuthUserId(req);
  const rawCat = typeof req.query.category === 'string' ? req.query.category : undefined;
  const category =
    rawCat && (MEDIA_ASSET_CATEGORIES as readonly string[]).includes(rawCat)
      ? (rawCat as MediaAssetCategory)
      : undefined;
  const data = await vaultService.listMediaAssets(userId, category);
  sendSuccess(res, data);
}

export async function uploadMediaAssets(
  req: AuthenticatedRequest,
  res: Response,
): Promise<void> {
  const userId = requireAuthUserId(req);
  const files = (req.files as Express.Multer.File[] | undefined) ?? (req.file ? [req.file] : []);
  const name = typeof req.body?.name === 'string' ? req.body.name : undefined;
  const rawTags = typeof req.body?.tags === 'string' ? req.body.tags : '';
  const tags = rawTags
    .split(',')
    .map((t) => t.trim())
    .filter(Boolean)
    .slice(0, 12);
  const data = await vaultService.uploadMediaAssets(files, userId, name, tags);
  sendSuccess(res, data, 201);
}

export async function updateMediaAsset(
  req: AuthenticatedRequest,
  res: Response,
): Promise<void> {
  const userId = requireAuthUserId(req);
  const data = await vaultService.updateMediaAsset(
    req.params.id as string,
    req.body as UpdateMediaAssetBody,
    userId,
  );
  sendSuccess(res, data);
}

export async function deleteMediaAsset(
  req: AuthenticatedRequest,
  res: Response,
): Promise<void> {
  const userId = requireAuthUserId(req);
  const data = await vaultService.deleteMediaAsset(req.params.id as string, userId);
  sendSuccess(res, data);
}
