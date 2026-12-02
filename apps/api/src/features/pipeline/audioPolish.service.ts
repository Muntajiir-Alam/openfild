import { execFile } from 'child_process';
import fs from 'fs/promises';
import os from 'os';
import path from 'path';
import { promisify } from 'util';
import { WordTimestamp } from '@studio/shared-types';

const execFileAsync = promisify(execFile);

export const SMART_SILENCE_TRIM_FILTER =
  'silenceremove=start_periods=1:start_silence=0.15:start_threshold=-40dB:stop_periods=-1:stop_silence=0.25:stop_threshold=-40dB';

export const STUDIO_VOICE_EQ_FILTER =
  'highpass=f=80,acompressor=threshold=-18dB:ratio=3:attack=5:release=50,equalizer=f=120:t=q:w=1:g=2,loudnorm=I=-14:TP=-1.5:LRA=11';

export function realignWordTimestamps(
  words: WordTimestamp[],
  leadingTrimmedMs: number,
  maxDurationMs: number,
): WordTimestamp[] {
  const safeShift = Math.max(0, Math.round(leadingTrimmedMs));
  const safeMax = Math.max(250, Math.round(maxDurationMs));

  return words.map((w) => {
    const shiftedStart = Math.max(0, Math.min(safeMax - 40, w.startMs - safeShift));
    const shiftedEnd = Math.max(
      shiftedStart + 40,
      Math.min(safeMax, w.endMs - safeShift),
    );
    return {
      word: w.word,
      startMs: shiftedStart,
      endMs: shiftedEnd,
    };
  });
}

async function probeDurationMs(filePath: string): Promise<number | null> {
  try {
    const { stdout } = await execFileAsync('ffprobe', [
      '-v',
      'error',
      '-show_entries',
      'format=duration',
      '-of',
      'default=noprint_wrappers=1:nokey=1',
      filePath,
    ]);
    const seconds = Number.parseFloat(stdout.trim());
    if (Number.isFinite(seconds) && seconds > 0) {
      return Math.round(seconds * 1000);
    }
    return null;
  } catch {
    return null;
  }
}

async function detectLeadingSilenceTrimMs(filePath: string): Promise<number> {
  try {
    const { stderr } = await execFileAsync('ffmpeg', [
      '-i',
      filePath,
      '-af',
      'silencedetect=noise=-40dB:d=0.16',
      '-f',
      'null',
      '-',
    ]);
    const startMatch = /silence_start:\s*([0-9.]+)/.exec(stderr);
    const endMatch = /silence_end:\s*([0-9.]+)/.exec(stderr);
    if (!startMatch || !endMatch) return 0;

    const silenceStartSec = Number.parseFloat(startMatch[1]!);
    const silenceEndSec = Number.parseFloat(endMatch[1]!);
    if (
      !Number.isFinite(silenceStartSec) ||
      !Number.isFinite(silenceEndSec) ||
      silenceStartSec > 0.08
    ) {
      return 0;
    }

    // Preserve the configured 150ms start_silence buffer from silenceremove
    return Math.max(0, Math.round((silenceEndSec - 0.15) * 1000));
  } catch {
    return 0;
  }
}

export interface AudioPolishResult {
  filePath: string;
  durationMs: number;
  wordTimestamps: WordTimestamp[];
  leadingTrimmedMs: number;
  cleanup: () => Promise<void>;
}

export async function polishVoiceoverAudio(params: {
  inputFilePath: string;
  rawDurationMs: number;
  wordTimestamps: WordTimestamp[];
  autoTrimSilence: boolean;
  studioVoiceEq: boolean;
}): Promise<AudioPolishResult> {
  const {
    inputFilePath,
    rawDurationMs,
    wordTimestamps,
    autoTrimSilence,
    studioVoiceEq,
  } = params;

  const filters: string[] = [];
  if (autoTrimSilence) {
    filters.push(SMART_SILENCE_TRIM_FILTER);
  }
  if (studioVoiceEq) {
    filters.push(STUDIO_VOICE_EQ_FILTER);
  }

  if (filters.length === 0) {
    return {
      filePath: inputFilePath,
      durationMs: rawDurationMs,
      wordTimestamps,
      leadingTrimmedMs: 0,
      cleanup: async () => undefined,
    };
  }

  const outPath = path.join(
    os.tmpdir(),
    `tts_polished_${Date.now()}_${Math.random().toString(36).slice(2, 7)}.mp3`,
  );

  try {
    const detectedLeadTrimMs = autoTrimSilence
      ? await detectLeadingSilenceTrimMs(inputFilePath)
      : 0;

    await execFileAsync('ffmpeg', [
      '-y',
      '-i',
      inputFilePath,
      '-af',
      filters.join(','),
      '-codec:a',
      'libmp3lame',
      '-b:a',
      '192k',
      outPath,
    ]);

    const polishedDurationMs = (await probeDurationMs(outPath)) ?? rawDurationMs;
    const maxObservedDropMs = Math.max(0, rawDurationMs - polishedDurationMs);
    const effectiveLeadTrimMs = Math.min(detectedLeadTrimMs, maxObservedDropMs);

    const syncedWords = realignWordTimestamps(
      wordTimestamps,
      effectiveLeadTrimMs,
      polishedDurationMs,
    );

    return {
      filePath: outPath,
      durationMs: polishedDurationMs,
      wordTimestamps: syncedWords,
      leadingTrimmedMs: effectiveLeadTrimMs,
      cleanup: async () => {
        await fs.unlink(outPath).catch(() => undefined);
      },
    };
  } catch (err) {
    await fs.unlink(outPath).catch(() => undefined);
    console.warn(
      '[AudioPolish] FFmpeg post-processing skipped, using raw TTS output:',
      err instanceof Error ? err.message : String(err),
    );
    return {
      filePath: inputFilePath,
      durationMs: rawDurationMs,
      wordTimestamps,
      leadingTrimmedMs: 0,
      cleanup: async () => undefined,
    };
  }
}
