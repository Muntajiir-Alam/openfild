import OpenAI from 'openai';
import { z } from 'zod';
import {
  AspectRatio,
  CAMERA_MOTIONS,
  ScriptAnalysis,
  ScriptAnalysisSchema,
} from '@studio/shared-types';
import { env } from '../../config/env';
import { getStylePreset } from './stylePresets';

export interface LockedCharacterInput {
  id: string;
  name: string;
  role?: string | null;
  visualDescription: string;
}

export interface AnalyzeScriptParams {
  rawScript: string;
  stylePreset: string;
  aspectRatio: AspectRatio;
  lockedCharacters?: LockedCharacterInput[];
}

interface LlmProviderTarget {
  name: 'openrouter' | 'gemini' | 'openai';
  apiKey: string;
  baseURL: string;
  model: string;
  defaultHeaders?: Record<string, string>;
}

function isUsableApiKey(key: string | undefined): key is string {
  if (!key) return false;
  const trimmed = key.trim();
  if (!trimmed) return false;
  if (trimmed.includes('your-')) return false;
  return true;
}

function getConfiguredProviders(): LlmProviderTarget[] {
  const targets: LlmProviderTarget[] = [];

  if (isUsableApiKey(env.OPENROUTER_API_KEY)) {
    targets.push({
      name: 'openrouter',
      apiKey: env.OPENROUTER_API_KEY.trim(),
      baseURL: 'https://openrouter.ai/api/v1',
      model: env.OPENROUTER_MODEL || 'openrouter/free',
      defaultHeaders: {
        'HTTP-Referer': 'https://ai-video-studio.local',
        'X-Title': 'AI Video Automation Studio',
      },
    });
  }

  if (isUsableApiKey(env.GEMINI_API_KEY)) {
    targets.push({
      name: 'gemini',
      apiKey: env.GEMINI_API_KEY.trim(),
      baseURL: 'https://generativelanguage.googleapis.com/v1beta',
      model: env.GEMINI_MODEL || 'gemini-2.5-flash',
    });
  }

  if (isUsableApiKey(env.OPENAI_API_KEY)) {
    targets.push({
      name: 'openai',
      apiKey: env.OPENAI_API_KEY.trim(),
      baseURL: 'https://api.openai.com/v1',
      model: env.OPENAI_MODEL || 'gpt-4o-mini',
    });
  }

  return targets;
}

