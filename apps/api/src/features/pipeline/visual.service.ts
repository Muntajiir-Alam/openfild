import zlib from 'zlib';
import {
  AspectRatio,
  OpuscarProceduralMotif,
  getOpuscarStyle,
} from '@studio/shared-types';
import { env } from '../../config/env';

export interface GenerateImageParams {
  prompt: string;
  width: number;
  height: number;
  seed: number;
  stylePreset?: string;
}

export type VisualProviderName =
  | 'fal'
  | 'openai'
  | 'gemini'
  | 'pollinations'
  | 'opuscar'
  | 'procedural';

export interface GenerateImageResult {
  buffer: Buffer;
  mimeType: string;
  provider: VisualProviderName;
}

export interface VisualProvider {
  readonly name: VisualProviderName;
  generateImage(params: GenerateImageParams): Promise<GenerateImageResult>;
}

const MIN_VALID_IMAGE_BYTES = 5000;
const REQUEST_TIMEOUT_MS = 60_000;

export function getDimensionsForAspectRatio(aspectRatio: AspectRatio): {
  width: number;
  height: number;
} {
  if (aspectRatio === '16:9') {
    return { width: 1344, height: 768 };
  }
  return { width: 768, height: 1344 };
}

function isUsableApiKey(key: string | undefined): key is string {
  if (!key) return false;
  const trimmed = key.trim();
  if (!trimmed) return false;
  if (trimmed.includes('your-') || trimmed.includes('placeholder')) return false;
  return true;
}

async function fetchImageBufferFromUrl(
  url: string,
  timeoutMs = REQUEST_TIMEOUT_MS,
): Promise<{ buffer: Buffer; mimeType: string }> {
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const response = await fetch(url, {
      method: 'GET',
      signal: controller.signal,
      headers: { Accept: 'image/*' },
    });

    if (!response.ok) {
      throw new Error(`Image download returned HTTP ${response.status}`);
    }

    const contentType = (response.headers.get('content-type') || '').toLowerCase();
    const arrayBuffer = await response.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);

    if (buffer.length <= MIN_VALID_IMAGE_BYTES) {
      throw new Error(`Downloaded image too small (${buffer.length} bytes)`);
    }

    return {
      buffer,
      mimeType: contentType.startsWith('image/')
        ? contentType.split(';')[0]
        : 'image/jpeg',
    };
  } finally {
    clearTimeout(timeoutId);
  }
}

export class FalVisualProvider implements VisualProvider {
  public readonly name = 'fal' as const;

  constructor(
    private readonly apiKey = env.FAL_KEY.trim(),
    private readonly model = env.FAL_IMAGE_MODEL || 'fal-ai/flux/schnell',
  ) {}

