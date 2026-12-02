import { Response } from 'express';
import { sendSuccess } from '../../shared/utils/http';
import { AuthenticatedRequest, requireAuthUserId } from '../auth/auth.middleware';
import * as orchestratorService from '../pipeline/orchestrator.service';
import {
  CreateProjectBody,
  GenerateAudioBody,
  GenerateThumbnailBody,
  GenerateVisualsBody,
  StartAutoPilotBody,
  UpdateAudioSettingsBody,
  UpdateProjectBody,
} from './project.schema';
import * as projectService from './project.service';

export async function listProjects(req: AuthenticatedRequest, res: Response): Promise<void> {
  const userId = requireAuthUserId(req);
  const projects = await projectService.listProjects(userId);
  sendSuccess(res, projects);
}

export async function createProject(req: AuthenticatedRequest, res: Response): Promise<void> {
  const userId = requireAuthUserId(req);
  const detail = await projectService.createProject(req.body as CreateProjectBody, userId);
  sendSuccess(res, detail, 201);
}

export async function getProject(req: AuthenticatedRequest, res: Response): Promise<void> {
  const userId = requireAuthUserId(req);
  const detail = await projectService.getProjectDetail(req.params.id as string, userId);
  sendSuccess(res, detail);
}

export async function updateProject(req: AuthenticatedRequest, res: Response): Promise<void> {
  const userId = requireAuthUserId(req);
  const project = await projectService.updateProject(
    req.params.id as string,
    req.body as UpdateProjectBody,
    userId,
  );
  sendSuccess(res, project);
}

export async function deleteProject(req: AuthenticatedRequest, res: Response): Promise<void> {
  const userId = requireAuthUserId(req);
  const result = await projectService.deleteProject(req.params.id as string, userId);
  sendSuccess(res, result);
}

export async function duplicateProject(req: AuthenticatedRequest, res: Response): Promise<void> {
  const userId = requireAuthUserId(req);
  const detail = await projectService.duplicateProject(req.params.id as string, userId);
  sendSuccess(res, detail, 201);
}

export async function renderProject(req: AuthenticatedRequest, res: Response): Promise<void> {
  const userId = requireAuthUserId(req);
  const job = await projectService.triggerProjectRender(req.params.id as string, userId);
  sendSuccess(res, job, 202);
}

export async function generateProjectThumbnail(
  req: AuthenticatedRequest,
  res: Response,
): Promise<void> {
  const userId = requireAuthUserId(req);
  const job = await projectService.triggerProjectThumbnailGeneration(
    req.params.id as string,
    (req.body as GenerateThumbnailBody | undefined) ?? {},
    userId,
  );
  sendSuccess(res, job, 202);
}

export async function updateAudioSettings(
  req: AuthenticatedRequest,
  res: Response,
): Promise<void> {
  const userId = requireAuthUserId(req);
  const project = await projectService.updateProjectAudioSettings(
    req.params.id as string,
    req.body as UpdateAudioSettingsBody,
    userId,
  );
  sendSuccess(res, project);
}

export async function analyzeProject(req: AuthenticatedRequest, res: Response): Promise<void> {
  const userId = requireAuthUserId(req);
  const job = await projectService.triggerScriptAnalysis(req.params.id as string, userId);
  sendSuccess(res, job, 202);
}

export async function generateProjectAudio(
  req: AuthenticatedRequest,
  res: Response,
): Promise<void> {
  const userId = requireAuthUserId(req);
  const result = await projectService.triggerProjectAudioGeneration(
    req.params.id as string,
    (req.body as GenerateAudioBody | undefined) ?? { onlyMissing: false },
    userId,
  );
  sendSuccess(res, result, 202);
}

export async function generateProjectVisuals(
  req: AuthenticatedRequest,
  res: Response,
): Promise<void> {
  const userId = requireAuthUserId(req);
  const result = await projectService.triggerProjectVisualsGeneration(
    req.params.id as string,
    (req.body as GenerateVisualsBody | undefined) ?? { onlyMissing: false },
    userId,
  );
  sendSuccess(res, result, 202);
}

export async function startProjectAutoPilot(
  req: AuthenticatedRequest,
  res: Response,
): Promise<void> {
  const userId = requireAuthUserId(req);
  const project = await orchestratorService.startAutoPilot(
    req.params.id as string,
    req.body as StartAutoPilotBody,
    userId,
  );
  sendSuccess(res, project, 202);
}

export async function pauseProjectAutoPilot(
  req: AuthenticatedRequest,
  res: Response,
): Promise<void> {
  const userId = requireAuthUserId(req);
  const project = await orchestratorService.pauseAutoPilot(req.params.id as string, userId);
  sendSuccess(res, project);
}

export async function resumeProjectAutoPilot(
  req: AuthenticatedRequest,
  res: Response,
): Promise<void> {
  const userId = requireAuthUserId(req);
  const project = await orchestratorService.resumeAutoPilot(req.params.id as string, userId);
  sendSuccess(res, project, 202);
}
