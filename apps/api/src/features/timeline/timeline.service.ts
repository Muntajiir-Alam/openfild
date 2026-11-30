import {
  AgentEditPlan,
  AgentEditPlanSchema,
  AgentEditResponse,
  AgentMacroId,
  CAMERA_MOTIONS,
  CAPTION_POSITIONS,
  CAPTION_TEMPLATE_IDS,
  ProjectDTO,
  SFX_TYPES,
  TimelineState,
} from '@studio/shared-types';
import { Types } from 'mongoose';
import { NotFoundError } from '../../shared/middleware/error-handler';
import { emitProjectUpdated } from '../../shared/realtime/emitter';
import { generateValidatedJsonWithLlm } from '../pipeline/llm.service';
import { ProjectModel, toProjectDTO } from '../projects/project.model';
import { SceneModel } from '../scenes/scene.model';
import { enqueueSceneVisualJob } from '../scenes/scene.service';
import {
  buildDeterministicMacroPlan,
  buildFixBoringLlmInstruction,
} from './agentMacros';

export async function saveProjectTimeline(
  projectId: string,
  timeline: TimelineState,
): Promise<ProjectDTO> {
  const project = await ProjectModel.findById(projectId);
  if (!project) {
    throw new NotFoundError('Project', projectId);
  }

  project.timeline = timeline;
  project.bgmUrl = timeline.bgmTrack.url;
  project.bgmVolume = timeline.bgmTrack.volume;
  await project.save();

  const fps = timeline.fps || 30;
  const bulkOps = timeline.visualTrack
    .filter((clip) => Types.ObjectId.isValid(clip.sceneId))
    .map((clip, idx) => {
      const durationMs = Math.max(1000, Math.round((clip.durationInFrames / fps) * 1000));
      const updateSet: Record<string, unknown> = {
        orderIndex: idx + 1,
        cameraMotion: clip.cameraMotion,
        durationMs,
      };
      if (clip.visualPrompt !== undefined) {
        updateSet.visualPrompt = clip.visualPrompt;
      }
      return {
        updateOne: {
          filter: {
            _id: new Types.ObjectId(clip.sceneId),
            projectId: new Types.ObjectId(projectId),
          },
          update: { $set: updateSet },
        },
      };
    });

  if (bulkOps.length > 0) {
    await SceneModel.bulkWrite(bulkOps);
  }

  const dto = toProjectDTO(project);
  emitProjectUpdated({
    projectId,
    status: dto.status,
    finalVideoUrl: dto.finalVideoUrl,
  });

  return dto;
}

function isExplicitLockOverride(
  instruction: string,
  sceneNumber: number,
  sceneId: string,
): boolean {
  const lower = instruction.toLowerCase();
  const hasOverridePhrase =
    /(even if locked|override|force|unlock|ignore lock)/i.test(lower);
  if (!hasOverridePhrase) return false;
  return (
    new RegExp(`\\bscene\\s*#?${sceneNumber}\\b`, 'i').test(lower) ||
    lower.includes(sceneId.toLowerCase())
  );
}

function buildAgentEditSystemPrompt(timeline: TimelineState): string {
  const sceneSummary = timeline.visualTrack.map((clip, idx) => {
    const durationSec = (clip.durationInFrames / (timeline.fps || 30)).toFixed(2);
    const captionSeg = timeline.captionTrack.segments.find((s) => s.sceneId === clip.sceneId);
    return {
      sceneNumber: idx + 1,
      sceneId: clip.sceneId,
      durationSec: Number(durationSec),
      cameraMotion: clip.cameraMotion,
      transition: clip.transition,
      isLocked: Boolean(clip.isLocked || captionSeg?.isLocked),
      manuallyEditedFields: [
        ...(clip.manuallyEditedFields ?? []),
        ...(captionSeg?.manuallyEditedFields ?? []),
      ],
      keyframesCount: clip.keyframes?.length ?? 0,
      captionTemplate:
        captionSeg?.captionTemplate ?? timeline.captionTrack.style.captionTemplate ?? null,
      narrationPreview: (captionSeg?.text ?? '').slice(0, 120),
      visualPromptPreview: (clip.visualPrompt ?? '').slice(0, 140),
    };
  });

  return `You are an Expert AI Video Editing Copilot controlling a JSON Timeline Engine.
Translate the user's natural-language video editing request into a precise JSON plan of atomic timeline actions.

CURRENT TIMELINE STATE:
- FPS: ${timeline.fps}
- Aspect Ratio: ${timeline.aspectRatio}
- Caption Style: ${JSON.stringify(timeline.captionTrack.style)}
- BGM Track: ${JSON.stringify(timeline.bgmTrack)}
- Existing SFX Count: ${timeline.sfxTrack.length}
- Scenes (ordered 1..N):
${JSON.stringify(sceneSummary, null, 2)}

LOCKED CLIP / MANUAL OVERRIDE RESPECT RULE (CRITICAL):
- Any scene where "isLocked": true is protected by the creator's manual override.
- SKIP mutating any locked scene UNLESS the user explicitly authorizes overriding that specific scene (e.g., "Change Scene 2 even if locked" or "override lock on Scene 2").
- Also respect "manuallyEditedFields" when picking global/multi-scene improvements: prefer modifying unlocked scenes or unedited properties.

SUPPORTED ACTION TYPES (return ONLY actions matching these exact schemas):
1. { "type": "UPDATE_SCENE_MOTION", "sceneId": "<exact sceneId>", "cameraMotion": "${CAMERA_MOTIONS.join(' | ')}" }
   - Tip: "faster zoom" or "energetic" -> "dynamic_action" or "zoom_in".
2. { "type": "TRIM_SCENE", "sceneId": "<exact sceneId>", "durationMs": <number 1000..60000> }
3. { "type": "REORDER_SCENES", "orderedSceneIds": ["<sceneId>", ...] }
   - Must include all existing sceneIds in the new order.
4. { "type": "ADD_SFX", "sceneId": "<exact sceneId>", "sfxType": "${SFX_TYPES.join(' | ')}", "offsetMs": <number, 0 = start of that scene, -200 = right before scene starts> }
5. { "type": "UPDATE_CAPTION_STYLE", "highlightColor"?: "<hex e.g. #22C55E or #FACC15>", "wordsPerChunk"?: <1..7>, "position"?: "${CAPTION_POSITIONS.join(' | ')}", "font"?: "<font family>" }
   - Color hints: "emerald" -> "#22C55E", "yellow/gold" -> "#FACC15", "white" -> "#FFFFFF", "coral/red" -> "#EF4444".
6. { "type": "UPDATE_BGM", "volume"?: <0..1>, "bgmUrl"?: "<url or null>" }
7. { "type": "TRIGGER_REGENERATE_VISUAL", "sceneId": "<exact sceneId>", "newVisualPrompt": "<detailed English prompt>" }
   - Use ONLY when the user explicitly asks to change/regenerate a scene's visual image/subject.
8. { "type": "UPDATE_VISUAL_EFFECTS", "filmGrain"?: boolean, "vignette"?: boolean }
9. { "type": "SET_CAPTION_TEMPLATE", "templateId": "${CAPTION_TEMPLATE_IDS.join(' | ')}", "sceneId"?: "<optional exact sceneId for per-scene override>" }
10. { "type": "SET_CLIP_KEYFRAMES", "sceneId": "<exact sceneId>", "keyframes": [{ "frameOffset": <int >= 0>, "scale": <0.2..4>, "x": <-100..100>, "y": <-100..100>, "opacity": <0..1> }] }
    - Convert timing like "at 1.5s" into frameOffset = Math.round(1.5 * ${timeline.fps}). Provide at least 2 keyframes (e.g. start at frameOffset 0 with scale 1.0 and target frameOffset with scale 1.25).

STRICT OUTPUT JSON SHAPE:
{
  "summary": "Short human-friendly confirmation of the edits made",
  "actions": [ ... ]
}

Return ONLY valid JSON. No markdown fences.`;
}