  public async generateImage(params: GenerateImageParams): Promise<GenerateImageResult> {
    if (!isUsableApiKey(this.apiKey)) {
      throw new Error('FAL_KEY is not configured');
    }

    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

    try {
      const response = await fetch(`https://fal.run/${this.model}`, {
        method: 'POST',
        signal: controller.signal,
        headers: {
          Authorization: `Key ${this.apiKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          prompt: params.prompt.trim().slice(0, 1000),
          image_size: { width: params.width, height: params.height },
          num_inference_steps: 4,
          seed: params.seed,
          num_images: 1,
          enable_safety_checker: false,
          output_format: 'jpeg',
        }),
      });

      if (!response.ok) {
        const errorText = await response.text().catch(() => '');
        throw new Error(
          `fal.ai (${this.model}) returned HTTP ${response.status}: ${errorText.slice(0, 200)}`,
        );
      }

      const payload = (await response.json()) as {
        images?: Array<{ url?: string; content_type?: string }>;
      };
      const imageUrl = payload.images?.[0]?.url;
      if (!imageUrl) {
        throw new Error('fal.ai returned no image URL');
      }

      if (imageUrl.startsWith('data:image/')) {
        const [, mimePart, base64Data] =
          imageUrl.match(/^data:(image\/[a-zA-Z0-9+.-]+);base64,(.+)$/) ?? [];
        if (!base64Data) {
          throw new Error('fal.ai returned malformed data URI');
        }
        const buffer = Buffer.from(base64Data, 'base64');
        if (buffer.length <= MIN_VALID_IMAGE_BYTES) {
          throw new Error(`fal.ai returned tiny image (${buffer.length} bytes)`);
        }
        return {
          buffer,
          mimeType: mimePart || 'image/jpeg',
          provider: 'fal',
        };
      }

      const downloaded = await fetchImageBufferFromUrl(imageUrl);
      return {
        buffer: downloaded.buffer,
        mimeType: payload.images?.[0]?.content_type || downloaded.mimeType,
        provider: 'fal',
      };
    } catch (error) {
      if (error instanceof Error && error.name === 'AbortError') {
        throw new Error(`fal.ai timed out after ${REQUEST_TIMEOUT_MS}ms`);
      }
      throw error;
    } finally {
      clearTimeout(timeoutId);
    }
  }
}

export class OpenAIVisualProvider implements VisualProvider {
  public readonly name = 'openai' as const;

  constructor(private readonly apiKey = env.OPENAI_API_KEY.trim()) {}

  private resolveSize(model: string, width: number, height: number): string {
    if (width === height) return '1024x1024';
    if (model.startsWith('dall-e')) {
      return width > height ? '1792x1024' : '1024x1792';
    }
    return width > height ? '1536x1024' : '1024x1536';
  }

  public async generateImage(params: GenerateImageParams): Promise<GenerateImageResult> {
    if (!isUsableApiKey(this.apiKey)) {
      throw new Error('OPENAI_API_KEY is not configured');
    }

    const models = ['gpt-image-1', 'dall-e-3'] as const;
    let lastError: Error | null = null;

    for (const model of models) {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

      try {
        const size = this.resolveSize(model, params.width, params.height);
        const body: Record<string, unknown> = {
          model,
          prompt: params.prompt.trim().slice(0, 1000),
          n: 1,
          size,
        };
        if (model === 'dall-e-3') {
          body.response_format = 'b64_json';
        }

        const response = await fetch('https://api.openai.com/v1/images/generations', {
          method: 'POST',
          signal: controller.signal,
          headers: {
            Authorization: `Bearer ${this.apiKey}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify(body),
        });

        if (!response.ok) {
          const errorText = await response.text().catch(() => '');
          throw new Error(
            `OpenAI (${model}) returned HTTP ${response.status}: ${errorText.slice(0, 200)}`,
          );
        }

        const payload = (await response.json()) as {
          data?: Array<{ b64_json?: string; url?: string }>;
        };
        const first = payload.data?.[0];
        if (!first) {
          throw new Error(`OpenAI (${model}) returned empty data`);
        }

        if (first.b64_json) {
          const buffer = Buffer.from(first.b64_json, 'base64');
          if (buffer.length <= MIN_VALID_IMAGE_BYTES) {
            throw new Error(`OpenAI (${model}) returned tiny payload`);
          }
          return {
            buffer,
            mimeType: 'image/png',
            provider: 'openai',
          };
        }

        if (first.url) {
          const downloaded = await fetchImageBufferFromUrl(first.url);
          return {
            ...downloaded,
            provider: 'openai',
          };
        }

        throw new Error(`OpenAI (${model}) returned neither b64_json nor url`);
      } catch (err) {
        lastError = err instanceof Error ? err : new Error(String(err));
      } finally {
        clearTimeout(timeoutId);
      }
    }

    throw lastError ?? new Error('OpenAI image generation failed');
  }
}

export class GeminiVisualProvider implements VisualProvider {
  public readonly name = 'gemini' as const;

  constructor(private readonly apiKey = env.GEMINI_API_KEY.trim()) {}

  private resolveAspectRatio(width: number, height: number): '9:16' | '16:9' | '1:1' {
    if (width === height) return '1:1';
    return width > height ? '16:9' : '9:16';
  }

