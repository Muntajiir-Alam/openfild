import { execFile } from 'child_process';
import fs from 'fs/promises';
import os from 'os';
import path from 'path';
import { promisify } from 'util';
import { AspectRatio, CrawledVideoCandidate } from '@studio/shared-types';
import { env } from '../../config/env';
import { generateProceduralBackdropPng } from './visual.service';

const execFileAsync = promisify(execFile);

const BROWSER_USER_AGENT =
  'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36 OpenfildCrawler/1.0';
const CRAWL_TIMEOUT_MS = 12_000;
const VIDEO_DOWNLOAD_TIMEOUT_MS = 45_000;
const MAX_VIDEO_DOWNLOAD_BYTES = 80 * 1024 * 1024;

function isUsableApiKey(key: string | undefined): key is string {
  if (!key) return false;
  const trimmed = key.trim();
  if (!trimmed) return false;
  if (trimmed.includes('your-') || trimmed.includes('placeholder')) return false;
  return true;
}

function sanitizeSearchKeywords(raw: string): string {
  const cleaned = raw
    .replace(/[^\p{L}\p{N}\s-]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  const words = cleaned.split(' ').filter((w) => w.length > 2).slice(0, 5);
  return words.join(' ') || 'cinematic nature abstract';
}

async function fetchWithTimeout(
  url: string,
  init: RequestInit = {},
  timeoutMs = CRAWL_TIMEOUT_MS,
): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, {
      ...init,
      signal: controller.signal,
    });
  } finally {
    clearTimeout(timer);
  }
}

async function searchPexelsApi(
  query: string,
  aspectRatio: AspectRatio,
  perPage: number,
): Promise<CrawledVideoCandidate[]> {
  if (!isUsableApiKey(env.PEXELS_API_KEY)) return [];
  const orientation = aspectRatio === '9:16' ? 'portrait' : 'landscape';
  const url = `https://api.pexels.com/videos/search?query=${encodeURIComponent(query)}&orientation=${orientation}&per_page=${perPage}`;
  const res = await fetchWithTimeout(url, {
    headers: { Authorization: env.PEXELS_API_KEY.trim() },
  });
  if (!res.ok) return [];
  const data = (await res.json()) as {
    videos?: Array<{
      id: number;
      duration?: number;
      image?: string;
      url?: string;
      video_files?: Array<{
        link?: string;
        quality?: string;
        file_type?: string;
        width?: number;
        height?: number;
      }>;
    }>;
  };
  const results: CrawledVideoCandidate[] = [];
  for (const v of data.videos ?? []) {
    const mp4 =
      v.video_files?.find((f) => f.file_type === 'video/mp4' && f.quality === 'hd') ??
      v.video_files?.find((f) => f.file_type === 'video/mp4') ??
      v.video_files?.[0];
    if (!mp4?.link) continue;
    results.push({
      id: `pexels_${v.id}`,
      title: `${query} · Pexels #${v.id}`,
      videoUrl: mp4.link,
      previewImageUrl: v.image ?? null,
      source: 'pexels',
      durationSec: v.duration ?? null,
      width: mp4.width ?? null,
      height: mp4.height ?? null,
    });
  }
  return results;
}

async function searchPixabayApi(
  query: string,
  perPage: number,
): Promise<CrawledVideoCandidate[]> {
  if (!isUsableApiKey(env.PIXABAY_API_KEY)) return [];
  const url = `https://pixabay.com/api/videos/?key=${encodeURIComponent(env.PIXABAY_API_KEY.trim())}&q=${encodeURIComponent(query)}&per_page=${perPage}`;
  const res = await fetchWithTimeout(url);
  if (!res.ok) return [];
  const data = (await res.json()) as {
    hits?: Array<{
      id: number;
      tags?: string;
      duration?: number;
      picture_id?: string;
      videos?: {
        medium?: { url?: string; width?: number; height?: number; thumbnail?: string };
        small?: { url?: string; width?: number; height?: number; thumbnail?: string };
      };
    }>;
  };
  const results: CrawledVideoCandidate[] = [];
  for (const hit of data.hits ?? []) {
    const vid = hit.videos?.medium ?? hit.videos?.small;
    if (!vid?.url) continue;
    results.push({
      id: `pixabay_${hit.id}`,
      title: hit.tags ? `${hit.tags}` : `${query} · Pixabay`,
      videoUrl: vid.url,
      previewImageUrl:
        vid.thumbnail ??
        (hit.picture_id
          ? `https://i.vimeocdn.com/video/${hit.picture_id}_640x360.jpg`
          : null),
      source: 'pixabay',
      durationSec: hit.duration ?? null,
      width: vid.width ?? null,
      height: vid.height ?? null,
    });
  }
  return results;
}

