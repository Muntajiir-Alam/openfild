import { Request, Response } from 'express';
import { z } from 'zod';
import { objectIdSchema, sendSuccess } from '../../shared/utils/http';
import * as jobService from './job.service';

export const projectJobsParamsSchema = z.object({
  projectId: objectIdSchema,
});

export const jobIdParamsSchema = z.object({
  id: objectIdSchema,
});

export async function listProjectJobs(req: Request, res: Response): Promise<void> {
  const jobs = await jobService.listJobsByProject(req.params.projectId as string);
  sendSuccess(res, jobs);
}

export async function getJob(req: Request, res: Response): Promise<void> {
  const job = await jobService.getJobById(req.params.id as string);
  sendSuccess(res, job);
}