  public async generateImage(params: GenerateImageParams): Promise<GenerateImageResult> {
    if (!isUsableApiKey(this.apiKey)) {
      throw new Error('GEMINI_API_KEY is not configured');
    }

    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

    try {
      const aspectRatio = this.resolveAspectRatio(params.width, params.height);
      const response = await fetch(
        'https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash-image:generateContent',
        {
          method: 'POST',
          signal: controller.signal,
          headers: {
            'x-goog-api-key': this.apiKey,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            contents: [{ parts: [{ text: params.prompt.trim().slice(0, 1000) }] }],
            generationConfig: {
              imageConfig: { aspectRatio },
            },
          }),
        },
      );

      if (!response.ok) {
        const errorText = await response.text().catch(() => '');
        throw new Error(
          `Gemini image returned HTTP ${response.status}: ${errorText.slice(0, 200)}`,
        );
      }

      const payload = (await response.json()) as {
        candidates?: Array<{
          content?: {
            parts?: Array<{
              inlineData?: { data?: string; mimeType?: string };
            }>;
          };
        }>;
      };

      const parts = payload.candidates?.[0]?.content?.parts ?? [];
      const imagePart = parts.find((part) => Boolean(part.inlineData?.data));
      const b64 = imagePart?.inlineData?.data;
      if (!b64) {
        throw new Error('Gemini returned no inline image data');
      }

      const buffer = Buffer.from(b64, 'base64');
      if (buffer.length <= MIN_VALID_IMAGE_BYTES) {
        throw new Error(`Gemini returned tiny payload (${buffer.length} bytes)`);
      }

      return {
        buffer,
        mimeType: imagePart?.inlineData?.mimeType || 'image/png',
        provider: 'gemini',
      };
    } catch (error) {
      if (error instanceof Error && error.name === 'AbortError') {
        throw new Error(`Gemini image timed out after ${REQUEST_TIMEOUT_MS}ms`);
      }
      throw error;
    } finally {
      clearTimeout(timeoutId);
    }
  }
}

export class PollinationsProvider implements VisualProvider {
  public readonly name = 'pollinations' as const;
  private readonly timeoutMs = 35_000;
  private readonly maxPromptLength = 450;

  private async fetchEndpoint(
    url: string,
    label: string,
    apiKey?: string,
  ): Promise<GenerateImageResult> {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), this.timeoutMs);

    try {
      const headers: Record<string, string> = { Accept: 'image/*' };
      if (apiKey) {
        headers.Authorization = `Bearer ${apiKey}`;
      }

      const response = await fetch(url, {
        method: 'GET',
        signal: controller.signal,
        headers,
      });

      if (!response.ok) {
        throw new Error(
          `Pollinations API (${label}) returned HTTP ${response.status} (${response.statusText})`,
        );
      }

      const contentType = (response.headers.get('content-type') || '').toLowerCase();
      if (!contentType.startsWith('image/')) {
        throw new Error(
          `Pollinations API (${label}) returned non-image content-type: '${contentType || 'unknown'}'`,
        );
      }

      const arrayBuffer = await response.arrayBuffer();
      const buffer = Buffer.from(arrayBuffer);

      if (buffer.length <= MIN_VALID_IMAGE_BYTES) {
        throw new Error(
          `Pollinations API (${label}) returned suspiciously small payload (${buffer.length} bytes)`,
        );
      }

      return {
        buffer,
        mimeType: contentType.split(';')[0] || 'image/jpeg',
        provider: 'pollinations',
      };
    } catch (error) {
      if (error instanceof Error && error.name === 'AbortError') {
        throw new Error(`Pollinations (${label}) timed out after ${this.timeoutMs}ms`);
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

    const encoded = encodeURIComponent(cleanPrompt);
    const apiKey = isUsableApiKey(env.POLLINATIONS_API_KEY)
      ? env.POLLINATIONS_API_KEY.trim()
      : undefined;

    const attempts: Array<{ url: string; label: string; key?: string }> = apiKey
      ? [
          {
            url: `https://gen.pollinations.ai/image/${encoded}?width=${params.width}&height=${params.height}&model=flux&nologo=true&seed=${params.seed}`,
            label: 'gen:flux',
            key: apiKey,
          },
          {
            url: `https://gen.pollinations.ai/image/${encoded}?width=${params.width}&height=${params.height}&model=zimage&nologo=true&seed=${params.seed}`,
            label: 'gen:zimage',
            key: apiKey,
          },
        ]
      : [
          {
            url: `https://gen.pollinations.ai/image/${encoded}?width=${params.width}&height=${params.height}&model=flux&nologo=true&seed=${params.seed}`,
            label: 'gen:flux',
          },
          {
            url: `https://image.pollinations.ai/prompt/${encoded}?width=${params.width}&height=${params.height}&model=flux&nologo=true&enhance=false&seed=${params.seed}`,
            label: 'legacy:flux',
          },
        ];

    let lastError: Error | null = null;
    for (const attempt of attempts) {
      try {
        return await this.fetchEndpoint(attempt.url, attempt.label, attempt.key);
      } catch (err) {
        lastError = err instanceof Error ? err : new Error(String(err));
      }
    }

    throw lastError ?? new Error('Pollinations visual generation failed');
  }
}

