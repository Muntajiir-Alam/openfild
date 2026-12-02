import {
  AGENT_MACRO_IDS,
  ASPECT_RATIOS,
  CAMERA_MOTIONS,
  CAPTION_POSITIONS,
  CAPTION_TEMPLATE_IDS,
  CLIP_TRANSITIONS,
  CUTOUT_POSITIONS,
  ClipKeyframeSchema,
  LAYOUT_MODES,
  MEDIA_TYPES,
  SFX_TYPES,
  VIBE_IDS,
  VIBE_OVERLAYS,
  WidgetClipSchema,
} from '@studio/shared-types';
import { z } from 'zod';

const wordTimestampSchema = z.object({
  word: z.string(),
  startMs: z.number().nonnegative(),
  endMs: z.number().nonnegative(),
});

const trackControlSchema = z.object({
  muted: z.boolean(),
  locked: z.boolean(),
});

export const timelineStateSchema = z.object({
  fps: z.number().int().positive().max(120),
  aspectRatio: z.enum(ASPECT_RATIOS),
  totalDurationInFrames: z.number().int().nonnegative(),
  visualTrack: z.array(
    z.object({
      id: z.string().min(1),
      sceneId: z.string().min(1),
      orderIndex: z.number().int().nonnegative(),
      startFrame: z.number().int().nonnegative(),
      durationInFrames: z.number().int().positive(),
      mediaUrl: z.string().nullable(),
      mediaType: z.enum(MEDIA_TYPES).optional(),
      layoutMode: z.enum(LAYOUT_MODES).optional(),
      secondaryMediaUrl: z.string().nullable().optional(),
      splitLabels: z.tuple([z.string().max(40), z.string().max(40)]).optional(),
      foregroundCutout: z
        .object({
          imageUrl: z.string().min(1),
          depthSpeed: z.number().min(1.0).max(2.2),
          position: z.enum(CUTOUT_POSITIONS),
          scale: z.number().min(0.3).max(2.0),
        })
        .nullable()
        .optional(),
      cameraMotion: z.enum(CAMERA_MOTIONS),
      transition: z.enum(CLIP_TRANSITIONS),
      visualPrompt: z.string().optional(),
      keyframes: z.array(ClipKeyframeSchema).optional(),
      isLocked: z.boolean().optional(),
      manuallyEditedFields: z.array(z.string()).optional(),
    }),
  ),
  audioTrack: z.array(
    z.object({
      id: z.string().min(1),
      sceneId: z.string().min(1),
      startFrame: z.number().int().nonnegative(),
      durationInFrames: z.number().int().positive(),
      audioUrl: z.string().nullable(),
      volume: z.number().min(0).max(2),
      narrationText: z.string().optional(),
    }),
  ),
  captionTrack: z.object({
    segments: z.array(
      z.object({
        id: z.string().min(1),
        sceneId: z.string().min(1),
        startFrame: z.number().int().nonnegative(),
        durationInFrames: z.number().int().positive(),
        wordTimestamps: z.array(wordTimestampSchema),
        text: z.string(),
        captionTemplate: z.enum(CAPTION_TEMPLATE_IDS).nullable().optional(),
        isLocked: z.boolean().optional(),
        manuallyEditedFields: z.array(z.string()).optional(),
      }),
    ),
    style: z.object({
      font: z.string().min(1),
      primaryColor: z.string().min(3).optional(),
      highlightColor: z.string().min(3),
      position: z.enum(CAPTION_POSITIONS),
      wordsPerChunk: z.number().int().min(1).max(7),
      captionTemplate: z.enum(CAPTION_TEMPLATE_IDS).nullable().optional(),
    }),
  }),
  widgetTrack: z.array(WidgetClipSchema).optional(),
  sfxTrack: z.array(
    z.object({
      id: z.string().min(1),
      sceneId: z.string().optional(),
      frame: z.number().int().nonnegative(),
      sfxType: z.enum(SFX_TYPES),
      volume: z.number().min(0).max(2),
      isLocked: z.boolean().optional(),
      manuallyEditedFields: z.array(z.string()).optional(),
    }),
  ),
  bgmTrack: z.object({
    url: z.string().nullable(),
    volume: z.number().min(0).max(1),
    fadeOutFrames: z.number().int().nonnegative(),
    beatFrames: z.array(z.number().int().nonnegative()).optional(),
  }),
  trackControls: z.object({
    captions: trackControlSchema,
    visuals: trackControlSchema,
    voiceover: trackControlSchema,
    sfx: trackControlSchema,
    bgm: trackControlSchema,
    widgets: trackControlSchema.optional(),
  }),
  visualEffects: z
    .object({
      filmGrain: z.boolean(),
      vignette: z.boolean(),
    })
    .optional(),
  projectVibe: z
    .object({
      vibeId: z.enum(VIBE_IDS).nullable().optional(),
      cssFilter: z.string(),
      vignetteIntensity: z.number().min(0).max(1),
      vignetteColor: z.string().optional(),
      overlay: z.enum(VIBE_OVERLAYS),
      accentColor: z.string().optional(),
      primaryTextColor: z.string().optional(),
    })
    .optional(),
  paletteLock: z
    .object({
      primaryAccent: z.string().min(3).max(40),
      darkTone: z.string().min(3).max(40),
      lightTone: z.string().min(3).max(40),
      sourceLabel: z.string().max(120).optional(),
    })
    .nullable()
    .optional(),
  magneticMode: z.boolean().optional(),
});

export const agentEditBodySchema = z
  .object({
    instruction: z.string().trim().max(1500).optional().default(''),
    macroId: z.enum(AGENT_MACRO_IDS).optional(),
    currentTimeline: timelineStateSchema,
  })
  .refine((val) => Boolean(val.macroId) || val.instruction.trim().length >= 3, {
    message: 'Provide either a valid macroId or an instruction of at least 3 characters',
    path: ['instruction'],
  });

export const copilotChatBodySchema = z.object({
  message: z.string().trim().min(2).max(2000),
  history: z
    .array(
      z.object({
        role: z.enum(['user', 'assistant']),
        content: z.string().max(2000),
      }),
    )
    .max(12)
    .optional()
    .default([]),
  generateImages: z.boolean().optional().default(true),
});

export type SaveTimelineBody = z.infer<typeof timelineStateSchema>;
export type AgentEditBody = z.infer<typeof agentEditBodySchema>;
export type CopilotChatBody = z.infer<typeof copilotChatBodySchema>;

