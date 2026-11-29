import { Request, Response } from 'express';
import { sendSuccess } from '../../shared/utils/http';
import { CreatePublishLogBody, PublishProjectBody } from './publish.schema';
import * as publishService from './publish.service';

export async function listProjectPublishLogs(req: Request, res: Response): Promise<void> {
  const projectId = (req.params.projectId ?? req.params.id) as string;
  const logs = await publishService.listPublishLogsByProject(projectId);
  sendSuccess(res, logs);
}

export async function createPublishLog(req: Request, res: Response): Promise<void> {
  const log = await publishService.createPublishLog(req.body as CreatePublishLogBody);
  sendSuccess(res, log, 201);
}

export async function publishProject(req: Request, res: Response): Promise<void> {
  const logs = await publishService.publishProject(
    req.params.id as string,
    req.body as PublishProjectBody,
  );
  sendSuccess(res, logs, 202);
}

export async function retryPublishLog(req: Request, res: Response): Promise<void> {
  const log = await publishService.retryPublishLog(req.params.logId as string);
  sendSuccess(res, log, 202);
}