const CRC32_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let i = 0; i < 256; i++) {
    let c = i;
    for (let k = 0; k < 8; k++) {
      c = (c & 1) !== 0 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
    table[i] = c >>> 0;
  }
  return table;
})();

function crc32(buf: Buffer): number {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    c = CRC32_TABLE[(c ^ buf[i]!) & 0xff]! ^ (c >>> 8);
  }
  return (c ^ 0xffffffff) >>> 0;
}

function makePngChunk(type: string, data: Buffer): Buffer {
  const len = Buffer.allocUnsafe(4);
  len.writeUInt32BE(data.length, 0);
  const typeBuf = Buffer.from(type, 'ascii');
  const crcInput = Buffer.concat([typeBuf, data]);
  const crcBuf = Buffer.allocUnsafe(4);
  crcBuf.writeUInt32BE(crc32(crcInput), 0);
  return Buffer.concat([len, typeBuf, data, crcBuf]);
}

function selectMoodColors(
  prompt: string,
  seed: number,
  stylePreset?: string,
): {
  top: [number, number, number];
  bottom: [number, number, number];
  glow: [number, number, number];
  motif: OpuscarProceduralMotif;
} {
  if (stylePreset && stylePreset.trim()) {
    const style = getOpuscarStyle(stylePreset);
    return {
      top: style.proceduralTheme.topRgb,
      bottom: style.proceduralTheme.bottomRgb,
      glow: style.proceduralTheme.glowRgb,
      motif: style.proceduralTheme.motif,
    };
  }

  const lower = prompt.toLowerCase();
  if (/cyber|neon|tech|ai|future|matrix|code/.test(lower)) {
    return {
      top: [8, 18, 30],
      bottom: [15, 34, 46],
      glow: [34, 197, 94],
      motif: 'terminal',
    };
  }
  if (/history|ancient|empire|war|battle|kingdom|warm|gold/.test(lower)) {
    return {
      top: [26, 17, 11],
      bottom: [58, 35, 19],
      glow: [245, 158, 11],
      motif: 'vignette',
    };
  }
  if (/money|finance|business|stock|wealth|billion|growth/.test(lower)) {
    return {
      top: [9, 24, 16],
      bottom: [18, 48, 32],
      glow: [34, 197, 94],
      motif: 'telemetry',
    };
  }
  const hueShift = Math.abs(seed) % 3;
  if (hueShift === 0) {
    return {
      top: [12, 20, 15],
      bottom: [25, 44, 34],
      glow: [34, 197, 94],
      motif: 'vignette',
    };
  }
  if (hueShift === 1) {
    return {
      top: [14, 18, 30],
      bottom: [34, 42, 68],
      glow: [56, 189, 248],
      motif: 'blueprint',
    };
  }
  return {
    top: [24, 15, 28],
    bottom: [52, 28, 56],
    glow: [244, 114, 182],
    motif: 'risograph',
  };
}