function buildSystemPrompt(
  stylePresetKey: string,
  aspectRatio: AspectRatio,
  lockedCharacters: LockedCharacterInput[] = [],
): string {
  const preset = getStylePreset(stylePresetKey);
  const sceneDurationGuidance =
    aspectRatio === '9:16'
      ? '3 to 6 seconds per scene (fast-paced, punchy hooks for vertical 9:16 Shorts/Reels)'
      : '5 to 10 seconds per scene (cinematic, high-retention pacing for horizontal 16:9 video)';

  const lockedCharBlock =
    lockedCharacters.length > 0
      ? `\nLOCKED CHARACTERS (MANDATORY CONSISTENCY VAULT):
Include these exact characters in the "characters" output array, and COPY each character's exact "visualDescription" verbatim into EVERY scene "visualPrompt" where that character appears:
${lockedCharacters
  .map(
    (c, idx) =>
      `${idx + 1}. Name: "${c.name}"${c.role ? ` (Role: ${c.role})` : ''} | visualDescription: "${c.visualDescription}"`,
  )
  .join('\n')}\n`
      : '';

  return `You are a world-class AI Film Director (Lemo-Opuscar architecture), Storyboard Architect, and Viral Script Adapter.
Your task is to break the user's raw narration script into a structured, high-retention storyboard JSON.

TARGET FORMAT & PACING:
- Aspect Ratio: ${aspectRatio}
- Target Scene Duration: ${sceneDurationGuidance}
- Opuscar Style Preset (${preset.id} — ${preset.label} | Family: ${preset.category}):
  - Style Keywords: ${preset.styleKeywords}
  - Lighting: ${preset.lighting}
  - Color Palette: ${preset.colorPalette}
  - Pacing Rule: ${preset.pacingRule}
${lockedCharBlock}

OPUSCAR DIRECTION DISCIPLINE:
- Give each scene a single clear visual metaphor or focal subject (avoid crowded prompts).
- Vary cameraMotion across adjacent beats so consecutive scenes feel kinetic and intentionally edited.

STRICT OUTPUT RULES:
1. Return ONLY valid JSON (no markdown fences, no commentary, no extra keys outside the required schema).
2. "characters": Array of recurring characters or key subjects extracted from the script, each with:
   - "id": short snake_case identifier (e.g. "char_detective_aria")
   - "name": character/entity name
   - "visualDescription": detailed, immutable English physical description (age, clothing, hair, facial features, signature items) so every scene keeps the exact same look. If no specific characters exist, return an empty array [].
3. "scenes": Ordered array starting at orderIndex 1, covering the entire script without omitting lines:
   - "orderIndex": 1-based integer (1, 2, 3...)
   - "narrationText": clean voiceover text kept faithful to the user's input script and in its ORIGINAL language (e.g. Hindi, Hinglish, English, etc.). Do NOT translate narrationText. Avoid markdown, asterisks, or emojis in narrationText so TTS reads smoothly.
   - "visualPrompt": vivid, concise English image generation prompt (under 320 characters). Scene 1 MUST be a scroll-stopping visual hook with strong focal subject. Incorporate the Style Preset keywords, lighting, color palette, composition suited for ${aspectRatio}, and embed the consistent visualDescription of any character appearing in that scene.
   - "cameraMotion": MUST be exactly one of: ${CAMERA_MOTIONS.join(', ')}
   - "mood": concise single-word or two-word emotional tone (e.g. "intense", "dramatic", "calm", "epic", "mysterious")
   - "estimatedDurationSec": number matching the target scene duration (${aspectRatio === '9:16' ? '3-6' : '5-10'})
4. "suggestedMetadata":
   - "title": catchy, high-CTR video title (under 90 chars)
   - "description": engaging 2-3 sentence summary/caption
   - "hashtags": array of 4 to 8 relevant hashtags starting with "#"

EXPECTED JSON SHAPE:
{
  "characters": [{ "id": "string", "name": "string", "visualDescription": "string" }],
  "scenes": [{
    "orderIndex": 1,
    "narrationText": "string",
    "visualPrompt": "string",
    "cameraMotion": "static | zoom_in | zoom_out | pan_left | pan_right | dynamic_action",
    "mood": "string",
    "estimatedDurationSec": 4
  }],
  "suggestedMetadata": {
    "title": "string",
    "description": "string",
    "hashtags": ["#tag1", "#tag2"]
  }
}`;
}

export function stripMarkdownJsonFences(raw: string): string {
  const trimmed = raw.trim();
  if (trimmed.startsWith('```')) {
    return trimmed
      .replace(/^```(?:json)?\s*/i, '')
      .replace(/\s*```$/, '')
      .trim();
  }
  const firstBrace = trimmed.indexOf('{');
  const lastBrace = trimmed.lastIndexOf('}');
  if (firstBrace !== -1 && lastBrace > firstBrace) {
    return trimmed.slice(firstBrace, lastBrace + 1);
  }
  return trimmed;
}

function parseAndValidateWithSchema<T>(
  target: LlmProviderTarget,
  rawContent: string,
  schema: z.ZodType<T, z.ZodTypeDef, unknown>,
  schemaLabel: string,
): T {
  let parsedJson: unknown;
  try {
    parsedJson = JSON.parse(stripMarkdownJsonFences(rawContent));
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    throw new Error(`[${target.name}:${target.model}] output was not valid JSON (${message})`);
  }

  const validation = schema.safeParse(parsedJson);
  if (!validation.success) {
    const issues = validation.error.issues
      .map((issue) => `${issue.path.join('.') || 'root'}: ${issue.message}`)
      .join('; ');
    throw new Error(
      `[${target.name}:${target.model}] JSON failed ${schemaLabel} validation: ${issues}`,
    );
  }

  return validation.data;
}

