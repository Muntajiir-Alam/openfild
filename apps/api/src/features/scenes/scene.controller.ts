import { AspectRatio } from '@studio/shared-types';
import { Response } from 'express';
import { sendSuccess } from '../../shared/utils/http';
import { AuthenticatedRequest, requireAuthUserId } from '../auth/auth.middleware';
import { searchFreeStockVideos } from '../pipeline/videoCrawler.service';
import {
  AssignMediaBody,
  CrawlVideoBody,
  CreateSceneBody,
  GenerateTakesBody,
  RegenerateVisualBody,
  ReorderScenesBody,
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

export async function createScene(req: AuthenticatedRequest, res: Response): Promise<void> {
  const userId = requireAuthUserId(req);
  const scene = await sceneService.createScene(
    req.params.projectId as string,
    req.body as CreateSceneBody,
    userId,
  );
  sendSuccess(res, scene, 201);
}

export async function duplicateScene(
  req: AuthenticatedRequest,
  res: Response,
): Promise<void> {
  const userId = requireAuthUserId(req);
  const scene = await sceneService.duplicateScene(req.params.id as string, userId);
  sendSuccess(res, scene, 201);
}

export async function deleteScene(req: AuthenticatedRequest, res: Response): Promise<void> {
  const userId = requireAuthUserId(req);
  const result = await sceneService.deleteScene(req.params.id as string, userId);
  sendSuccess(res, result);
}

export async function reorderScenes(
  req: AuthenticatedRequest,
  res: Response,
): Promise<void> {
  const userId = requireAuthUserId(req);
  const scenes = await sceneService.reorderProjectScenes(
    req.params.projectId as string,
    req.body as ReorderScenesBody,
    userId,
  );
  sendSuccess(res, scenes);
}

export async function deleteSceneTake(
  req: AuthenticatedRequest,
  res: Response,
): Promise<void> {
  const userId = requireAuthUserId(req);
  const scene = await sceneService.deleteSceneTake(
    req.params.id as string,
    req.params.takeId as string,
    userId,
  );
  sendSuccess(res, scene);
}

export async function assignMedia(req: AuthenticatedRequest, res: Response): Promise<void> {
  const userId = requireAuthUserId(req);
  const scene = await sceneService.assignMediaToScene(
    req.params.id as string,
    req.body as AssignMediaBody,
    userId,
  );
  sendSuccess(res, scene);
}

export async function attachAudio(req: AuthenticatedRequest, res: Response): Promise<void> {
  const userId = requireAuthUserId(req);
  const scene = await sceneService.attachAudioToScene(
    req.params.id as string,
    req.file,
    userId,
  );
  sendSuccess(res, scene);
}

export async function crawlVideosSearch(
  req: AuthenticatedRequest,
  res: Response,
): Promise<void> {
  requireAuthUserId(req);
  const query = typeof req.query.q === 'string' ? req.query.q : 'cinematic nature';
  const aspectRatio: AspectRatio =
    req.query.aspectRatio === '16:9' ? '16:9' : '9:16';
  const results = await searchFreeStockVideos({ query, aspectRatio, limit: 10 });
  sendSuccess(res, results);
}

export async function crawlSceneVideo(
  req: AuthenticatedRequest,
  res: Response,
): Promise<void> {
  const userId = requireAuthUserId(req);
  const scene = await sceneService.crawlAndAttachVideoToScene(
    req.params.id as string,
    (req.body as CrawlVideoBody | undefined) ?? { mode: 'crawl', durationSec: 5 },
    userId,
  );
  sendSuccess(res, scene);
}
