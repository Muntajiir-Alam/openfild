import { Response } from 'express';
import { sendSuccess } from '../../shared/utils/http';
import { AuthenticatedRequest, requireAuthUserId } from '../auth/auth.middleware';
import { AgentEditBody, CopilotChatBody, SaveTimelineBody } from './timeline.schema';
import * as copilotChatService from './copilotChat.service';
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

export async function copilotChat(
  req: AuthenticatedRequest,
  res: Response,
): Promise<void> {
  const userId = requireAuthUserId(req);
  const body = req.body as CopilotChatBody;
  const result = await copilotChatService.runCopilotVisualChat({
    projectId: req.params.id as string,
    message: body.message,
    history: body.history,
    generateImages: body.generateImages,
    userId,
  });
  sendSuccess(res, result);
}

