import { execFile } from 'child_process';
import fsSync from 'fs';
import fs from 'fs/promises';
import os from 'os';
import path from 'path';
import { promisify } from 'util';
import { VoicePreset, WordTimestamp } from '@studio/shared-types';
import { env } from '../../config/env';

const execFileAsync = promisify(execFile);

export const CURATED_VOICES: VoicePreset[] = [
  // ── Hindi ───────────────────────────────────────────────────────────────────
  {
    id: 'hi-IN-MadhurNeural',
    name: 'Madhur (Hindi Male)',
    language: 'hi-IN',
    gender: 'Male',
    provider: 'edge-tts',
    styleNote: 'Warm, clear Hindi & Hinglish narration',
    sampleText: 'नमस्ते, मैं माधुर हूँ। आपका स्वागत है।',
    tags: ['hindi', 'male', 'warm'],
  },
  {
    id: 'hi-IN-SwaraNeural',
    name: 'Swara (Hindi Female)',
    language: 'hi-IN',
    gender: 'Female',
    provider: 'edge-tts',
    styleNote: 'Expressive Hindi & Hinglish storytelling',
    sampleText: 'नमस्ते, मैं स्वरा हूँ। आज की कहानी शुरू करते हैं।',
    tags: ['hindi', 'female', 'expressive'],
  },
  // ── English (US) ────────────────────────────────────────────────────────────
  {
    id: 'en-US-ChristopherNeural',
    name: 'Christopher (English Male)',
    language: 'en-US',
    gender: 'Male',
    provider: 'edge-tts',
    styleNote: 'Authoritative documentary & explainer tone',
    sampleText: "Welcome. I'm Christopher, your guide for today's story.",
    tags: ['english', 'male', 'documentary'],
  },
  {
    id: 'en-US-AriaNeural',
    name: 'Aria (English Female)',
    language: 'en-US',
    gender: 'Female',
    provider: 'edge-tts',
    styleNote: 'Natural, crisp viral Shorts & Reels voice',
    sampleText: "Hey! I'm Aria. Let's dive right in.",
    tags: ['english', 'female', 'viral'],
  },
  {
    id: 'en-US-GuyNeural',
    name: 'Guy (English Male · News)',
    language: 'en-US',
    gender: 'Male',
    provider: 'edge-tts',
    styleNote: 'Confident broadcast news delivery',
    sampleText: "Good evening. I'm Guy with tonight's top stories.",
    tags: ['english', 'male', 'news'],
  },
  {
    id: 'en-US-JennyNeural',
    name: 'Jenny (English Female · Friendly)',
    language: 'en-US',
    gender: 'Female',
    provider: 'edge-tts',
    styleNote: 'Warm & conversational social media narrator',
    sampleText: "Hi there! I'm Jenny and I love sharing stories.",
    tags: ['english', 'female', 'friendly'],
  },
  // ── English (India) ──────────────────────────────────────────────────────────
  {
    id: 'en-IN-PrabhatNeural',
    name: 'Prabhat (Indian English Male)',
    language: 'en-IN',
    gender: 'Male',
    provider: 'edge-tts',
    styleNote: 'Clear Indian English tech & finance delivery',
    sampleText: "Hello, I'm Prabhat. Let's explore this topic together.",
    tags: ['english', 'indian', 'male'],
  },
  {
    id: 'en-IN-NeerjaNeural',
    name: 'Neerja (Indian English Female)',
    language: 'en-IN',
    gender: 'Female',
    provider: 'edge-tts',
    styleNote: 'Friendly Indian English narration',
    sampleText: "Hello! I'm Neerja. Welcome to today's video.",
    tags: ['english', 'indian', 'female'],
  },
  // ── English (UK) ─────────────────────────────────────────────────────────────
  {
    id: 'en-GB-RyanNeural',
    name: 'Ryan (British English Male)',
    language: 'en-GB',
    gender: 'Male',
    provider: 'edge-tts',
    styleNote: 'Cinematic British documentary voice',
    sampleText: "Greetings. I'm Ryan. Let us begin our journey.",
    tags: ['english', 'british', 'male', 'cinematic'],
  },
  {
    id: 'en-GB-SoniaNeural',
    name: 'Sonia (British English Female)',
    language: 'en-GB',
    gender: 'Female',
    provider: 'edge-tts',
    styleNote: 'Refined BBC-style narration',
    sampleText: "Hello, I'm Sonia. Welcome to today's documentary.",
    tags: ['english', 'british', 'female'],
  },
  {
    id: 'en-AU-NatashaNeural',
    name: 'Natasha (Australian English Female)',
    language: 'en-AU',
    gender: 'Female',
    provider: 'edge-tts',
    styleNote: 'Upbeat Australian accent for lifestyle content',
    sampleText: "G'day! I'm Natasha. Let's get started!",
    tags: ['english', 'australian', 'female'],
  },
  {
    id: 'en-AU-WilliamNeural',
    name: 'William (Australian English Male)',
    language: 'en-AU',
    gender: 'Male',
    provider: 'edge-tts',
    styleNote: 'Relaxed Australian tone for vlogs & travel',
    sampleText: "Hey mate, I'm William. Let's dive into this.",
    tags: ['english', 'australian', 'male'],
  },
  // ── Urdu ─────────────────────────────────────────────────────────────────────
  {
    id: 'ur-PK-AsadNeural',
    name: 'Asad (Urdu Male)',
    language: 'ur-PK',
    gender: 'Male',
    provider: 'edge-tts',
    styleNote: 'Smooth Urdu narration for Islamic & Pak content',
    sampleText: 'السلام علیکم۔ میں اسد ہوں۔ خوش آمدید۔',
    tags: ['urdu', 'male'],
  },
  {
    id: 'ur-PK-UzmaNeural',
    name: 'Uzma (Urdu Female)',
    language: 'ur-PK',
    gender: 'Female',
    provider: 'edge-tts',
    styleNote: 'Warm Urdu storytelling voice',
    sampleText: 'السلام علیکم۔ میں عظمیٰ ہوں۔ آج کی کہانی شروع کرتے ہیں۔',
    tags: ['urdu', 'female'],
  },
  // ── Bengali ───────────────────────────────────────────────────────────────────
  {
    id: 'bn-IN-BashkarNeural',
    name: 'Bashkar (Bengali Male)',
    language: 'bn-IN',
    gender: 'Male',
    provider: 'edge-tts',
    styleNote: 'Clear Bengali narration for educational content',
    sampleText: 'নমস্কার, আমি বাশকর। আজকের বিষয়ে আলোচনা শুরু করি।',
    tags: ['bengali', 'male'],
  },
  {
    id: 'bn-IN-TanishaaNeural',
    name: 'Tanishaa (Bengali Female)',
    language: 'bn-IN',
    gender: 'Female',
    provider: 'edge-tts',
    styleNote: 'Expressive Bengali storytelling',
    sampleText: 'নমস্কার, আমি তানিশা। স্বাগতম।',
    tags: ['bengali', 'female'],
  },
  // ── Tamil ─────────────────────────────────────────────────────────────────────
  {
    id: 'ta-IN-ValluvarNeural',
    name: 'Valluvar (Tamil Male)',
    language: 'ta-IN',
    gender: 'Male',
    provider: 'edge-tts',
    styleNote: 'Classical Tamil narration for documentary & news',
    sampleText: 'வணக்கம், நான் வள்ளுவர். இன்றைய கதை தொடங்குவோம்.',
    tags: ['tamil', 'male'],
  },
  {
    id: 'ta-IN-PallaviNeural',
    name: 'Pallavi (Tamil Female)',
    language: 'ta-IN',
    gender: 'Female',
    provider: 'edge-tts',
    styleNote: 'Melodic Tamil voice for lifestyle & cooking',
    sampleText: 'வணக்கம், நான் பல்லவி. உங்களை வரவேற்கிறேன்.',
    tags: ['tamil', 'female'],
  },
  // ── Telugu ────────────────────────────────────────────────────────────────────
  {
    id: 'te-IN-MohanNeural',
    name: 'Mohan (Telugu Male)',
    language: 'te-IN',
    gender: 'Male',
    provider: 'edge-tts',
    styleNote: 'Deep Telugu voice for news & explainers',
    sampleText: 'నమస్కారం, నేను మోహన్. ఈరోజు కథ ప్రారంభిద్దాం.',
    tags: ['telugu', 'male'],
  },
  {
    id: 'te-IN-ShrutiNeural',
    name: 'Shruti (Telugu Female)',
    language: 'te-IN',
    gender: 'Female',
    provider: 'edge-tts',
    styleNote: 'Warm Telugu narration for education',
    sampleText: 'నమస్కారం, నేను శ్రుతి. స్వాగతం.',
    tags: ['telugu', 'female'],
  },
];