/**
 * Zero-key JS Web Crawler targeting public Pexels video search HTML + embedded JSON.
 */
async function crawlPexelsPublicHtml(
  query: string,
  limit: number,
): Promise<CrawledVideoCandidate[]> {
  const slug = encodeURIComponent(query.toLowerCase());
  const url = `https://www.pexels.com/search/videos/${slug}/`;
  try {
    const res = await fetchWithTimeout(url, {
      headers: {
        'User-Agent': BROWSER_USER_AGENT,
        Accept: 'text/html,application/xhtml+xml',
        'Accept-Language': 'en-US,en;q=0.9',
      },
    });
    if (!res.ok) return [];
    const html = await res.text();
    const mp4Matches = Array.from(
      new Set(
        html.match(/https:\/\/videos\.pexels\.com\/video-files\/[a-zA-Z0-9_./-]+\.mp4/g) ??
          [],
      ),
    );
    return mp4Matches.slice(0, limit).map((mp4Url, idx) => ({
      id: `pexels_crawl_${idx}_${Date.now()}`,
      title: `${query} · Stock Clip #${idx + 1}`,
      videoUrl: mp4Url,
      previewImageUrl: null,
      source: 'pexels',
      durationSec: null,
      width: null,
      height: null,
    }));
  } catch {
    return [];
  }
}

/**
 * Keyless Wikimedia Commons video crawler (CC0 / CC-BY open stock & documentary footage).
 */
async function crawlWikimediaVideos(
  query: string,
  limit: number,
): Promise<CrawledVideoCandidate[]> {
  const apiUrl =
    `https://commons.wikimedia.org/w/api.php?action=query&generator=search` +
    `&gsrnamespace=6&gsrsearch=${encodeURIComponent(`${query} filetype:video`)}` +
    `&gsrlimit=${Math.min(limit * 2, 12)}&prop=videoinfo&viprop=url|mime|dimensions|thumburl` +
    `&iiurlwidth=480&format=json&origin=*`;
  try {
    const res = await fetchWithTimeout(apiUrl, {
      headers: { 'User-Agent': BROWSER_USER_AGENT },
    });
    if (!res.ok) return [];
    const data = (await res.json()) as {
      query?: {
        pages?: Record<
          string,
          {
            pageid: number;
            title?: string;
            videoinfo?: Array<{
              url?: string;
              mime?: string;
              width?: number;
              height?: number;
              duration?: number;
              thumburl?: string;
            }>;
          }
        >;
      };
    };

    const pages = Object.values(data.query?.pages ?? {});
    const results: CrawledVideoCandidate[] = [];
    for (const p of pages) {
      const info = p.videoinfo?.[0];
      if (!info?.url) continue;
      if (!/\.(webm|mp4)(\?|$)/i.test(info.url)) continue;
      const cleanTitle = (p.title ?? query)
        .replace(/^File:/i, '')
        .replace(/\.(webm|mp4)$/i, '')
        .replace(/_/g, ' ')
        .slice(0, 80);
      results.push({
        id: `wiki_${p.pageid}`,
        title: cleanTitle,
        videoUrl: info.url,
        previewImageUrl: info.thumburl ?? null,
        source: 'wikimedia',
        durationSec: info.duration ? Math.round(info.duration) : null,
        width: info.width ?? null,
        height: info.height ?? null,
      });
      if (results.length >= limit) break;
    }
    return results;
  } catch {
    return [];
  }
}

/**
 * Keyless Internet Archive public domain movie/stock clip crawler.
 */
