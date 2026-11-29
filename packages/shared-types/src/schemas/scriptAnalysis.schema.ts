import { z } from 'zod';

export const CAMERA_MOTIONS = [
  'static',
  'zoom_in',
  'zoom_out',
  'pan_left',
  'pan_right',
  'dynamic_action',
] as const;

export type CameraMotion = (typeof CAMERA_MOTIONS)[number];

export const ScriptCharacterSchema = z.object({
  id: z.string().trim().min(1),
  name: z.string().trim().min(1),
  visualDescription: z.string().trim().min(1),
});

export const ScriptSceneAnalysisSchema = z.object({
  orderIndex: z.number().int().min(1),
  narrationText: z.string().trim().min(1),
  visualPrompt: z.string().trim().min(1),
  cameraMotion: z.enum(CAMERA_MOTIONS),
  mood: z.string().trim().min(1),
  estimatedDurationSec: z.number().min(1).max(30),
});

export const SuggestedMetadataSchema = z.object({
  title: z.string().trim().min(1),
  description: z.string().trim().min(1),
  hashtags: z.array(z.string().trim().min(1)),
});

export const ScriptAnalysisSchema = z.object({
  characters: z.array(ScriptCharacterSchema),
  scenes: z.array(ScriptSceneAnalysisSchema).min(1),
  suggestedMetadata: SuggestedMetadataSchema,
});

export type ScriptCharacter = z.infer<typeof ScriptCharacterSchema>;
export type ScriptSceneAnalysis = z.infer<typeof ScriptSceneAnalysisSchema>;
export type SuggestedMetadata = z.infer<typeof SuggestedMetadataSchema>;
export type ScriptAnalysis = z.infer<typeof ScriptAnalysisSchema>;