const LEGACY_VOICE_FALLBACK: Record<string, string> = {
  eleven_rachel: 'en-US-AriaNeural',
  eleven_adam: 'en-US-ChristopherNeural',
  eleven_bella: 'en-US-AriaNeural',
  eleven_antoni: 'en-US-ChristopherNeural',
};

const GEMINI_VOICE_MAP: Record<string, string> = {
  'hi-IN-MadhurNeural': 'Orus',
  'hi-IN-SwaraNeural': 'Aoede',
  'en-US-ChristopherNeural': 'Fenrir',
  'en-US-AriaNeural': 'Kore',
  'en-US-GuyNeural': 'Fenrir',
  'en-US-JennyNeural': 'Leda',
  'en-IN-PrabhatNeural': 'Puck',
  'en-IN-NeerjaNeural': 'Leda',
  'en-GB-RyanNeural': 'Charon',
  'en-GB-SoniaNeural': 'Aoede',
  'en-AU-NatashaNeural': 'Kore',
  'en-AU-WilliamNeural': 'Puck',
  'ur-PK-AsadNeural': 'Orus',
  'ur-PK-UzmaNeural': 'Aoede',
  'bn-IN-BashkarNeural': 'Puck',
  'bn-IN-TanishaaNeural': 'Leda',
  'ta-IN-ValluvarNeural': 'Orus',
  'ta-IN-PallaviNeural': 'Kore',
  'te-IN-MohanNeural': 'Charon',
  'te-IN-ShrutiNeural': 'Aoede',
};

