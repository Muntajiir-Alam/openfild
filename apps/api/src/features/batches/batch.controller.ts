import { Response } from 'express';
import { sendSuccess } from '../../shared/utils/http';
import { AuthenticatedRequest, requireAuthUserId } from '../auth/auth.middleware';
import { CreateBatchBody } from './batch.schema';
import * as batchService from './batch.service';

export async function listBatches(req: AuthenticatedRequest, res: Response): Promise<void> {
  const userId = requireAuthUserId(req);
  const batches = await batchService.listBatches(userId);
  sendSuccess(res, batches);
}

export async function getBatch(req: AuthenticatedRequest, res: Response): Promise<void> {
  const userId = requireAuthUserId(req);
  const batch = await batchService.getBatchById(req.params.id as string, userId);
  sendSuccess(res, batch);
}

export async function createBatch(req: AuthenticatedRequest, res: Response): Promise<void> {
  const userId = requireAuthUserId(req);
  const batch = await batchService.createBatch(req.body as CreateBatchBody, userId);
  sendSuccess(res, batch, 201);
}

export async function pauseBatch(req: AuthenticatedRequest, res: Response): Promise<void> {
  const userId = requireAuthUserId(req);
  const batch = await batchService.pauseBatch(req.params.id as string, userId);
  sendSuccess(res, batch);
}

export async function resumeBatch(req: AuthenticatedRequest, res: Response): Promise<void> {
  const userId = requireAuthUserId(req);
  const batch = await batchService.resumeBatch(req.params.id as string, userId);
  sendSuccess(res, batch);
}

export async function deleteBatch(req: AuthenticatedRequest, res: Response): Promise<void> {
  const userId = requireAuthUserId(req);
  const result = await batchService.deleteBatch(req.params.id as string, userId);
  sendSuccess(res, result);
}