async function crawlInternetArchiveVideos(
  query: string,
  limit: number,
): Promise<CrawledVideoCandidate[]> {
  const searchUrl =
    `https://archive.org/advancedsearch.php?q=${encodeURIComponent(`(${query}) AND mediatype:movies`)}` +
    `&fl[]=identifier&fl[]=title&rows=${Math.min(limit, 5)}&output=json`;
  try {
    const res = await fetchWithTimeout(searchUrl, {
      headers: { 'User-Agent': BROWSER_USER_AGENT },
    });
    if (!res.ok) return [];
    const data = (await res.json()) as {
      response?: { docs?: Array<{ identifier: string; title?: string }> };
    };
    const docs = data.response?.docs ?? [];
    const resolved = await Promise.all(
      docs.slice(0, 4).map(async (doc): Promise<CrawledVideoCandidate | null> => {
        try {
          const metaRes = await fetchWithTimeout(
            `https://archive.org/metadata/${encodeURIComponent(doc.identifier)}/files`,
            { headers: { 'User-Agent': BROWSER_USER_AGENT } },
            6000,
          );
          if (!metaRes.ok) return null;
          const metaJson = (await metaRes.json()) as {
            result?: Array<{ name?: string; format?: string; length?: string; size?: string }>;
          };
          const mp4File = (metaJson.result ?? []).find(
            (f) =>
              f.name &&
              /\.mp4$/i.test(f.name) &&
              Number.parseInt(f.size ?? '0', 10) < MAX_VIDEO_DOWNLOAD_BYTES,
          );
          if (!mp4File?.name) return null;
          const durParsed = Number.parseFloat(mp4File.length ?? '');
          return {
            id: `archive_${doc.identifier}`,
            title: (doc.title ?? doc.identifier).slice(0, 80),
            videoUrl: `https://archive.org/download/${encodeURIComponent(doc.identifier)}/${encodeURIComponent(mp4File.name)}`,
            previewImageUrl: `https://archive.org/services/img/${encodeURIComponent(doc.identifier)}`,
            source: 'archive',
            durationSec: Number.isFinite(durParsed) ? Math.round(durParsed) : null,
            width: null,
            height: null,
          };
        } catch {
          return null;
        }
      }),
    );
    return resolved.filter((item): item is CrawledVideoCandidate => Boolean(item));
  } catch {
    return [];
  }
}

export async function searchFreeStockVideos(params: {
  query: string;
  aspectRatio?: AspectRatio;
  limit?: number;
}): Promise<CrawledVideoCandidate[]> {
  const cleanQuery = sanitizeSearchKeywords(params.query);
  const limit = Math.min(Math.max(params.limit ?? 8, 1), 16);
  const aspectRatio = params.aspectRatio ?? '9:16';

  const batches = await Promise.allSettled([
    searchPexelsApi(cleanQuery, aspectRatio, limit),
    searchPixabayApi(cleanQuery, limit),
    crawlPexelsPublicHtml(cleanQuery, 4),
    crawlWikimediaVideos(cleanQuery, 4),
    crawlInternetArchiveVideos(cleanQuery, 3),
  ]);

  const seenUrls = new Set<string>();
  const combined: CrawledVideoCandidate[] = [];

  for (const batch of batches) {
    if (batch.status !== 'fulfilled') continue;
    for (const item of batch.value) {
      if (seenUrls.has(item.videoUrl)) continue;
      seenUrls.add(item.videoUrl);
      combined.push(item);
      if (combined.length >= limit) return combined;
    }
  }

  return combined;
}

/**
 * Downloads a remote crawled video (.mp4/.webm), normalizes/transcodes to browser-safe
 * H.264 MP4 when needed, and returns a Buffer ready to store locally.
 */