const OPENAI_VOICE_MAP: Record<string, string> = {
  'hi-IN-MadhurNeural': 'onyx',
  'hi-IN-SwaraNeural': 'nova',
  'en-US-ChristopherNeural': 'ash',
  'en-US-AriaNeural': 'nova',
  'en-US-GuyNeural': 'ash',
  'en-US-JennyNeural': 'shimmer',
  'en-IN-PrabhatNeural': 'echo',
  'en-IN-NeerjaNeural': 'shimmer',
  'en-GB-RyanNeural': 'onyx',
  'en-GB-SoniaNeural': 'nova',
  'en-AU-NatashaNeural': 'nova',
  'en-AU-WilliamNeural': 'echo',
  'ur-PK-AsadNeural': 'onyx',
  'ur-PK-UzmaNeural': 'nova',
  'bn-IN-BashkarNeural': 'echo',
  'bn-IN-TanishaaNeural': 'shimmer',
  'ta-IN-ValluvarNeural': 'onyx',
  'ta-IN-PallaviNeural': 'nova',
  'te-IN-MohanNeural': 'ash',
  'te-IN-ShrutiNeural': 'shimmer',
};

function isUsableApiKey(key: string | undefined): key is string {
  if (!key) return false;
  const trimmed = key.trim();
  if (!trimmed) return false;
  if (trimmed.includes('your-') || trimmed.includes('placeholder')) return false;
  return true;
}

export function resolveEdgeVoiceId(voiceId: string): string {
  const trimmed = voiceId.trim();
  return LEGACY_VOICE_FALLBACK[trimmed] ?? (trimmed || 'en-US-AriaNeural');
}

export function resolveGeminiVoiceName(voiceId: string): string {
  const resolved = resolveEdgeVoiceId(voiceId);
  return GEMINI_VOICE_MAP[resolved] ?? 'Kore';
}

export function resolveOpenAIVoiceName(voiceId: string): string {
  const resolved = resolveEdgeVoiceId(voiceId);
  return OPENAI_VOICE_MAP[resolved] ?? 'alloy';
}

