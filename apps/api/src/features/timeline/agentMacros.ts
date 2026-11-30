import {
  AgentEditPlan,
  AgentMacroId,
  CameraMotion,
  TimelineAction,
  TimelineState,
} from '@studio/shared-types';

const VIRAL_MOTIONS: CameraMotion[] = ['zoom_in', 'zoom_out', 'dynamic_action'];
const CINEMATIC_MOTIONS: CameraMotion[] = ['zoom_in', 'pan_right', 'zoom_out', 'pan_left'];

/**
 * Computes deterministic zero-cost TimelineAction[] macros in pure TypeScript
 * (0ms latency, 0 LLM tokens). Returns null when the macro requires LLM reasoning.
 */
export function buildDeterministicMacroPlan(
  macroId: AgentMacroId,
  timeline: TimelineState,
): AgentEditPlan | null {
  const scenes = timeline.visualTrack;
  const fps = timeline.fps || 30;
  if (scenes.length === 0) return null;

  switch (macroId) {
    case 'VIRAL_SHORTS': {
      const actions: TimelineAction[] = [];

      scenes.forEach((clip, idx) => {
        if (clip.isLocked) return;

        const durationMs = Math.round((clip.durationInFrames / fps) * 1000);
        // Trim slow gaps / long clips for fast retention pacing
        if (durationMs > 3800) {
          actions.push({
            type: 'TRIM_SCENE',
            sceneId: clip.sceneId,
            durationMs: Math.max(2600, Math.round(durationMs * 0.8)),
          });
        }

        const motion = VIRAL_MOTIONS[idx % VIRAL_MOTIONS.length]!;
        if (clip.cameraMotion !== motion) {
          actions.push({
            type: 'UPDATE_SCENE_MOTION',
            sceneId: clip.sceneId,
            cameraMotion: motion,
          });
        }

        // Subtle whoosh SFX on every 2nd cut
        if (idx > 0 && idx % 2 === 1) {
          actions.push({
            type: 'ADD_SFX',
            sceneId: clip.sceneId,
            sfxType: 'whoosh',
            offsetMs: -150,
          });
        }
      });

      actions.push({
        type: 'UPDATE_CAPTION_STYLE',
        wordsPerChunk: 2,
      });

      return {
        summary: `Applied ⚡ Viral Fast-Paced Shorts — ${actions.length} timeline updates`,
        actions,
      };
    }

    case 'CINEMATIC': {
      const actions: TimelineAction[] = [];

      scenes.forEach((clip, idx) => {
        if (clip.isLocked) return;
        const motion = CINEMATIC_MOTIONS[idx % CINEMATIC_MOTIONS.length]!;
        if (clip.cameraMotion !== motion) {
          actions.push({
            type: 'UPDATE_SCENE_MOTION',
            sceneId: clip.sceneId,
            cameraMotion: motion,
          });
        }
      });

      actions.push(
        {
          type: 'UPDATE_BGM',
          volume: 0.14,
        },
        {
          type: 'UPDATE_VISUAL_EFFECTS',
          filmGrain: true,
          vignette: true,
        },
        {
          type: 'UPDATE_CAPTION_STYLE',
          wordsPerChunk: 3,
          position: 'center',
        },
      );

      return {
        summary: `Applied 🎬 Cinematic Polish — ${actions.length} timeline updates`,
        actions,
      };
    }

    case 'AUTO_SFX': {
      const actions: TimelineAction[] = [];

      // Opening pop emphasis on Scene 1 (if unlocked)
      const firstScene = scenes[0]!;
      if (!firstScene.isLocked) {
        actions.push({
          type: 'ADD_SFX',
          sceneId: firstScene.sceneId,
          sfxType: 'pop',
          offsetMs: 180,
        });
      }

      // Whoosh on intermediate cuts
      for (let i = 1; i < scenes.length; i++) {
        const clip = scenes[i]!;
        if (clip.isLocked) continue;
        const isClimaxLead = i === scenes.length - 1 && scenes.length >= 2;

        if (isClimaxLead) {
          actions.push({
            type: 'ADD_SFX',
            sceneId: clip.sceneId,
            sfxType: 'riser',
            offsetMs: -600,
          });
        } else {
          actions.push({
            type: 'ADD_SFX',
            sceneId: clip.sceneId,
            sfxType: 'whoosh',
            offsetMs: -150,
          });
        }
      }

      return {
        summary: `Applied 🔊 Auto-Add Transition SFX — ${actions.length} sound cues added`,
        actions,
      };
    }

    case 'HOOK_BOOSTER': {
      const firstScene = scenes[0]!;
      const actions: TimelineAction[] = [];

      if (!firstScene.isLocked) {
        actions.push(
          {
            type: 'UPDATE_SCENE_MOTION',
            sceneId: firstScene.sceneId,
            cameraMotion: 'dynamic_action',
          },
          {
            type: 'ADD_SFX',
            sceneId: firstScene.sceneId,
            sfxType: 'riser',
            offsetMs: 0,
          },
          {
            type: 'ADD_SFX',
            sceneId: firstScene.sceneId,
            sfxType: 'pop',
            offsetMs: 250,
          },
        );
      }

      actions.push({
        type: 'UPDATE_CAPTION_STYLE',
        highlightColor: '#22C55E',
      });

      return {
        summary: `Applied 🎯 Hook Booster (First 3 Seconds) — ${actions.length} timeline updates`,
        actions,
      };
    }

    case 'FIX_BORING':
    default:
      // Semantic / creative macro routed to LLM
      return null;
  }
}

/**
 * Inspects currentTimeline for static camera motions or slow >5.5s scenes and builds
 * a targeted instruction for the LLM Editing Agent.
 */
export function buildFixBoringLlmInstruction(
  timeline: TimelineState,
  userInstruction?: string,
): string {
  const fps = timeline.fps || 30;
  const boringScenes = timeline.visualTrack
    .map((clip, idx) => {
      if (clip.isLocked) return null;
      const sec = Number((clip.durationInFrames / fps).toFixed(2));
      const isStatic = clip.cameraMotion === 'static';
      const isTooSlow = sec > 5.5;
      if (!isStatic && !isTooSlow) return null;
      return {
        sceneNumber: idx + 1,
        sceneId: clip.sceneId,
        cameraMotion: clip.cameraMotion,
        durationSec: sec,
        visualPrompt: clip.visualPrompt ?? '',
      };
    })
    .filter((item): item is NonNullable<typeof item> => Boolean(item));

  if (boringScenes.length === 0) {
    return (
      userInstruction?.trim() ||
      'Enhance pacing and visual energy across the timeline with dynamic camera motions and subtle whoosh SFX transitions.'
    );
  }

  return `Scan and fix all boring/static or slow scenes listed below:
${JSON.stringify(boringScenes, null, 2)}

For every flagged scene:
1. Upgrade any "static" cameraMotion to an engaging motion ("zoom_in", "zoom_out", "pan_right", or "dynamic_action").
2. If durationSec > 5.5, trim it closer to 3.8–4.8 seconds (durationMs 3800–4800) for tighter retention.
3. Optionally suggest a punchier visual prompt via TRIGGER_REGENERATE_VISUAL ONLY if the visual prompt looks bland, and add a "whoosh" SFX if helpful.`;
}