function computeMotifOverlay(
  motif: OpuscarProceduralMotif,
  x: number,
  y: number,
  width: number,
  height: number,
  seed: number,
): number {
  const nx = x / width;
  const ny = y / height;

  switch (motif) {
    case 'blueprint': {
      const minorGrid = x % 48 === 0 || y % 48 === 0 ? 0.08 : 0;
      const majorGrid = x % 192 === 0 || y % 192 === 0 ? 0.16 : 0;
      const cx = width >> 1;
      const cy = height >> 1;
      const cross =
        (Math.abs(x - cx) < 2 && Math.abs(y - cy) < 90) ||
        (Math.abs(y - cy) < 2 && Math.abs(x - cx) < 90)
          ? 0.25
          : 0;
      return minorGrid + majorGrid + cross;
    }
    case 'terminal': {
      const scanline = y % 4 === 0 ? 0.09 : 0;
      const margin = 36;
      const border =
        (x === margin || x === width - margin) && y >= margin && y <= height - margin
          ? 0.28
          : (y === margin || y === height - margin) && x >= margin && x <= width - margin
            ? 0.28
            : 0;
      return scanline + border;
    }
    case 'swiss': {
      const blockY = 0.16 + ((Math.abs(seed) % 3) * 0.2);
      const inBand = nx > 0.1 && nx < 0.42 && ny > blockY && ny < blockY + 0.22;
      const circleDist = Math.hypot((nx - 0.72) * (width / height), ny - 0.54);
      const inDisc = circleDist < 0.18;
      return (inBand ? 0.22 : 0) + (inDisc ? 0.18 : 0);
    }
    case 'risograph': {
      const dot = (x % 10 < 3 && y % 10 < 3) ? 0.11 : 0;
      const frame =
        x > 28 && x < width - 28 && (y === 28 || y === height - 28) ? 0.18 : 0;
      return dot + frame;
    }
    case 'telemetry': {
      const dist = Math.hypot((nx - 0.5) * (width / height), ny - 0.5);
      const ring =
        Math.abs(dist - 0.18) < 0.004 ||
        Math.abs(dist - 0.34) < 0.004 ||
        Math.abs(dist - 0.5) < 0.003
          ? 0.22
          : 0;
      const cross = Math.abs(nx - 0.5) < 0.002 || Math.abs(ny - 0.5) < 0.002 ? 0.1 : 0;
      return ring + cross;
    }
    case 'chalk': {
      const dashedBorder =
        ((x === 40 || x === width - 40) && y % 18 < 10) ||
        ((y === 40 || y === height - 40) && x % 18 < 10)
          ? 0.2
          : 0;
      return dashedBorder;
    }
    case 'paper': {
      const wave1 = 0.68 + 0.04 * Math.sin(nx * 5 + (seed % 7));
      const wave2 = 0.8 + 0.03 * Math.cos(nx * 4 + (seed % 5));
      if (ny > wave2) return -0.14;
      if (ny > wave1) return 0.08;
      return 0;
    }
    case 'vignette':
    default:
      return 0;
  }
}

/**
 * Zero-dependency Lemo-Opuscar procedural PNG generator.
 * Synthesizes style-matched geometric motifs, lighting, and grain purely in code
 * when VISUAL_PROVIDER=opuscar or when all external AI image APIs fail.
 */
