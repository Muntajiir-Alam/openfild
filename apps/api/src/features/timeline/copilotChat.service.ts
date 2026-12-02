import { z } from 'zod';
import {
  CopilotChatMessageInput,
  CopilotChatResponse,
} from '@studio/shared-types';
import { getStorageService } from '../../config/storage';
import { findOwnedProject } from '../auth/ownership';
import { generateValidatedJsonWithLlm } from '../pipeline/llm.service';
import { getVisualService } from '../pipeline/visual.service';
import { SceneModel } from '../scenes/scene.model';

const CopilotChatPlanSchema = z.object({
  replyMarkdown: z.string().min(2).max(4000),
  summary: z.string().max(200).optional(),
  imageBriefs: z
    .array(
      z.object({
        caption: z.string().min(2).max(160),
        prompt: z.string().min(5).max(800),
      }),
    )
    .max(2)
    .default([]),
});

export async function runCopilotVisualChat(params: {
  projectId: string;
  message: string;
  history?: CopilotChatMessageInput[];
  generateImages?: boolean;
  userId?: string;
}): Promise<CopilotChatResponse> {
  const { projectId, message, history = [], generateImages = true, userId } = params;
  const project = await findOwnedProject(projectId, userId);

  const scenes = await SceneModel.find({ projectId: project._id })
    .sort({ orderIndex: 1 })
    .limit(12);

  const sceneSummary = scenes
    .map(
      (s) =>
        `Scene #${s.orderIndex}: narration="${s.narrationText.slice(0, 120)}" | visualPrompt="${s.visualPrompt.slice(0, 120)}"`,
    )
    .join('\n');

  const recentHistory = history
    .slice(-6)
    .map((m) => `${m.role.toUpperCase()}: ${m.content.slice(0, 400)}`)
    .join('\n');

  const systemPrompt = `You are Openfild's Creative Director & Visual AI Assistant (like ChatGPT with built-in image generation).
Help the creator with anything they ask: explain concepts clearly, suggest viral hooks, refine storyboards, critique visuals, design thumbnails, or write scene ideas.
Reply in the same language style the user asks in (English, Hindi, or Hinglish) cleanly using concise markdown formatting.

PROJECT CONTEXT:
- Title: ${project.title}
- Style Preset: ${project.stylePreset}
- Aspect Ratio: ${project.aspectRatio}
- Scenes:
${sceneSummary || '(No scenes yet)'}

VISUAL EXPLANATION RULE:
Whenever the user asks to explain a concept, show an example, visualize a scene, design a thumbnail/diagram, or when 1–2 visual illustrations will make your reply dramatically clearer (and generateImages=${String(generateImages)}), include 1 or 2 concrete entries in "imageBriefs" with rich English generation prompts matching the project style "${project.stylePreset}".
If the user only asks a quick factual yes/no question that needs no picture, "imageBriefs" can be [].

STRICT JSON OUTPUT FORMAT:
{
  "replyMarkdown": "Clear, helpful markdown response...",
  "summary": "Short 4-8 word topic summary",
  "imageBriefs": [
    { "caption": "Short human label under image", "prompt": "Detailed visual prompt for image generation..." }
  ]
}
Return ONLY valid JSON.`;

  const userPrompt = `${recentHistory ? `RECENT CHAT:\n${recentHistory}\n\n` : ''}USER MESSAGE:\n${message.trim()}`;

  const plan = await generateValidatedJsonWithLlm({
    systemPrompt,
    userPrompt,
    schema: CopilotChatPlanSchema,
    schemaLabel: 'CopilotChatPlanSchema',
    temperature: 0.4,
  });

  const images: CopilotChatResponse['images'] = [];

  if (generateImages && plan.imageBriefs.length > 0) {
    const visualService = getVisualService();
    const storage = getStorageService();
    const baseSeed = Date.now() % 1_000_000;

    const generated = await Promise.allSettled(
      plan.imageBriefs.slice(0, 2).map(async (brief, idx) => {
        const res = await visualService.generateSceneImage({
          prompt: brief.prompt,
          aspectRatio: project.aspectRatio,
          seed: baseSeed + idx * 71,
          stylePreset: project.stylePreset,
        });
        const ext = res.mimeType.includes('png') ? 'png' : 'jpg';
        const key = `projects/${projectId}/copilot/chat_${Date.now()}_${idx}.${ext}`;
        const url = await storage.saveFile(res.buffer, key);
        return {
          url,
          caption: brief.caption,
          prompt: brief.prompt,
          provider: res.provider,
        };
      }),
    );

    for (const item of generated) {
      if (item.status === 'fulfilled') {
        images.push(item.value);
      }
    }
  }

  return {
    replyMarkdown: plan.replyMarkdown,
    images,
    summary: plan.summary,
  };
}
