import { AspectRatio } from '@studio/shared-types';
import { env } from '../../config/env';

export interface GenerateImageParams {
  prompt: string;
  width: number;
  height: number;
  seed: number;
}

export interface GenerateImageResult {
  buffer: Buffer;
  mimeType: string;
}

export interface VisualProvider {
  generateImage(params: GenerateImageParams): Promise<GenerateImageResult>;
}

export function getDimensionsForAspectRatio(aspectRatio: AspectRatio): {
  width: number;
  height: number;
} {
  if (aspectRatio === '16:9') {
    return { width: 1344, height: 768 };
  }
  return { width: 768, height: 1344 };
}

export class PollinationsProvider implements VisualProvider {
  private readonly timeoutMs = 60_000;
  private readonly maxPromptLength = 450;

  private async fetchWithModel(
    prompt: string,
    params: GenerateImageParams,
    model: string,
  ): Promise<GenerateImageResult> {
    const url = `https://image.pollinations.ai/prompt/${encodeURIComponent(prompt)}?width=${params.width}&height=${params.height}&model=${model}&nologo=true&enhance=false&seed=${params.seed}`;

    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), this.timeoutMs);

    try {
      const response = await fetch(url, {
        method: 'GET',
        signal: controller.signal,
        headers: {
          Accept: 'image/*',
        },
      });

      if (!response.ok) {
        throw new Error(
          `Pollinations API (${model}) returned HTTP ${response.status} (${response.statusText})`,
        );
      }

      const contentType = (response.headers.get('content-type') || '').toLowerCase();
      if (!contentType.startsWith('image/')) {
        throw new Error(
          `Pollinations API (${model}) returned non-image content-type: '${contentType || 'unknown'}'`,
        );
      }

      const arrayBuffer = await response.arrayBuffer();
      const buffer = Buffer.from(arrayBuffer);

      if (buffer.length <= 5000) {
        throw new Error(
          `Pollinations API (${model}) returned suspiciously small payload (${buffer.length} bytes)`,
        );
      }

      return {
        buffer,
        mimeType: contentType.split(';')[0] || 'image/jpeg',
      };
    } catch (error) {
      if (error instanceof Error && error.name === 'AbortError') {
        throw new Error(`Pollinations (${model}) timed out after ${this.timeoutMs}ms`);
      }
      throw error;
    } finally {
      clearTimeout(timeoutId);
    }
  }

  public async generateImage(params: GenerateImageParams): Promise<GenerateImageResult> {
    const cleanPrompt = params.prompt.trim().slice(0, this.maxPromptLength);
    if (!cleanPrompt) {
      throw new Error('Cannot generate visual with an empty prompt');
    }

    try {
      return await this.fetchWithModel(cleanPrompt, params, 'flux');
    } catch (primaryError) {
      console.warn(
        `[Visual:Pollinations] flux failed, retrying with turbo fallback: ${
          primaryError instanceof Error ? primaryError.message : String(primaryError)
        }`,
      );
      return await this.fetchWithModel(cleanPrompt, params, 'turbo');
    }
  }
}

export class FalVisualProviderStub implements VisualProvider {
  public async generateImage(_params: GenerateImageParams): Promise<GenerateImageResult> {
    throw new Error(
      'FalVisualProvider is not yet configured. Set VISUAL_PROVIDER=pollinations for zero-cost generation.',
    );
  }
}

export class VisualService {
  private readonly provider: VisualProvider;

  constructor(providerName = env.VISUAL_PROVIDER) {
    this.provider =
      providerName === 'fal'
        ? new FalVisualProviderStub()
        : new PollinationsProvider();
  }

  public async generateSceneImage(params: {
    prompt: string;
    aspectRatio: AspectRatio;
    seed: number;
  }): Promise<GenerateImageResult> {
    const { width, height } = getDimensionsForAspectRatio(params.aspectRatio);
    return this.provider.generateImage({
      prompt: params.prompt,
      width,
      height,
      seed: params.seed,
    });
  }
}

let visualServiceInstance: VisualService | null = null;

export function getVisualService(): VisualService {
  if (!visualServiceInstance) {
    visualServiceInstance = new VisualService();
  }
  return visualServiceInstance;
}
