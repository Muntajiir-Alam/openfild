import { Request, Response } from 'express';
import { sendSuccess } from '../../shared/utils/http';
import { RegenerateVisualBody, UpdateSceneBody } from './scene.schema';
import * as sceneService from './scene.service';

export async function listProjectScenes(req: Request, res: Response): Promise<void> {
  const scenes = await sceneService.listScenesByProject(req.params.projectId as string);
  sendSuccess(res, scenes);
}

export async function getScene(req: Request, res: Response): Promise<void> {
  const scene = await sceneService.getSceneById(req.params.id as string);
  sendSuccess(res, scene);
}

export async function updateScene(req: Request, res: Response): Promise<void> {
  const result = await sceneService.updateScene(
    req.params.id as string,
    req.body as UpdateSceneBody,
  );
  sendSuccess(res, result);
}

export async function regenerateSceneAudio(req: Request, res: Response): Promise<void> {
  const result = await sceneService.regenerateSceneAudio(req.params.id as string);
  sendSuccess(res, result, 202);
}

export async function regenerateSceneVisual(req: Request, res: Response): Promise<void> {
  const result = await sceneService.regenerateSceneVisual(
    req.params.id as string,
    (req.body as RegenerateVisualBody | undefined) ?? {},
  );
  sendSuccess(res, result, 202);
}
