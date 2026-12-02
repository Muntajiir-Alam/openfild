import { Response } from 'express';
import { z } from 'zod';
import { objectIdSchema, sendSuccess } from '../../shared/utils/http';
import { AuthenticatedRequest, requireAuthUserId } from '../auth/auth.middleware';
import * as jobService from './job.service';

export const projectJobsParamsSchema = z.object({
  projectId: objectIdSchema,
});

export const jobIdParamsSchema = z.object({
  id: objectIdSchema,
});

export async function listProjectJobs(
  req: AuthenticatedRequest,
  res: Response,
): Promise<void> {
  const userId = requireAuthUserId(req);
  const jobs = await jobService.listJobsByProject(req.params.projectId as string, userId);
  sendSuccess(res, jobs);
}

export async function getJob(req: AuthenticatedRequest, res: Response): Promise<void> {
  const userId = requireAuthUserId(req);
  const job = await jobService.getJobById(req.params.id as string, userId);
  sendSuccess(res, job);
}

export async function retryJob(req: AuthenticatedRequest, res: Response): Promise<void> {
  const userId = requireAuthUserId(req);
  const job = await jobService.retryJobById(req.params.id as string, userId);
  sendSuccess(res, job, 202);
}

export async function deleteJob(req: AuthenticatedRequest, res: Response): Promise<void> {
  const userId = requireAuthUserId(req);
  const result = await jobService.deleteJobById(req.params.id as string, userId);
  sendSuccess(res, result);
}