const EDGE_TTS_STREAM_SCRIPT = `
import asyncio
import inspect
import json
import sys
import edge_tts

async def main():
    text = sys.argv[1]
    voice = sys.argv[2]
    rate = sys.argv[3]
    pitch = sys.argv[4]
    out_path = sys.argv[5]

    kwargs = {"rate": rate, "pitch": pitch}
    sig = inspect.signature(edge_tts.Communicate.__init__)
    if "boundary" in sig.parameters:
        kwargs["boundary"] = "WordBoundary"

    communicate = edge_tts.Communicate(text, voice, **kwargs)
    word_timestamps = []
    sentence_boundaries = []

    with open(out_path, "wb") as audio_file:
        async for chunk in communicate.stream():
            chunk_type = chunk.get("type")
            if chunk_type == "audio":
                audio_file.write(chunk["data"])
            elif chunk_type == "WordBoundary":
                start_ms = round(chunk["offset"] / 10000)
                dur_ms = round(chunk["duration"] / 10000)
                word_timestamps.append({
                    "word": chunk["text"],
                    "startMs": start_ms,
                    "endMs": start_ms + max(dur_ms, 40),
                })
            elif chunk_type == "SentenceBoundary":
                start_ms = round(chunk["offset"] / 10000)
                dur_ms = round(chunk["duration"] / 10000)
                sentence_boundaries.append({
                    "text": chunk["text"],
                    "startMs": start_ms,
                    "endMs": start_ms + max(dur_ms, 100),
                })

    if not word_timestamps and sentence_boundaries:
        for sent in sentence_boundaries:
            words = [w for w in sent["text"].split() if w]
            if not words:
                continue
            total_dur = max(sent["endMs"] - sent["startMs"], len(words) * 120)
            step = total_dur / len(words)
            for idx, w in enumerate(words):
                s_ms = round(sent["startMs"] + idx * step)
                e_ms = round(sent["startMs"] + (idx + 1) * step)
                word_timestamps.append({"word": w, "startMs": s_ms, "endMs": e_ms})

    print(json.dumps({"wordTimestamps": word_timestamps}, ensure_ascii=False))

asyncio.run(main())
`.trim();

export type TtsProviderName = 'edge-tts' | 'gemini' | 'openai' | 'elevenlabs';

export interface SynthesizeSpeechInput {
  text: string;
  voiceId: string;
  rate?: string;
  pitch?: string;
}

export interface SynthesizeSpeechResult {
  tempFilePath: string;
  wordTimestamps: WordTimestamp[];
  durationMs: number;
  provider: TtsProviderName;
  cleanup: () => Promise<void>;
}

export interface TTSProvider {
  readonly name: TtsProviderName;
  synthesize(input: SynthesizeSpeechInput): Promise<SynthesizeSpeechResult>;
}

export async function probeAudioDurationMs(filePath: string): Promise<number> {
  const { stdout } = await execFileAsync(
    'ffprobe',
    [
      '-v',
      'error',
      '-show_entries',
      'format=duration',
      '-of',
      'default=noprint_wrappers=1:nokey=1',
      filePath,
    ],
    { timeout: 15000 },
  );

  const seconds = Number.parseFloat(stdout.trim());
  if (!Number.isFinite(seconds) || seconds <= 0) {
    throw new Error(`Invalid audio duration from ffprobe: '${stdout.trim()}'`);
  }

  return Math.round(seconds * 1000);
}

/**
 * Estimates word timestamps proportionally by character weight when a TTS engine
 * returns raw audio without word-boundary timing metadata.
 */
export function buildProportionalWordTimestamps(
  text: string,
  durationMs: number,
): WordTimestamp[] {
  const words = text.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0 || durationMs <= 0) return [];

  const weights = words.map((word) => Math.max(2, word.replace(/[^\p{L}\p{N}]/gu, '').length));
  const totalWeight = weights.reduce((sum, weight) => sum + weight, 0) || words.length;

  let cursorMs = 0;
  return words.map((word, idx) => {
    const startMs = Math.round(cursorMs);
    const sliceMs =
      idx === words.length - 1
        ? durationMs - startMs
        : (durationMs * weights[idx]!) / totalWeight;
    cursorMs += sliceMs;
    const endMs =
      idx === words.length - 1
        ? durationMs
        : Math.max(startMs + 40, Math.round(cursorMs));

    return { word, startMs, endMs };
  });
}

function resolvePythonExecutable(): string {
  const candidates = [
    path.resolve(process.cwd(), '.venv', 'bin', 'python'),
    path.resolve(process.cwd(), 'apps', 'api', '.venv', 'bin', 'python'),
    path.resolve(__dirname, '../../../.venv/bin/python'),
  ];
  for (const candidate of candidates) {
    if (fsSync.existsSync(candidate)) {
      return candidate;
    }
  }
  return 'python3';
}

