import { Response } from 'express';
import { sendSuccess } from '../../shared/utils/http';
import { AuthenticatedRequest, requireAuthUserId } from '../auth/auth.middleware';
import { AgentEditBody, SaveTimelineBody } from './timeline.schema';
import * as timelineService from './timeline.service';

export async function saveTimeline(
  req: AuthenticatedRequest,
  res: Response,
): Promise<void> {
  const userId = requireAuthUserId(req);
  const project = await timelineService.saveProjectTimeline(
    req.params.id as string,
    req.body as SaveTimelineBody,
    userId,
  );
  sendSuccess(res, project);
}

export async function agentEdit(
  req: AuthenticatedRequest,
  res: Response,
): Promise<void> {
  const userId = requireAuthUserId(req);
  const body = req.body as AgentEditBody;
  const result = await timelineService.runAgentTimelineEdit({
    projectId: req.params.id as string,
    instruction: body.instruction,
    macroId: body.macroId,
    currentTimeline: body.currentTimeline,
    userId,
  });
  sendSuccess(res, result);
}

