import { Response } from 'express';
import { sendSuccess } from '../../shared/utils/http';
import { AuthenticatedRequest, requireAuthUserId } from '../auth/auth.middleware';
import { CreatePublishLogBody, PublishProjectBody } from './publish.schema';
import * as publishService from './publish.service';

export async function listProjectPublishLogs(
  req: AuthenticatedRequest,
  res: Response,
): Promise<void> {
  const userId = requireAuthUserId(req);
  const projectId = (req.params.projectId ?? req.params.id) as string;
  const logs = await publishService.listPublishLogsByProject(projectId, userId);
  sendSuccess(res, logs);
}

export async function createPublishLog(
  req: AuthenticatedRequest,
  res: Response,
): Promise<void> {
  const userId = requireAuthUserId(req);
  const log = await publishService.createPublishLog(
    req.body as CreatePublishLogBody,
    userId,
  );
  sendSuccess(res, log, 201);
}

export async function publishProject(
  req: AuthenticatedRequest,
  res: Response,
): Promise<void> {
  const userId = requireAuthUserId(req);
  const logs = await publishService.publishProject(
    req.params.id as string,
    req.body as PublishProjectBody,
    userId,
  );
  sendSuccess(res, logs, 202);
}

export async function retryPublishLog(
  req: AuthenticatedRequest,
  res: Response,
): Promise<void> {
  const userId = requireAuthUserId(req);
  const log = await publishService.retryPublishLog(
    req.params.logId as string,
    userId,
  );
  sendSuccess(res, log, 202);
}

export async function deletePublishLog(
  req: AuthenticatedRequest,
  res: Response,
): Promise<void> {
  const userId = requireAuthUserId(req);
  const result = await publishService.deletePublishLog(
    req.params.logId as string,
    userId,
  );
  sendSuccess(res, result);
}