export function buildWavBufferFromPcm(
  pcmBytes: Buffer,
  sampleRate = 24000,
  numChannels = 1,
  bitsPerSample = 16,
): Buffer {
  const byteRate = (sampleRate * numChannels * bitsPerSample) / 8;
  const blockAlign = (numChannels * bitsPerSample) / 8;
  const header = Buffer.alloc(44);

  header.write('RIFF', 0, 'ascii');
  header.writeUInt32LE(36 + pcmBytes.length, 4);
  header.write('WAVE', 8, 'ascii');
  header.write('fmt ', 12, 'ascii');
  header.writeUInt32LE(16, 16);
  header.writeUInt16LE(1, 20);
  header.writeUInt16LE(numChannels, 22);
  header.writeUInt32LE(sampleRate, 24);
  header.writeUInt32LE(byteRate, 28);
  header.writeUInt16LE(blockAlign, 32);
  header.writeUInt16LE(bitsPerSample, 34);
  header.write('data', 36, 'ascii');
  header.writeUInt32LE(pcmBytes.length, 40);

  return Buffer.concat([header, pcmBytes]);
}

function parseSampleRateFromMime(mimeType: string): number {
  const match = /rate=(\d+)/i.exec(mimeType);
  if (!match) return 24000;
  const parsed = Number.parseInt(match[1]!, 10);
  return Number.isFinite(parsed) && parsed >= 8000 ? parsed : 24000;
}

async function transcodeToMp3(inputPath: string, outputMp3Path: string): Promise<void> {
  await execFileAsync(
    'ffmpeg',
    [
      '-y',
      '-i',
      inputPath,
      '-codec:a',
      'libmp3lame',
      '-b:a',
      '192k',
      outputMp3Path,
    ],
    { timeout: 30000 },
  );
}

export class EdgeTTSProvider implements TTSProvider {
  public readonly name = 'edge-tts' as const;
  private readonly timeoutMs = 15_000;

  public async synthesize(input: SynthesizeSpeechInput): Promise<SynthesizeSpeechResult> {
    const cleanText = input.text.trim();
    if (!cleanText) {
      throw new Error('Cannot synthesize empty narrationText');
    }

    const voice = resolveEdgeVoiceId(input.voiceId);
    const rate = input.rate?.trim() || '+5%';
    const pitch = input.pitch?.trim() || '+0Hz';

    const tempDir = await fs.mkdtemp(path.join(os.tmpdir(), 'edge-tts-'));
    const scriptPath = path.join(tempDir, 'synth.py');
    const tempFilePath = path.join(tempDir, 'speech.mp3');

    const cleanup = async () => {
      await fs.rm(tempDir, { recursive: true, force: true });
    };

    try {
      await fs.writeFile(scriptPath, EDGE_TTS_STREAM_SCRIPT, 'utf8');
      const pythonBin = resolvePythonExecutable();
      const { stdout } = await execFileAsync(
        pythonBin,
        [scriptPath, cleanText, voice, rate, pitch, tempFilePath],
        { timeout: this.timeoutMs, maxBuffer: 5 * 1024 * 1024 },
      );

      const stat = await fs.stat(tempFilePath);
      if (stat.size === 0) {
        throw new Error('EdgeTTS produced an empty MP3 file');
      }

      const parsed = JSON.parse(stdout.trim() || '{}') as {
        wordTimestamps?: WordTimestamp[];
      };

      const durationMs = await probeAudioDurationMs(tempFilePath);
      const wordTimestamps =
        parsed.wordTimestamps && parsed.wordTimestamps.length > 0
          ? parsed.wordTimestamps
          : buildProportionalWordTimestamps(cleanText, durationMs);

      return {
        tempFilePath,
        wordTimestamps,
        durationMs,
        provider: 'edge-tts',
        cleanup,
      };
    } catch (error) {
      await cleanup();
      const rawMessage = error instanceof Error ? error.message : String(error);
      console.error(`[TTS:EdgeTTS] Synthesis failed for ${voice}:`, rawMessage);

      if (/ConnectionTimeoutError|TimeoutError|timed out|ETIMEDOUT/i.test(rawMessage)) {
        throw new Error('EdgeTTS voice synthesis timed out');
      }
      if (/NoAudioReceived/i.test(rawMessage)) {
        throw new Error(`EdgeTTS returned no audio for voice ${voice}`);
      }
      throw new Error('EdgeTTS voice synthesis failed');
    }
  }
}

export class GeminiTTSProvider implements TTSProvider {
  public readonly name = 'gemini' as const;
  private readonly timeoutMs = 45_000;

