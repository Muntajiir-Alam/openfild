import { Request, Response } from 'express';
import { sendSuccess } from '../../shared/utils/http';
import { CreateBatchBody } from './batch.schema';
import * as batchService from './batch.service';

export async function listBatches(_req: Request, res: Response): Promise<void> {
  const batches = await batchService.listBatches();
  sendSuccess(res, batches);
}

export async function getBatch(req: Request, res: Response): Promise<void> {
  const batch = await batchService.getBatchById(req.params.id as string);
  sendSuccess(res, batch);
}

export async function createBatch(req: Request, res: Response): Promise<void> {
  const batch = await batchService.createBatch(req.body as CreateBatchBody);
  sendSuccess(res, batch, 201);
}

export async function pauseBatch(req: Request, res: Response): Promise<void> {
  const batch = await batchService.pauseBatch(req.params.id as string);
  sendSuccess(res, batch);
}

export async function resumeBatch(req: Request, res: Response): Promise<void> {
  const batch = await batchService.resumeBatch(req.params.id as string);
  sendSuccess(res, batch);
}
