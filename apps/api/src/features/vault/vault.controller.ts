import { Request, Response } from 'express';
import { sendSuccess } from '../../shared/utils/http';
import {
  CreateBrandKitBody,
  CreateCharacterBody,
  CreateIngredientBody,
  UpdateBrandKitBody,
  UpdateCharacterBody,
} from './vault.schema';
import * as vaultService from './vault.service';

export async function listCharacters(_req: Request, res: Response): Promise<void> {
  const data = await vaultService.listCharacters();
  sendSuccess(res, data);
}

export async function createCharacter(req: Request, res: Response): Promise<void> {
  const data = await vaultService.createCharacter(req.body as CreateCharacterBody);
  sendSuccess(res, data, 201);
}

export async function updateCharacter(req: Request, res: Response): Promise<void> {
  const data = await vaultService.updateCharacter(
    req.params.id as string,
    req.body as UpdateCharacterBody,
  );
  sendSuccess(res, data);
}

export async function deleteCharacter(req: Request, res: Response): Promise<void> {
  const data = await vaultService.deleteCharacter(req.params.id as string);
  sendSuccess(res, data);
}

export async function generateCharacterPreview(
  req: Request,
  res: Response,
): Promise<void> {
  const data = await vaultService.generateCharacterPreview(req.params.id as string);
  sendSuccess(res, data);
}

export async function listBrandKits(_req: Request, res: Response): Promise<void> {
  const data = await vaultService.listBrandKits();
  sendSuccess(res, data);
}

export async function createBrandKit(req: Request, res: Response): Promise<void> {
  const data = await vaultService.createBrandKit(req.body as CreateBrandKitBody);
  sendSuccess(res, data, 201);
}

export async function updateBrandKit(req: Request, res: Response): Promise<void> {
  const data = await vaultService.updateBrandKit(
    req.params.id as string,
    req.body as UpdateBrandKitBody,
  );
  sendSuccess(res, data);
}

export async function deleteBrandKit(req: Request, res: Response): Promise<void> {
  const data = await vaultService.deleteBrandKit(req.params.id as string);
  sendSuccess(res, data);
}

export async function uploadBrandKitLogo(req: Request, res: Response): Promise<void> {
  const data = await vaultService.uploadBrandKitLogo(
    req.params.id as string,
    req.file,
  );
  sendSuccess(res, data);
}

export async function listIngredients(_req: Request, res: Response): Promise<void> {
  const data = await vaultService.listIngredients();
  sendSuccess(res, data);
}

export async function createIngredient(req: Request, res: Response): Promise<void> {
  const data = await vaultService.createIngredient(
    req.body as CreateIngredientBody,
    req.file,
  );
  sendSuccess(res, data, 201);
}

export async function deleteIngredient(req: Request, res: Response): Promise<void> {
  const data = await vaultService.deleteIngredient(req.params.id as string);
  sendSuccess(res, data);
}