  constructor(
    private readonly apiKey = env.GEMINI_API_KEY.trim(),
    private readonly model = env.GEMINI_TTS_MODEL || 'gemini-2.5-flash-preview-tts',
  ) {}

  public async synthesize(input: SynthesizeSpeechInput): Promise<SynthesizeSpeechResult> {
    const cleanText = input.text.trim();
    if (!cleanText) {
      throw new Error('Cannot synthesize empty narrationText');
    }
    if (!isUsableApiKey(this.apiKey)) {
      throw new Error('GEMINI_API_KEY is not configured');
    }

    const tempDir = await fs.mkdtemp(path.join(os.tmpdir(), 'gemini-tts-'));
    const tempFilePath = path.join(tempDir, 'speech.mp3');

    const cleanup = async () => {
      await fs.rm(tempDir, { recursive: true, force: true });
    };

    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), this.timeoutMs);

    try {
      const voiceName = resolveGeminiVoiceName(input.voiceId);
      const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(this.model)}:generateContent`;

      const response = await fetch(endpoint, {
        method: 'POST',
        signal: controller.signal,
        headers: {
          'x-goog-api-key': this.apiKey,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          contents: [{ parts: [{ text: cleanText }] }],
          generationConfig: {
            responseModalities: ['AUDIO'],
            speechConfig: {
              voiceConfig: {
                prebuiltVoiceConfig: { voiceName },
              },
            },
          },
        }),
      });

      if (!response.ok) {
        const errorBody = await response.text().catch(() => '');
        console.error(
          `[TTS:Gemini] HTTP ${response.status}:`,
          errorBody.slice(0, 300),
        );
        throw new Error(`Gemini TTS returned HTTP ${response.status}`);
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

      const audioPart = (payload.candidates?.[0]?.content?.parts ?? []).find((part) =>
        Boolean(part.inlineData?.data),
      );
      const base64Audio = audioPart?.inlineData?.data;
      if (!base64Audio) {
        throw new Error('Gemini TTS returned no audio payload');
      }

      const mimeType = (audioPart?.inlineData?.mimeType || 'audio/L16;rate=24000').toLowerCase();
      const rawBytes = Buffer.from(base64Audio, 'base64');
      if (rawBytes.length < 256) {
        throw new Error('Gemini TTS returned an empty audio payload');
      }

      if (mimeType.includes('mpeg') || mimeType.includes('mp3')) {
        await fs.writeFile(tempFilePath, rawBytes);
      } else if (mimeType.includes('wav')) {
        const wavPath = path.join(tempDir, 'speech.wav');
        await fs.writeFile(wavPath, rawBytes);
        await transcodeToMp3(wavPath, tempFilePath);
      } else {
        const sampleRate = parseSampleRateFromMime(mimeType);
        const wavPath = path.join(tempDir, 'speech.wav');
        const wavBuffer = buildWavBufferFromPcm(rawBytes, sampleRate, 1, 16);
        await fs.writeFile(wavPath, wavBuffer);
        await transcodeToMp3(wavPath, tempFilePath);
      }

      const durationMs = await probeAudioDurationMs(tempFilePath);
      const wordTimestamps = buildProportionalWordTimestamps(cleanText, durationMs);

      return {
        tempFilePath,
        wordTimestamps,
        durationMs,
        provider: 'gemini',
        cleanup,
      };
    } catch (error) {
      await cleanup();
      if (error instanceof Error && error.name === 'AbortError') {
        throw new Error('Gemini TTS request timed out');
      }
      throw error;
    } finally {
      clearTimeout(timeoutId);
    }
  }
}

export class OpenAITTSProvider implements TTSProvider {
  public readonly name = 'openai' as const;
  private readonly timeoutMs = 45_000;

  constructor(private readonly apiKey = env.OPENAI_API_KEY.trim()) {}

  public async synthesize(input: SynthesizeSpeechInput): Promise<SynthesizeSpeechResult> {
    const cleanText = input.text.trim();
    if (!cleanText) {
      throw new Error('Cannot synthesize empty narrationText');
    }
    if (!isUsableApiKey(this.apiKey)) {
      throw new Error('OPENAI_API_KEY is not configured');
    }

    const tempDir = await fs.mkdtemp(path.join(os.tmpdir(), 'openai-tts-'));
    const tempFilePath = path.join(tempDir, 'speech.mp3');

    const cleanup = async () => {
      await fs.rm(tempDir, { recursive: true, force: true });
    };

    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), this.timeoutMs);

    try {
      const voice = resolveOpenAIVoiceName(input.voiceId);
      const models = ['gpt-4o-mini-tts', 'tts-1'] as const;
      let audioBuffer: Buffer | null = null;
      let lastStatus = 500;

      for (const model of models) {
        const response = await fetch('https://api.openai.com/v1/audio/speech', {
          method: 'POST',
          signal: controller.signal,
          headers: {
            Authorization: `Bearer ${this.apiKey}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            model,
            voice,
            input: cleanText,
            response_format: 'mp3',
          }),
        });

        if (response.ok) {
          audioBuffer = Buffer.from(await response.arrayBuffer());
          break;
        }
        lastStatus = response.status;
        const errText = await response.text().catch(() => '');
        console.error(`[TTS:OpenAI:${model}] HTTP ${response.status}:`, errText.slice(0, 200));
      }

      if (!audioBuffer || audioBuffer.length < 256) {
        throw new Error(`OpenAI TTS returned HTTP ${lastStatus}`);
      }

      await fs.writeFile(tempFilePath, audioBuffer);
      const durationMs = await probeAudioDurationMs(tempFilePath);
      const wordTimestamps = buildProportionalWordTimestamps(cleanText, durationMs);

      return {
        tempFilePath,
        wordTimestamps,
        durationMs,
        provider: 'openai',
        cleanup,
      };
    } catch (error) {
      await cleanup();
      if (error instanceof Error && error.name === 'AbortError') {
        throw new Error('OpenAI TTS request timed out');
      }
      throw error;
    } finally {
      clearTimeout(timeoutId);
    }
  }
}