async function callGeminiNativeRaw(
  target: LlmProviderTarget,
  systemPrompt: string,
  userPrompt: string,
  temperature = 0.4,
): Promise<string> {
  const endpoint = `${target.baseURL}/models/${encodeURIComponent(target.model)}:generateContent`;

  const response = await fetch(endpoint, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-goog-api-key': target.apiKey,
    },
    body: JSON.stringify({
      systemInstruction: {
        parts: [{ text: systemPrompt }],
      },
      contents: [
        {
          role: 'user',
          parts: [{ text: userPrompt }],
        },
      ],
      generationConfig: {
        temperature,
        responseMimeType: 'application/json',
      },
    }),
  });

  if (!response.ok) {
    const errBody = await response.text();
    throw new Error(
      `[gemini:${target.model}] HTTP ${response.status}: ${errBody.slice(0, 300)}`,
    );
  }

  const data = (await response.json()) as {
    candidates?: Array<{
      content?: {
        parts?: Array<{ text?: string }>;
      };
    }>;
  };

  const rawContent = data.candidates?.[0]?.content?.parts
    ?.map((part) => part.text ?? '')
    .join('')
    .trim();

  if (!rawContent) {
    throw new Error(`[gemini:${target.model}] returned an empty response`);
  }

  return rawContent;
}

async function callOpenAICompatibleRaw(
  target: LlmProviderTarget,
  systemPrompt: string,
  userPrompt: string,
  temperature = 0.4,
): Promise<string> {
  const client = new OpenAI({
    baseURL: target.baseURL,
    apiKey: target.apiKey,
    defaultHeaders: target.defaultHeaders,
  });

  let completion;
  try {
    completion = await client.chat.completions.create({
      model: target.model,
      temperature,
      response_format: { type: 'json_object' },
      messages: [
        { role: 'system', content: systemPrompt },
        { role: 'user', content: userPrompt },
      ],
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message.toLowerCase() : '';
    if (msg.includes('response_format') || msg.includes('json_object')) {
      completion = await client.chat.completions.create({
        model: target.model,
        temperature,
        messages: [
          { role: 'system', content: systemPrompt },
          { role: 'user', content: userPrompt },
        ],
      });
    } else {
      throw err;
    }
  }

  const rawContent = completion.choices[0]?.message?.content;
  if (!rawContent) {
    throw new Error(`[${target.name}:${target.model}] returned an empty response`);
  }

  return rawContent;
}

export async function generateValidatedJsonWithLlm<T>(params: {
  systemPrompt: string;
  userPrompt: string;
  schema: z.ZodType<T, z.ZodTypeDef, unknown>;
  schemaLabel: string;
  temperature?: number;
}): Promise<T> {
  const providers = getConfiguredProviders();
  if (providers.length === 0) {
    throw new Error(
      'No LLM API key is configured. Set OPENROUTER_API_KEY, GEMINI_API_KEY, or OPENAI_API_KEY in .env',
    );
  }

  const failures: string[] = [];

  for (const target of providers) {
    try {
      const rawContent =
        target.name === 'gemini'
          ? await callGeminiNativeRaw(
              target,
              params.systemPrompt,
              params.userPrompt,
              params.temperature ?? 0.4,
            )
          : await callOpenAICompatibleRaw(
              target,
              params.systemPrompt,
              params.userPrompt,
              params.temperature ?? 0.4,
            );

      const parsed = parseAndValidateWithSchema(
        target,
        rawContent,
        params.schema,
        params.schemaLabel,
      );

      if (failures.length > 0) {
        console.log(
          `[LLM] Fallback provider '${target.name}' (${target.model}) succeeded`,
        );
      }
      return parsed;
    } catch (error) {
      const msg = error instanceof Error ? error.message : String(error);
      console.warn(`[LLM:${target.name}] Failed (${target.model}): ${msg}`);
      failures.push(`${target.name}: ${msg}`);
    }
  }

  throw new Error(`All configured LLM providers failed -> ${failures.join(' | ')}`);
}

export async function analyzeScriptWithLLM(
  params: AnalyzeScriptParams,
): Promise<ScriptAnalysis> {
  return generateValidatedJsonWithLlm({
    systemPrompt: buildSystemPrompt(
      params.stylePreset,
      params.aspectRatio,
      params.lockedCharacters ?? [],
    ),
    userPrompt: `Analyze and break down the following script into scenes:\n\n${params.rawScript}`,
    schema: ScriptAnalysisSchema,
    schemaLabel: 'ScriptAnalysisSchema',
    temperature: 0.4,
  });
}
