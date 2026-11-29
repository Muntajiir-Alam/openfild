import { Request, Response } from 'express';
import { sendSuccess } from '../../shared/utils/http';
import { AgentEditBody, SaveTimelineBody } from './timeline.schema';
import * as timelineService from './timeline.service';

export async function saveTimeline(req: Request, res: Response): Promise<void> {
  const project = await timelineService.saveProjectTimeline(
    req.params.id as string,
    req.body as SaveTimelineBody,
  );
  sendSuccess(res, project);
}

export async function agentEdit(req: Request, res: Response): Promise<void> {
  const body = req.body as AgentEditBody;
  const result = await timelineService.runAgentTimelineEdit({
    projectId: req.params.id as string,
    instruction: body.instruction,
    macroId: body.macroId,
    currentTimeline: body.currentTimeline,
  });
  sendSuccess(res, result);
}

