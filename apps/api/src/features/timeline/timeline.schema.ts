import {
  AGENT_MACRO_IDS,
  ASPECT_RATIOS,
  CAMERA_MOTIONS,
  CAPTION_POSITIONS,
  CAPTION_TEMPLATE_IDS,
  CLIP_TRANSITIONS,
  ClipKeyframeSchema,
  MEDIA_TYPES,
  SFX_TYPES,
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
      highlightColor: z.string().min(3),
      position: z.enum(CAPTION_POSITIONS),
      wordsPerChunk: z.number().int().min(1).max(7),
      captionTemplate: z.enum(CAPTION_TEMPLATE_IDS).nullable().optional(),
    }),
  }),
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
  }),
  trackControls: z.object({
    captions: trackControlSchema,
    visuals: trackControlSchema,
    voiceover: trackControlSchema,
    sfx: trackControlSchema,
    bgm: trackControlSchema,
  }),
  visualEffects: z
    .object({
      filmGrain: z.boolean(),
      vignette: z.boolean(),
    })
    .optional(),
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

export type SaveTimelineBody = z.infer<typeof timelineStateSchema>;
export type AgentEditBody = z.infer<typeof agentEditBodySchema>;

