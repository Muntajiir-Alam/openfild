import { execFile } from 'child_process';
import { createWriteStream } from 'fs';
import fs from 'fs/promises';
import http from 'http';
import https from 'https';
import path from 'path';
import { promisify } from 'util';
import {
  AspectRatio,
  CameraMotion,
  CaptionStyleConfig,
  MediaType,
  WordTimestamp,
} from '@studio/shared-types';
import { resolveLocalFilePathFromUrl } from '../../config/storage';
import { ensureBgmTrackFile } from '../audio/bgm.service';

const execFileAsync = promisify(execFile);

export interface FfmpegSceneInput {
  mediaUrl: string;
  mediaType?: MediaType;
  audioUrl: string;
  durationMs: number;
  cameraMotion: CameraMotion;
  wordTimestamps: WordTimestamp[];
}

export interface WordChunk {
  words: WordTimestamp[];
  startMs: number;
  endMs: number;
}

export function getTargetResolution(aspectRatio: AspectRatio): { width: number; height: number } {
  return aspectRatio === '16:9'
    ? { width: 1920, height: 1080 }
    : { width: 1080, height: 1920 };
}

export function groupWordsIntoChunks(
  words: WordTimestamp[],
  maxWordsPerChunk = 3,
): WordChunk[] {
  if (!words || words.length === 0) return [];

  const chunks: WordChunk[] = [];
  let buffer: WordTimestamp[] = [];

  for (const word of words) {
    buffer.push(word);
    const endsSentence = /[.!?।,]$/.test(word.word);
    if (buffer.length >= maxWordsPerChunk || (endsSentence && buffer.length >= 2)) {
      chunks.push({
        words: buffer,
        startMs: buffer[0]!.startMs,
        endMs: buffer[buffer.length - 1]!.endMs,
      });
      buffer = [];
    }
  }

  if (buffer.length > 0) {
    chunks.push({
      words: buffer,
      startMs: buffer[0]!.startMs,
      endMs: buffer[buffer.length - 1]!.endMs,
    });
  }

  return chunks;
}

function formatAssTime(ms: number): string {
  const safeMs = Math.max(0, Math.round(ms));
  const hours = Math.floor(safeMs / 3_600_000);
  const minutes = Math.floor((safeMs % 3_600_000) / 60_000);
  const seconds = Math.floor((safeMs % 60_000) / 1000);
  const centiseconds = Math.floor((safeMs % 1000) / 10);
  return `${hours}:${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}.${String(centiseconds).padStart(2, '0')}`;
}

function escapeAssText(text: string): string {
  return text
    .replace(/\\/g, '\\\\')
    .replace(/\{/g, '\\{')
    .replace(/\}/g, '\\}')
    .replace(/\r?\n/g, ' ');
}