export async function runAgentTimelineEdit(params: {
  projectId: string;
  instruction: string;
  macroId?: AgentMacroId;
  currentTimeline: TimelineState;
}): Promise<AgentEditResponse> {
  const { projectId, instruction, macroId, currentTimeline } = params;

  const project = await ProjectModel.findById(projectId);
  if (!project) {
    throw new NotFoundError('Project', projectId);
  }

  // Zero-cost deterministic path for preset macros (0ms latency, 0 LLM tokens)
  const deterministicPlan = macroId
    ? buildDeterministicMacroPlan(macroId, currentTimeline)
    : null;

  const effectiveInstruction =
    macroId === 'FIX_BORING'
      ? buildFixBoringLlmInstruction(currentTimeline, instruction)
      : instruction;

  const plan: AgentEditPlan =
    deterministicPlan ??
    (await generateValidatedJsonWithLlm({
      systemPrompt: buildAgentEditSystemPrompt(currentTimeline),
      userPrompt: `User editing instruction:\n"${effectiveInstruction}"`,
      schema: AgentEditPlanSchema,
      schemaLabel: 'AgentEditPlanSchema',
      temperature: 0.25,
    }));

  const validSceneIds = new Set(currentTimeline.visualTrack.map((c) => c.sceneId));
  const sceneMetaById = new Map(
    currentTimeline.visualTrack.map((c, idx) => {
      const capSeg = currentTimeline.captionTrack.segments.find(
        (s) => s.sceneId === c.sceneId,
      );
      return [
        c.sceneId,
        {
          sceneNumber: idx + 1,
          visualLocked: Boolean(c.isLocked),
          captionLocked: Boolean(capSeg?.isLocked),
        },
      ];
    }),
  );

  const sanitizedActions = plan.actions.filter((action) => {
    if ('sceneId' in action && action.sceneId) {
      if (!validSceneIds.has(action.sceneId)) return false;
      const meta = sceneMetaById.get(action.sceneId);
      if (!meta) return false;
      const isCaptionAction = action.type === 'SET_CAPTION_TEMPLATE';
      const locked = isCaptionAction
        ? meta.captionLocked || meta.visualLocked
        : meta.visualLocked;
      if (locked && !isExplicitLockOverride(instruction, meta.sceneNumber, action.sceneId)) {
        return false;
      }
    }
    return true;
  });

  if (sanitizedActions.length === 0) {
    throw new Error(
      'No editable unlocked scenes matched (locked clips protect manual edits unless explicitly overridden).',
    );
  }

  const queuedJobIds: string[] = [];

  for (const action of sanitizedActions) {
    if (action.type === 'TRIGGER_REGENERATE_VISUAL') {
      const sceneDoc = await SceneModel.findOne({
        _id: new Types.ObjectId(action.sceneId),
        projectId: new Types.ObjectId(projectId),
      });
      if (sceneDoc) {
        sceneDoc.visualPrompt = action.newVisualPrompt;
        await sceneDoc.save();

        const job = await enqueueSceneVisualJob({
          projectId,
          sceneId: action.sceneId,
          orderIndex: sceneDoc.orderIndex,
        });
        queuedJobIds.push(job.id);
      }
    }
  }

  return {
    summary: plan.summary,
    actions: sanitizedActions,
    queuedJobIds,
  };
}

