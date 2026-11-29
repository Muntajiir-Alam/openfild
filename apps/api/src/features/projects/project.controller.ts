import { Request, Response } from 'express';
import { sendSuccess } from '../../shared/utils/http';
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

export async function listProjects(_req: Request, res: Response): Promise<void> {
  const projects = await projectService.listProjects();
  sendSuccess(res, projects);
}

export async function createProject(req: Request, res: Response): Promise<void> {
  const detail = await projectService.createProject(req.body as CreateProjectBody);
  sendSuccess(res, detail, 201);
}

export async function getProject(req: Request, res: Response): Promise<void> {
  const detail = await projectService.getProjectDetail(req.params.id as string);
  sendSuccess(res, detail);
}

export async function updateProject(req: Request, res: Response): Promise<void> {
  const project = await projectService.updateProject(
    req.params.id as string,
    req.body as UpdateProjectBody,
  );
  sendSuccess(res, project);
}

export async function deleteProject(req: Request, res: Response): Promise<void> {
  const result = await projectService.deleteProject(req.params.id as string);
  sendSuccess(res, result);
}

export async function renderProject(req: Request, res: Response): Promise<void> {
  const job = await projectService.triggerProjectRender(req.params.id as string);
  sendSuccess(res, job, 202);
}

export async function generateProjectThumbnail(req: Request, res: Response): Promise<void> {
  const job = await projectService.triggerProjectThumbnailGeneration(
    req.params.id as string,
    (req.body as GenerateThumbnailBody | undefined) ?? {},
  );
  sendSuccess(res, job, 202);
}

export async function updateAudioSettings(req: Request, res: Response): Promise<void> {
  const project = await projectService.updateProjectAudioSettings(
    req.params.id as string,
    req.body as UpdateAudioSettingsBody,
  );
  sendSuccess(res, project);
}

export async function analyzeProject(req: Request, res: Response): Promise<void> {
  const job = await projectService.triggerScriptAnalysis(req.params.id as string);
  sendSuccess(res, job, 202);
}

export async function generateProjectAudio(req: Request, res: Response): Promise<void> {
  const result = await projectService.triggerProjectAudioGeneration(
    req.params.id as string,
    (req.body as GenerateAudioBody | undefined) ?? { onlyMissing: false },
  );
  sendSuccess(res, result, 202);
}

export async function generateProjectVisuals(req: Request, res: Response): Promise<void> {
  const result = await projectService.triggerProjectVisualsGeneration(
    req.params.id as string,
    (req.body as GenerateVisualsBody | undefined) ?? { onlyMissing: false },
  );
  sendSuccess(res, result, 202);
}

export async function startProjectAutoPilot(req: Request, res: Response): Promise<void> {
  const project = await orchestratorService.startAutoPilot(
    req.params.id as string,
    req.body as StartAutoPilotBody,
  );
  sendSuccess(res, project, 202);
}

export async function pauseProjectAutoPilot(req: Request, res: Response): Promise<void> {
  const project = await orchestratorService.pauseAutoPilot(req.params.id as string);
  sendSuccess(res, project);
}

export async function resumeProjectAutoPilot(req: Request, res: Response): Promise<void> {
  const project = await orchestratorService.resumeAutoPilot(req.params.id as string);
  sendSuccess(res, project, 202);
}