export class ElevenLabsTTSProviderStub implements TTSProvider {
  public readonly name = 'elevenlabs' as const;

  public async synthesize(_input: SynthesizeSpeechInput): Promise<SynthesizeSpeechResult> {
    throw new Error(
      'ElevenLabs voice synthesis is not configured. Use Gemini or EdgeTTS.',
    );
  }
}

export class TTSService {
  private readonly providers: TTSProvider[];

  constructor(preferredProvider = env.TTS_PROVIDER) {
    if (preferredProvider === 'elevenlabs') {
      this.providers = [new ElevenLabsTTSProviderStub()];
      return;
    }

    const gemini = isUsableApiKey(env.GEMINI_API_KEY) ? new GeminiTTSProvider() : null;
    const edge = new EdgeTTSProvider();
    const openai = isUsableApiKey(env.OPENAI_API_KEY) ? new OpenAITTSProvider() : null;

    const byName: Record<'gemini' | 'edge-tts' | 'openai', TTSProvider | null> = {
      gemini,
      'edge-tts': edge,
      openai,
    };

    const order: Array<'gemini' | 'edge-tts' | 'openai'> = [];
    if (preferredProvider === 'auto') {
      order.push('gemini', 'edge-tts', 'openai');
    } else {
      order.push(preferredProvider);
      for (const candidate of ['gemini', 'edge-tts', 'openai'] as const) {
        if (!order.includes(candidate)) {
          order.push(candidate);
        }
      }
    }

    this.providers = order
      .map((name) => byName[name])
      .filter((provider): provider is TTSProvider => Boolean(provider));
  }

  public getCuratedVoices(): VoicePreset[] {
    return CURATED_VOICES;
  }

  public async synthesizeSpeech(
    input: SynthesizeSpeechInput,
  ): Promise<SynthesizeSpeechResult> {
    const failures: string[] = [];

    for (const provider of this.providers) {
      try {
        const result = await provider.synthesize(input);
        if (failures.length > 0) {
          console.info(
            `[TTSService] Succeeded with ${provider.name} after fallback from: ${failures.join(' | ')}`,
          );
        }
        return result;
      } catch (err) {
        const msg = err instanceof Error ? err.message : String(err);
        failures.push(`${provider.name}: ${msg}`);
        console.warn(`[TTSService] Provider '${provider.name}' failed: ${msg}`);
      }
    }

    throw new Error(
      failures[0] || 'Voice synthesis failed across all configured providers. Please retry.',
    );
  }
}

let ttsServiceInstance: TTSService | null = null;

export function getTTSService(): TTSService {
  if (!ttsServiceInstance) {
    ttsServiceInstance = new TTSService();
  }
  return ttsServiceInstance;
}
