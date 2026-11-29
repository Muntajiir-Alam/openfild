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
  {
    id: 'hi-IN-MadhurNeural',
    name: 'Madhur (Hindi Male)',
    language: 'hi-IN',
    gender: 'Male',
    provider: 'edge-tts',
    styleNote: 'Warm, clear Hindi & Hinglish narration',
  },
  {
    id: 'hi-IN-SwaraNeural',
    name: 'Swara (Hindi Female)',
    language: 'hi-IN',
    gender: 'Female',
    provider: 'edge-tts',
    styleNote: 'Expressive Hindi & Hinglish storytelling',
  },
  {
    id: 'en-US-ChristopherNeural',
    name: 'Christopher (English Male)',
    language: 'en-US',
    gender: 'Male',
    provider: 'edge-tts',
    styleNote: 'Authoritative documentary & explainer tone',
  },
  {
    id: 'en-US-AriaNeural',
    name: 'Aria (English Female)',
    language: 'en-US',
    gender: 'Female',
    provider: 'edge-tts',
    styleNote: 'Natural, crisp viral Shorts & Reels voice',
  },
  {
    id: 'en-IN-PrabhatNeural',
    name: 'Prabhat (Indian English Male)',
    language: 'en-IN',
    gender: 'Male',
    provider: 'edge-tts',
    styleNote: 'Clear Indian English tech & finance delivery',
  },
  {
    id: 'en-IN-NeerjaNeural',
    name: 'Neerja (Indian English Female)',
    language: 'en-IN',
    gender: 'Female',
    provider: 'edge-tts',
    styleNote: 'Friendly Indian English narration',
  },
  {
    id: 'en-GB-RyanNeural',
    name: 'Ryan (British English Male)',
    language: 'en-GB',
    gender: 'Male',
    provider: 'edge-tts',
    styleNote: 'Cinematic British documentary voice',
  },
];

const LEGACY_VOICE_FALLBACK: Record<string, string> = {
  eleven_rachel: 'en-US-AriaNeural',
  eleven_adam: 'en-US-ChristopherNeural',
  eleven_bella: 'en-US-AriaNeural',
  eleven_antoni: 'en-US-ChristopherNeural',
};

export function resolveEdgeVoiceId(voiceId: string): string {
  const trimmed = voiceId.trim();
  return LEGACY_VOICE_FALLBACK[trimmed] ?? (trimmed || 'en-US-AriaNeural');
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
  cleanup: () => Promise<void>;
}

export interface TTSProvider {
  synthesize(input: SynthesizeSpeechInput): Promise<SynthesizeSpeechResult>;
}

async function probeAudioDurationMs(filePath: string): Promise<number> {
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
    throw new Error(`ffprobe returned invalid audio duration: '${stdout.trim()}'`);
  }

  return Math.round(seconds * 1000);
}

function buildFallbackWordTimestamps(text: string, durationMs: number): WordTimestamp[] {
  const words = text.split(/\s+/).filter(Boolean);
  if (words.length === 0) return [];
  const step = durationMs / words.length;
  return words.map((word, index) => ({
    word,
    startMs: Math.round(index * step),
    endMs: Math.round((index + 1) * step),
  }));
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

export class EdgeTTSProvider implements TTSProvider {
  public async synthesize(input: SynthesizeSpeechInput): Promise<SynthesizeSpeechResult> {
    const cleanText = input.text.trim();
    if (!cleanText) {
      throw new Error('Cannot synthesize empty narrationText');
    }

    const voice = resolveEdgeVoiceId(input.voiceId);
    const rate = input.rate?.trim() || '+5%';
    const pitch = input.pitch?.trim() || '+0Hz';

    const tempDir = await fs.mkdtemp(path.join(os.tmpdir(), 'edge-tts-'));
    const tempFilePath = path.join(tempDir, 'speech.mp3');

    const cleanup = async () => {
      await fs.rm(tempDir, { recursive: true, force: true });
    };

    try {
      const pythonBin = resolvePythonExecutable();
      const { stdout } = await execFileAsync(
        pythonBin,
        ['-c', EDGE_TTS_STREAM_SCRIPT, cleanText, voice, rate, pitch, tempFilePath],
        { timeout: 60000, maxBuffer: 5 * 1024 * 1024 },
      );

      const stat = await fs.stat(tempFilePath);
      if (stat.size === 0) {
        throw new Error('edge-tts produced an empty MP3 file');
      }

      const parsed = JSON.parse(stdout.trim() || '{}') as {
        wordTimestamps?: WordTimestamp[];
      };

      const durationMs = await probeAudioDurationMs(tempFilePath);
      const wordTimestamps =
        parsed.wordTimestamps && parsed.wordTimestamps.length > 0
          ? parsed.wordTimestamps
          : buildFallbackWordTimestamps(cleanText, durationMs);

      return {
        tempFilePath,
        wordTimestamps,
        durationMs,
        cleanup,
      };
    } catch (error) {
      await cleanup();
      const message = error instanceof Error ? error.message : String(error);
      throw new Error(`EdgeTTS synthesis failed (${voice}): ${message}`);
    }
  }
}

export class ElevenLabsTTSProviderStub implements TTSProvider {
  public async synthesize(_input: SynthesizeSpeechInput): Promise<SynthesizeSpeechResult> {
    throw new Error(
      'ElevenLabsTTSProvider is not yet configured. Set TTS_PROVIDER=edge-tts for zero-cost synthesis.',
    );
  }
}

export class TTSService {
  private readonly provider: TTSProvider;

  constructor(providerName = env.TTS_PROVIDER) {
    this.provider =
      providerName === 'elevenlabs'
        ? new ElevenLabsTTSProviderStub()
        : new EdgeTTSProvider();
  }

  public getCuratedVoices(): VoicePreset[] {
    return CURATED_VOICES;
  }

  public async synthesizeSpeech(
    input: SynthesizeSpeechInput,
  ): Promise<SynthesizeSpeechResult> {
    return this.provider.synthesize(input);
  }
}

let ttsServiceInstance: TTSService | null = null;

export function getTTSService(): TTSService {
  if (!ttsServiceInstance) {
    ttsServiceInstance = new TTSService();
  }
  return ttsServiceInstance;
}
