import { Router } from 'express';
import { requireAuth } from '../auth/auth.middleware';
import { validateRequest } from '../../shared/middleware/validate';
import { asyncHandler } from '../../shared/utils/http';
import * as publishController from '../publish/publish.controller';
import { publishProjectBodySchema } from '../publish/publish.schema';
import * as timelineController from '../timeline/timeline.controller';
import {
  agentEditBodySchema,
  copilotChatBodySchema,
  timelineStateSchema,
} from '../timeline/timeline.schema';
import * as projectController from './project.controller';
import {
  createProjectBodySchema,
  generateAudioBodySchema,
  generateThumbnailBodySchema,
  generateVisualsBodySchema,
  projectIdParamsSchema,
  startAutoPilotBodySchema,
  updateAudioSettingsBodySchema,
  updateProjectBodySchema,
} from './project.schema';

const router = Router();

router.use(requireAuth);

router.get('/', asyncHandler(projectController.listProjects));

router.post(
  '/',
  validateRequest({ body: createProjectBodySchema }),
  asyncHandler(projectController.createProject),
);

router.get(
  '/:id',
  validateRequest({ params: projectIdParamsSchema }),
  asyncHandler(projectController.getProject),
);

router.patch(
  '/:id',
  validateRequest({ params: projectIdParamsSchema, body: updateProjectBodySchema }),
  asyncHandler(projectController.updateProject),
);

router.delete(
  '/:id',
  validateRequest({ params: projectIdParamsSchema }),
  asyncHandler(projectController.deleteProject),
);

router.post(
  '/:id/duplicate',
  validateRequest({ params: projectIdParamsSchema }),
  asyncHandler(projectController.duplicateProject),
);

router.post(
  '/:id/analyze',
  validateRequest({ params: projectIdParamsSchema }),
  asyncHandler(projectController.analyzeProject),
);

router.post(
  '/:id/generate-audio',
  validateRequest({ params: projectIdParamsSchema, body: generateAudioBodySchema }),
  asyncHandler(projectController.generateProjectAudio),
);

router.post(
  '/:id/generate-visuals',
  validateRequest({ params: projectIdParamsSchema, body: generateVisualsBodySchema }),
  asyncHandler(projectController.generateProjectVisuals),
);

router.post(
  '/:id/render',
  validateRequest({ params: projectIdParamsSchema }),
  asyncHandler(projectController.renderProject),
);

router.post(
  '/:id/generate-thumbnail',
  validateRequest({ params: projectIdParamsSchema, body: generateThumbnailBodySchema }),
  asyncHandler(projectController.generateProjectThumbnail),
);

router.patch(
  '/:id/audio-settings',
  validateRequest({ params: projectIdParamsSchema, body: updateAudioSettingsBodySchema }),
  asyncHandler(projectController.updateAudioSettings),
);

router.patch(
  '/:id/timeline',
  validateRequest({ params: projectIdParamsSchema, body: timelineStateSchema }),
  asyncHandler(timelineController.saveTimeline),
);

router.post(
  '/:id/agent-edit',
  validateRequest({ params: projectIdParamsSchema, body: agentEditBodySchema }),
  asyncHandler(timelineController.agentEdit),
);

router.post(
  '/:id/copilot-chat',
  validateRequest({ params: projectIdParamsSchema, body: copilotChatBodySchema }),
  asyncHandler(timelineController.copilotChat),
);

router.post(
  '/:id/autopilot/start',
  validateRequest({ params: projectIdParamsSchema, body: startAutoPilotBodySchema }),
  asyncHandler(projectController.startProjectAutoPilot),
);

router.post(
  '/:id/autopilot/pause',
  validateRequest({ params: projectIdParamsSchema }),
  asyncHandler(projectController.pauseProjectAutoPilot),
);

router.post(
  '/:id/autopilot/resume',
  validateRequest({ params: projectIdParamsSchema }),
  asyncHandler(projectController.resumeProjectAutoPilot),
);

router.post(
  '/:id/publish',
  validateRequest({ params: projectIdParamsSchema, body: publishProjectBodySchema }),
  asyncHandler(publishController.publishProject),
);

router.get(
  '/:id/publish-logs',
  validateRequest({ params: projectIdParamsSchema }),
  asyncHandler(publishController.listProjectPublishLogs),
);

export const projectRoutes = router;