function hexRgbToAssBgr(hexColor: string): string {
  const clean = hexColor.trim().replace(/^#/, '');
  if (!/^[0-9a-fA-F]{6}$/.test(clean)) {
    return '&H0015CCFA&';
  }
  const rr = clean.slice(0, 2).toUpperCase();
  const gg = clean.slice(2, 4).toUpperCase();
  const bb = clean.slice(4, 6).toUpperCase();
  return `&H00${bb}${gg}${rr}&`;
}

/**
 * Generates an ASS (Advanced SubStation Alpha) subtitle file with word-by-word
 * highlight matching CaptionLayer styling.
 */
export function buildAssSubtitles(
  wordTimestamps: WordTimestamp[],
  aspectRatio: AspectRatio,
  captionStyle?: CaptionStyleConfig,
): string {
  const { width, height } = getTargetResolution(aspectRatio);
  const isPortrait = aspectRatio === '9:16';
  const fontSize = isPortrait ? 64 : 56;
  const position = captionStyle?.position ?? 'bottom';
  const alignment = position === 'top' ? 8 : position === 'center' ? 5 : 2;
  const marginV =
    position === 'center'
      ? 20
      : isPortrait
        ? Math.round(height * 0.2)
        : Math.round(height * 0.08);
  const wordsPerChunk = captionStyle?.wordsPerChunk ?? 3;
  const highlightAss = hexRgbToAssBgr(captionStyle?.highlightColor ?? '#FACC15');
  const chunks = groupWordsIntoChunks(wordTimestamps, wordsPerChunk);

  const header = [
    '[Script Info]',
    'ScriptType: v4.00+',
    `PlayResX: ${width}`,
    `PlayResY: ${height}`,
    'WrapStyle: 0',
    'ScaledBorderAndShadow: yes',
    '',
    '[V4+ Styles]',
    'Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding',
    `Style: Default,Noto Sans,${fontSize},&H00FFFFFF,${highlightAss},&H00000000,&H80000000,-1,0,0,0,100,100,1,0,1,4,2,${alignment},40,40,${marginV},1`,
    '',
    '[Events]',
    'Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text',
  ];

  const events: string[] = [];

  for (const chunk of chunks) {
    for (let i = 0; i < chunk.words.length; i++) {
      const currentWord = chunk.words[i]!;
      const nextWord = chunk.words[i + 1];
      const segStart = i === 0 ? chunk.startMs : currentWord.startMs;
      const segEnd = nextWord
        ? Math.max(segStart + 40, nextWord.startMs)
        : Math.max(segStart + 40, chunk.endMs + 120);

      const lineText = chunk.words
        .map((w, idx) => {
          const safeWord = escapeAssText(w.word);
          if (idx === i) {
            return `{\\c${highlightAss}\\fscx110\\fscy110}${safeWord}{\\r}`;
          }
          return safeWord;
        })
        .join(' ');

      events.push(
        `Dialogue: 0,${formatAssTime(segStart)},${formatAssTime(segEnd)},Default,,0,0,0,,${lineText}`,
      );
    }
  }

  return [...header, ...events, ''].join('\n');
}

function buildZoompanFilter(
  cameraMotion: CameraMotion,
  width: number,
  height: number,
  totalFrames: number,
  fps: number,
): string {
  const safeFrames = Math.max(totalFrames, fps);
  // Upscale 2x first so zoompan panning/zooming stays sharp without jitter
  const upW = width * 2;
  const upH = height * 2;
  const preScale = `scale=${upW}:${upH}:force_original_aspect_ratio=increase,crop=${upW}:${upH}`;

  let motionExpr: string;
  switch (cameraMotion) {
    case 'zoom_in':
      motionExpr = `z='min(zoom+0.0015,1.18)':x='iw/2-(iw/zoom/2)':y='ih/2-(ih/zoom/2)'`;
      break;
    case 'zoom_out':
      motionExpr = `z='if(lte(on,1),1.18,max(1.0,zoom-0.0015))':x='iw/2-(iw/zoom/2)':y='ih/2-(ih/zoom/2)'`;
      break;
    case 'pan_left':
      motionExpr = `z='1.12':x='(iw-iw/zoom)*(1-on/${safeFrames})':y='ih/2-(ih/zoom/2)'`;
      break;
    case 'pan_right':
      motionExpr = `z='1.12':x='(iw-iw/zoom)*(on/${safeFrames})':y='ih/2-(ih/zoom/2)'`;
      break;
    case 'dynamic_action':
      motionExpr = `z='min(zoom+0.0020,1.20)':x='iw/2-(iw/zoom/2)+sin(on/8)*10':y='ih/2-(ih/zoom/2)'`;
      break;
    case 'static':
    default:
      motionExpr = `z='min(zoom+0.0005,1.05)':x='iw/2-(iw/zoom/2)':y='ih/2-(ih/zoom/2)'`;
      break;
  }

  return `${preScale},zoompan=${motionExpr}:d=${safeFrames}:s=${width}x${height}:fps=${fps}`;
}

function escapeFilterPath(filePath: string): string {
  return filePath
    .replace(/\\/g, '\\\\')
    .replace(/:/g, '\\:')
    .replace(/'/g, "\\'");
}

async function downloadFile(url: string, destPath: string): Promise<void> {
  return new Promise((resolve, reject) => {
    const transport = url.startsWith('https') ? https : http;
    const file = createWriteStream(destPath);
    transport
      .get(url, (res) => {
        if (res.statusCode !== 200) {
          file.close();
          reject(new Error(`Download failed: HTTP ${res.statusCode} for ${url}`));
          return;
        }
        res.pipe(file);
        file.on('finish', () => file.close(() => resolve()));
        file.on('error', reject);
      })
      .on('error', reject);
  });
}

async function resolveAssetToLocalFile(
  urlOrPath: string,
  tempDir: string,
  filename: string,
): Promise<string> {
  // Resolve built-in BGM endpoint directly without needing an HTTP roundtrip
  const bgmMatch = urlOrPath.match(/\/api\/audio\/bgm\/([^/?#]+)/i);
  if (bgmMatch?.[1]) {
    const localBgmPath = await ensureBgmTrackFile(bgmMatch[1]);
    if (localBgmPath) return localBgmPath;
  }

  // Resolve local /storage/... URLs directly from disk when possible
  if (/\/storage\//i.test(urlOrPath) && !/^https?:\/\/(?!127\.0\.0\.1|localhost)/i.test(urlOrPath)) {
    try {
      const localPath = resolveLocalFilePathFromUrl(urlOrPath);
      await fs.access(localPath);
      return localPath;
    } catch {
      // Fall through to HTTP download if local file not directly accessible
    }
  }

  if (/^https?:\/\//i.test(urlOrPath)) {
    const dest = path.join(tempDir, filename);
    await downloadFile(urlOrPath, dest);
    return dest;
  }

  if (path.isAbsolute(urlOrPath)) return urlOrPath;
  return path.resolve(process.cwd(), urlOrPath.replace(/^\//, ''));
}

async function probeMediaDurationSec(filePath: string): Promise<number> {
  const { stdout } = await execFileAsync('ffprobe', [
    '-v',
    'error',
    '-show_entries',
    'format=duration',
    '-of',
    'default=noprint_wrappers=1:nokey=1',
    filePath,
  ]);
  const parsed = Number.parseFloat(stdout.trim());
  return Number.isFinite(parsed) && parsed > 0 ? parsed : 4.0;
}

export async function renderWithFFmpeg(params: {
  scenes: FfmpegSceneInput[];
  aspectRatio: AspectRatio;
  fps: number;
  bgmUrl?: string;
  bgmVolume?: number;
  captionStyle?: CaptionStyleConfig;
  showCaptions?: boolean;
  outputPath: string;
  tempDir: string;
  onProgress: (pct: number) => void;
}): Promise<void> {
  const {
    scenes,
    aspectRatio,
    fps,
    bgmUrl,
    bgmVolume = 0.15,
    captionStyle,
    showCaptions = true,
    outputPath,
    tempDir,
    onProgress,
  } = params;

  const { width, height } = getTargetResolution(aspectRatio);
  const clipPaths: string[] = [];

  for (let i = 0; i < scenes.length; i++) {
    const scene = scenes[i]!;
    const isVideoClip = scene.mediaType === 'video';
    const mediaExt = isVideoClip ? 'mp4' : 'jpg';
    const mediaPath = await resolveAssetToLocalFile(
      scene.mediaUrl,
      tempDir,
      `scene_${i}.${mediaExt}`,
    );
    const audPath = await resolveAssetToLocalFile(scene.audioUrl, tempDir, `scene_${i}.mp3`);
    const clipPath = path.join(tempDir, `clip_${i}.mp4`);

    const audioDurationSec = await probeMediaDurationSec(audPath);
    const targetDurationSec = Math.max(audioDurationSec, scene.durationMs / 1000);
    const totalFrames = Math.max(fps, Math.ceil(targetDurationSec * fps));

    const baseVisualFilter = isVideoClip
      ? `scale=${width}:${height}:force_original_aspect_ratio=increase,crop=${width}:${height},fps=${fps}`
      : buildZoompanFilter(
          scene.cameraMotion,
          width,
          height,
          totalFrames,
          fps,
        );

    let vfChain = baseVisualFilter;
    if (showCaptions && scene.wordTimestamps.length > 0) {
      const assPath = path.join(tempDir, `scene_${i}.ass`);
      await fs.writeFile(
        assPath,
        buildAssSubtitles(scene.wordTimestamps, aspectRatio, captionStyle),
        'utf8',
      );
      vfChain = `${baseVisualFilter},ass=${escapeFilterPath(assPath)}`;
    }

    await execFileAsync(
      'ffmpeg',
      [
        '-y',
        ...(isVideoClip ? ['-stream_loop', '-1'] : []),
        '-i',
        mediaPath,
        '-i',
        audPath,
        ...(isVideoClip ? ['-map', '0:v:0', '-map', '1:a:0'] : []),
        '-vf',
        vfChain,
        '-c:v',
        'libx264',
        '-preset',
        'veryfast',
        '-crf',
        '20',
        '-c:a',
        'aac',
        '-b:a',
        '192k',
        '-pix_fmt',
        'yuv420p',
        '-t',
        targetDurationSec.toFixed(3),
        '-movflags',
        '+faststart',
        clipPath,
      ],
      { maxBuffer: 10 * 1024 * 1024 },
    );

    clipPaths.push(clipPath);
    onProgress(Math.round(((i + 1) / scenes.length) * 70));
  }

  const concatListPath = path.join(tempDir, 'concat.txt');
  await fs.writeFile(
    concatListPath,
    clipPaths.map((p) => `file '${p.replace(/'/g, "'\\''")}'`).join('\n'),
    'utf8',
  );

  onProgress(75);

  const concatenatedPath = bgmUrl ? path.join(tempDir, 'concat_no_bgm.mp4') : outputPath;

  await execFileAsync(
    'ffmpeg',
    [
      '-y',
      '-f',
      'concat',
      '-safe',
      '0',
      '-i',
      concatListPath,
      '-c',
      'copy',
      concatenatedPath,
    ],
    { maxBuffer: 10 * 1024 * 1024 },
  );

  if (bgmUrl) {
    onProgress(85);
    const bgmLocalPath = await resolveAssetToLocalFile(bgmUrl, tempDir, 'bgm_track.wav');
    const totalDurationSec = await probeMediaDurationSec(concatenatedPath);
    const fadeStartSec = Math.max(0, totalDurationSec - 1.2).toFixed(2);
    const clampedVol = Math.max(0.02, Math.min(1, bgmVolume)).toFixed(3);

    // Sidechain ducking: lower BGM smoothly whenever narration voice is active
    const filterComplex = [
      `[0:a]asplit=2[voice][sc]`,
      `[1:a]volume=${clampedVol},afade=t=out:st=${fadeStartSec}:d=1.2[bgmf]`,
      `[bgmf][sc]sidechaincompress=threshold=0.02:ratio=4:attack=20:release=250[ducked]`,
      `[voice][ducked]amix=inputs=2:duration=first:normalize=0[aout]`,
    ].join(';');

    await execFileAsync(
      'ffmpeg',
      [
        '-y',
        '-i',
        concatenatedPath,
        '-stream_loop',
        '-1',
        '-i',
        bgmLocalPath,
        '-filter_complex',
        filterComplex,
        '-map',
        '0:v:0',
        '-map',
        '[aout]',
        '-c:v',
        'copy',
        '-c:a',
        'aac',
        '-b:a',
        '192k',
        '-movflags',
        '+faststart',
        outputPath,
      ],
      { maxBuffer: 10 * 1024 * 1024 },
    );
  }

  onProgress(95);
}