export async function downloadAndNormalizeCrawledVideo(
  videoUrl: string,
  maxDurationSec = 12,
): Promise<{ buffer: Buffer; mimeType: string }> {
  const res = await fetchWithTimeout(
    videoUrl,
    {
      headers: {
        'User-Agent': BROWSER_USER_AGENT,
        Accept: 'video/mp4,video/webm,video/*,*/*',
      },
    },
    VIDEO_DOWNLOAD_TIMEOUT_MS,
  );

  if (!res.ok) {
    throw new Error(`Stock video server returned HTTP ${res.status}`);
  }

  const rawBuffer = Buffer.from(await res.arrayBuffer());
  if (rawBuffer.length < 10_000) {
    throw new Error('Downloaded video clip was empty or invalid');
  }
  if (rawBuffer.length > MAX_VIDEO_DOWNLOAD_BYTES) {
    throw new Error('Selected video exceeds 80MB safety cap');
  }

  const isWebm =
    /\.webm(\?|$)/i.test(videoUrl) ||
    (res.headers.get('content-type') || '').toLowerCase().includes('webm');

  if (!isWebm && rawBuffer.length < 25 * 1024 * 1024) {
    return { buffer: rawBuffer, mimeType: 'video/mp4' };
  }

  const tempDir = await fs.mkdtemp(path.join(os.tmpdir(), 'openfild-crawl-vid-'));
  const inPath = path.join(tempDir, isWebm ? 'raw.webm' : 'raw.mp4');
  const outPath = path.join(tempDir, 'normalized.mp4');
  try {
    await fs.writeFile(inPath, rawBuffer);
    await execFileAsync(
      'ffmpeg',
      [
        '-y',
        '-i',
        inPath,
        '-t',
        String(Math.max(3, Math.min(20, maxDurationSec))),
        '-an',
        '-c:v',
        'libx264',
        '-preset',
        'veryfast',
        '-pix_fmt',
        'yuv420p',
        '-movflags',
        '+faststart',
        outPath,
      ],
      { timeout: 60_000 },
    );
    const normalized = await fs.readFile(outPath);
    return { buffer: normalized, mimeType: 'video/mp4' };
  } finally {
    await fs.rm(tempDir, { recursive: true, force: true });
  }
}

/**
 * Zero-cost Local Animated MP4 Generator:
 * Renders a Lemo-Opuscar procedural base frame and animates smooth cinematic zoom/pan motion
 * via FFmpeg zoompan into a real H.264 MP4 clip — works offline & 100% free.
 */
export async function generateLocalMotionVideoClip(params: {
  prompt: string;
  aspectRatio: AspectRatio;
  seed: number;
  stylePreset?: string;
  durationSec?: number;
}): Promise<{ buffer: Buffer; mimeType: string }> {
  const durationSec = Math.max(3, Math.min(12, Math.round(params.durationSec ?? 5)));
  const fps = 30;
  const totalFrames = durationSec * fps;
  const isLandscape = params.aspectRatio === '16:9';
  const width = isLandscape ? 1280 : 720;
  const height = isLandscape ? 720 : 1280;

  const basePng = generateProceduralBackdropPng({
    prompt: params.prompt,
    width,
    height,
    seed: params.seed,
    stylePreset: params.stylePreset,
  });

  const tempDir = await fs.mkdtemp(path.join(os.tmpdir(), 'openfild-motion-mp4-'));
  const imgPath = path.join(tempDir, 'base.png');
  const outPath = path.join(tempDir, 'motion.mp4');

  try {
    await fs.writeFile(imgPath, basePng);
    const zoomExpr =
      params.seed % 2 === 0
        ? `min(zoom+0.0014,1.25)`
        : `if(lte(zoom,1.0),1.22,max(1.001,zoom-0.0014))`;

    await execFileAsync(
      'ffmpeg',
      [
        '-y',
        '-loop',
        '1',
        '-i',
        imgPath,
        '-vf',
        `scale=${width * 2}:${height * 2},zoompan=z='${zoomExpr}':x='iw/2-(iw/zoom/2)+sin(on/45)*24':y='ih/2-(ih/zoom/2)':d=${totalFrames}:s=${width}x${height}:fps=${fps},format=yuv420p`,
        '-t',
        String(durationSec),
        '-c:v',
        'libx264',
        '-preset',
        'veryfast',
        '-movflags',
        '+faststart',
        outPath,
      ],
      { timeout: 60_000 },
    );

    const mp4Buffer = await fs.readFile(outPath);
    return { buffer: mp4Buffer, mimeType: 'video/mp4' };
  } finally {
    await fs.rm(tempDir, { recursive: true, force: true });
  }
}