export function generateProceduralBackdropPng(params: GenerateImageParams): Buffer {
  const { width, height, seed, prompt, stylePreset } = params;
  const { top, bottom, glow, motif } = selectMoodColors(prompt, seed, stylePreset);
  const stride = 1 + width * 3;
  const raw = Buffer.allocUnsafe(stride * height);

  const glowX = 0.25 + ((Math.abs(seed) % 50) / 100);
  const glowY = 0.28 + ((Math.abs(seed >> 4) % 44) / 100);

  let rng = (seed >>> 0) || 1337;
  for (let y = 0; y < height; y++) {
    const rowOffset = y * stride;
    raw[rowOffset] = 0; // PNG filter type 0
    const ny = y / height;

    for (let x = 0; x < width; x++) {
      const nx = x / width;
      const t = Math.min(1, Math.max(0, 0.65 * ny + 0.35 * nx));

      const dx = nx - glowX;
      const dy = (ny - glowY) * (height / width);
      const distSq = dx * dx + dy * dy;
      const glowFactor = Math.exp(-distSq * 3.8) * 0.42;

      const edgeDist = Math.hypot(nx - 0.5, ny - 0.5);
      const vignette = Math.max(0.55, 1 - edgeDist * 0.55);

      const motifBoost = computeMotifOverlay(motif, x, y, width, height, seed);

      rng = (Math.imul(rng, 1664525) + 1013904223) >>> 0;
      const grain = ((rng >>> 24) & 7) - 3;

      const baseR = (top[0] + (bottom[0] - top[0]) * t) * (1 - glowFactor) + glow[0] * glowFactor;
      const baseG = (top[1] + (bottom[1] - top[1]) * t) * (1 - glowFactor) + glow[1] * glowFactor;
      const baseB = (top[2] + (bottom[2] - top[2]) * t) * (1 - glowFactor) + glow[2] * glowFactor;

      const r = Math.min(
        255,
        Math.max(
          0,
          Math.round((baseR + (motifBoost >= 0 ? glow[0] * motifBoost : baseR * motifBoost)) * vignette + grain),
        ),
      );
      const g = Math.min(
        255,
        Math.max(
          0,
          Math.round((baseG + (motifBoost >= 0 ? glow[1] * motifBoost : baseG * motifBoost)) * vignette + grain),
        ),
      );
      const b = Math.min(
        255,
        Math.max(
          0,
          Math.round((baseB + (motifBoost >= 0 ? glow[2] * motifBoost : baseB * motifBoost)) * vignette + grain),
        ),
      );

      const pxOffset = rowOffset + 1 + x * 3;
      raw[pxOffset] = r;
      raw[pxOffset + 1] = g;
      raw[pxOffset + 2] = b;
    }
  }

  const ihdr = Buffer.allocUnsafe(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 2; // RGB color type
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;

  const signature = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  const compressed = zlib.deflateSync(raw, { level: 3 });

  return Buffer.concat([
    signature,
    makePngChunk('IHDR', ihdr),
    makePngChunk('IDAT', compressed),
    makePngChunk('IEND', Buffer.alloc(0)),
  ]);
}

export class OpuscarProceduralProvider implements VisualProvider {
  public readonly name = 'opuscar' as const;

  public async generateImage(params: GenerateImageParams): Promise<GenerateImageResult> {
    return {
      buffer: generateProceduralBackdropPng(params),
      mimeType: 'image/png',
      provider: 'opuscar',
    };
  }
}

export class VisualService {
  private readonly providers: VisualProvider[];

  constructor(preferredProvider = env.VISUAL_PROVIDER) {
    if (preferredProvider === 'opuscar') {
      this.providers = [new OpuscarProceduralProvider()];
      return;
    }

    const fal = isUsableApiKey(env.FAL_KEY) ? new FalVisualProvider() : null;
    const openai = isUsableApiKey(env.OPENAI_API_KEY) ? new OpenAIVisualProvider() : null;
    const gemini = isUsableApiKey(env.GEMINI_API_KEY) ? new GeminiVisualProvider() : null;
    const pollinations = new PollinationsProvider();

    const byName: Record<
      Exclude<VisualProviderName, 'procedural' | 'opuscar'>,
      VisualProvider | null
    > = {
      fal,
      openai,
      gemini,
      pollinations,
    };

    const order: Array<Exclude<VisualProviderName, 'procedural' | 'opuscar'>> = [];

    if (preferredProvider !== 'auto') {
      order.push(preferredProvider);
    } else if (isUsableApiKey(env.POLLINATIONS_API_KEY)) {
      order.push('pollinations');
    }

    for (const candidate of ['fal', 'openai', 'gemini', 'pollinations'] as const) {
      if (!order.includes(candidate)) {
        order.push(candidate);
      }
    }

    // If Pollinations was requested without a key while keyed AI providers exist,
    // put keyed providers ahead of anonymous Pollinations so we avoid needless 402 delays.
    if (
      preferredProvider === 'pollinations' &&
      !isUsableApiKey(env.POLLINATIONS_API_KEY) &&
      (fal || openai || gemini)
    ) {
      const reordered = order.filter((name) => name !== 'pollinations');
      reordered.push('pollinations');
      this.providers = reordered
        .map((name) => byName[name])
        .filter((provider): provider is VisualProvider => Boolean(provider));
    } else {
      this.providers = order
        .map((name) => byName[name])
        .filter((provider): provider is VisualProvider => Boolean(provider));
    }
  }

  public async generateSceneImage(params: {
    prompt: string;
    aspectRatio: AspectRatio;
    seed: number;
    stylePreset?: string;
  }): Promise<GenerateImageResult> {
    const { width, height } = getDimensionsForAspectRatio(params.aspectRatio);
    const request: GenerateImageParams = {
      prompt: params.prompt,
      width,
      height,
      seed: params.seed,
      stylePreset: params.stylePreset,
    };

    const failures: string[] = [];

    for (const provider of this.providers) {
      try {
        const result = await provider.generateImage(request);
        if (failures.length > 0) {
          console.info(
            `[VisualService] Succeeded with ${provider.name} after fallback from: ${failures.join(' | ')}`,
          );
        }
        return result;
      } catch (err) {
        const msg = err instanceof Error ? err.message : String(err);
        failures.push(`${provider.name}: ${msg}`);
        console.warn(`[VisualService] Provider '${provider.name}' failed: ${msg}`);
      }
    }

    console.warn(
      `[VisualService] All remote visual providers failed (${failures.join(' | ')}). Generating Lemo-Opuscar procedural backdrop fallback.`,
    );
    return {
      buffer: generateProceduralBackdropPng(request),
      mimeType: 'image/png',
      provider: 'procedural',
    };
  }
}

let visualServiceInstance: VisualService | null = null;

export function getVisualService(): VisualService {
  if (!visualServiceInstance) {
    visualServiceInstance = new VisualService();
  }
  return visualServiceInstance;
}
