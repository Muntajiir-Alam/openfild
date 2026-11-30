import { Response } from 'express';
import { sendSuccess } from '../../shared/utils/http';
import { AuthenticatedRequest, requireAuthUserId } from '../auth/auth.middleware';
import {
  GenerateTakesBody,
  RegenerateVisualBody,
  SelectTakeBody,
  UpdateSceneBody,
} from './scene.schema';
import * as sceneService from './scene.service';

export async function listProjectScenes(
  req: AuthenticatedRequest,
  res: Response,
): Promise<void> {
  const userId = requireAuthUserId(req);
  const scenes = await sceneService.listScenesByProject(
    req.params.projectId as string,
    userId,
  );
  sendSuccess(res, scenes);
}

export async function getScene(req: AuthenticatedRequest, res: Response): Promise<void> {
  const userId = requireAuthUserId(req);
  const scene = await sceneService.getSceneById(req.params.id as string, userId);
  sendSuccess(res, scene);
}

export async function updateScene(req: AuthenticatedRequest, res: Response): Promise<void> {
  const userId = requireAuthUserId(req);
  const result = await sceneService.updateScene(
    req.params.id as string,
    req.body as UpdateSceneBody,
    userId,
  );
  sendSuccess(res, result);
}

export async function regenerateSceneAudio(
  req: AuthenticatedRequest,
  res: Response,
): Promise<void> {
  const userId = requireAuthUserId(req);
  const result = await sceneService.regenerateSceneAudio(req.params.id as string, userId);
  sendSuccess(res, result, 202);
}

export async function regenerateSceneVisual(
  req: AuthenticatedRequest,
  res: Response,
): Promise<void> {
  const userId = requireAuthUserId(req);
  const result = await sceneService.regenerateSceneVisual(
    req.params.id as string,
    (req.body as RegenerateVisualBody | undefined) ?? {},
    userId,
  );
  sendSuccess(res, result, 202);
}

export async function generateSceneTakes(
  req: AuthenticatedRequest,
  res: Response,
): Promise<void> {
  const userId = requireAuthUserId(req);
  const result = await sceneService.generateSceneTakes(
    req.params.id as string,
    req.body as GenerateTakesBody,
    userId,
  );
  sendSuccess(res, result, 202);
}

export async function selectSceneTake(
  req: AuthenticatedRequest,
  res: Response,
): Promise<void> {
  const userId = requireAuthUserId(req);
  const scene = await sceneService.selectSceneTake(
    req.params.id as string,
    req.body as SelectTakeBody,
    userId,
  );
  sendSuccess(res, scene);
}

export async function attachMedia(req: AuthenticatedRequest, res: Response): Promise<void> {
  const userId = requireAuthUserId(req);
  const scene = await sceneService.attachMediaToScene(
    req.params.id as string,
    req.file,
    userId,
  );
  sendSuccess(res, scene);
}
