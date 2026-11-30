import fs from 'fs/promises';
import { Types } from 'mongoose';
import { env } from '../../../config/env';
import { resolveLocalFilePathFromUrl } from '../../../config/storage';
import { decrypt } from '../../../shared/tokenCrypto';
import { SocialAccountModel } from '../socialAccount.model';
import { PlatformUploadResult, VideoStatMetrics } from './youtube.service';

const GRAPH_API_BASE = 'https://graph.facebook.com/v21.0';
const IG_POLL_INTERVAL_MS = 5000;
const IG_MAX_POLL_ATTEMPTS = 30;

export interface MetaUploadParams {
  userId?: string;
  finalVideoUrl: string;
  captionTitle: string;
  description: string;
  hashtags: string[];
}

function buildCaption(params: MetaUploadParams): string {
  const tags = params.hashtags
    .map((t) => (t.startsWith('#') ? t : `#${t}`))
    .join(' ');
  return [params.captionTitle.trim(), params.description.trim(), tags]
    .filter(Boolean)
    .join('\n\n')
    .slice(0, 2200);
}

function resolvePublicHttpsVideoUrl(finalVideoUrl: string): string {
  if (/^https:\/\//i.test(finalVideoUrl)) {
    const parsed = new URL(finalVideoUrl);
    if (
      parsed.hostname === 'localhost' ||
      parsed.hostname === '127.0.0.1' ||
      parsed.hostname === '0.0.0.0'
    ) {
      throw new Error(
        'Meta servers cannot fetch localhost video URLs. Configure a public HTTPS PUBLIC_BASE_URL.',
      );
    }
    return finalVideoUrl;
  }

  const base = env.PUBLIC_BASE_URL.trim().replace(/\/+$/, '');
  if (!base) {
    throw new Error(
      'PUBLIC_BASE_URL is required for Meta (Instagram/Facebook) publishing so Meta servers can fetch the rendered MP4.',
    );
  }

  let parsedBase: URL;
  try {
    parsedBase = new URL(base);
  } catch {
    throw new Error(`Invalid PUBLIC_BASE_URL: '${base}'`);
  }

  if (
    parsedBase.protocol !== 'https:' ||
    parsedBase.hostname === 'localhost' ||
    parsedBase.hostname === '127.0.0.1' ||
    parsedBase.hostname === '0.0.0.0'
  ) {
    throw new Error(
      `PUBLIC_BASE_URL must be a public HTTPS URL (got '${base}'). Meta servers cannot fetch localhost or plain HTTP URLs.`,
    );
  }

  const normalizedPath = finalVideoUrl.startsWith('/')
    ? finalVideoUrl
    : `/${finalVideoUrl}`;
  return `${base}${normalizedPath}`;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export async function publishToInstagram(
  params: MetaUploadParams,
): Promise<PlatformUploadResult> {
  const account = await SocialAccountModel.findOne({
    ...(params.userId ? { userId: new Types.ObjectId(params.userId) } : {}),
    platform: 'INSTAGRAM',
    isConnected: true,
  }).sort({ updatedAt: -1 });

  if (!account) {
    throw new Error(
      'No connected Instagram Business account found. Please connect Meta first.',
    );
  }

  const accessToken = decrypt(account.accessTokenEncrypted);
  const igUserId = account.platformAccountId;
  const videoUrl = resolvePublicHttpsVideoUrl(params.finalVideoUrl);
  const caption = buildCaption(params);

  // 1. Create IG Reels media container
  const createRes = await fetch(`${GRAPH_API_BASE}/${igUserId}/media`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      media_type: 'REELS',
      video_url: videoUrl,
      caption,
      share_to_feed: true,
      access_token: accessToken,
    }),
  });

  if (!createRes.ok) {
    const errText = await createRes.text();
    throw new Error(`Instagram container creation failed (${createRes.status}): ${errText}`);
  }

  const createJson = (await createRes.json()) as { id?: string };
  const creationId = createJson.id;
  if (!creationId) {
    throw new Error('Instagram did not return a media creation ID');
  }

  // 2. Poll status_code until FINISHED (every 5s, max 30 attempts)
  let isFinished = false;
  for (let attempt = 1; attempt <= IG_MAX_POLL_ATTEMPTS; attempt++) {
    await sleep(IG_POLL_INTERVAL_MS);

    const statusUrl = new URL(`${GRAPH_API_BASE}/${creationId}`);
    statusUrl.searchParams.set('fields', 'status_code,status');
    statusUrl.searchParams.set('access_token', accessToken);

    const statusRes = await fetch(statusUrl.toString());
    if (!statusRes.ok) {
      throw new Error(`Instagram container status poll failed (${statusRes.status})`);
    }

    const statusJson = (await statusRes.json()) as {
      status_code?: string;
      status?: string;
    };

    if (statusJson.status_code === 'FINISHED') {
      isFinished = true;
      break;
    }

    if (statusJson.status_code === 'ERROR' || statusJson.status_code === 'EXPIRED') {
      throw new Error(
        `Instagram media processing failed (${statusJson.status_code}): ${statusJson.status ?? 'unknown error'}`,
      );
    }
  }

  if (!isFinished) {
    throw new Error(
      `Instagram media processing timed out after ${IG_MAX_POLL_ATTEMPTS} poll attempts`,
    );
  }

  // 3. Publish IG Reels container
  const publishRes = await fetch(`${GRAPH_API_BASE}/${igUserId}/media_publish`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      creation_id: creationId,
      access_token: accessToken,
    }),
  });

  if (!publishRes.ok) {
    const errText = await publishRes.text();
    throw new Error(`Instagram media_publish failed (${publishRes.status}): ${errText}`);
  }

  const publishJson = (await publishRes.json()) as { id?: string };
  if (!publishJson.id) {
    throw new Error('Instagram media_publish did not return a media ID');
  }

  return {
    platformVideoId: publishJson.id,
    videoUrl: `https://www.instagram.com/reel/${publishJson.id}/`,
  };
}

export async function publishToFacebook(
  params: MetaUploadParams,
): Promise<PlatformUploadResult> {
  const account = await SocialAccountModel.findOne({
    ...(params.userId ? { userId: new Types.ObjectId(params.userId) } : {}),
    platform: 'FACEBOOK',
    isConnected: true,
  }).sort({ updatedAt: -1 });

  if (!account) {
    throw new Error('No connected Facebook Page found. Please connect Meta first.');
  }

  const pageToken = decrypt(account.accessTokenEncrypted);
  const pageId = account.platformAccountId;
  const description = buildCaption(params);

  // Resolve local MP4 file size & buffer for upload_url binary transfer
  const localVideoPath = resolveLocalFilePathFromUrl(params.finalVideoUrl);
  const videoBuffer = await fs.readFile(localVideoPath);
  const fileSize = videoBuffer.byteLength;

  // 1. Start Facebook Reels upload session
  const startRes = await fetch(`${GRAPH_API_BASE}/${pageId}/video_reels`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      upload_phase: 'start',
      access_token: pageToken,
    }),
  });

  if (!startRes.ok) {
    const errText = await startRes.text();
    throw new Error(`Facebook Reels upload start failed (${startRes.status}): ${errText}`);
  }

  const startJson = (await startRes.json()) as {
    video_id?: string;
    upload_url?: string;
  };
  if (!startJson.video_id || !startJson.upload_url) {
    throw new Error('Facebook Reels upload start did not return video_id and upload_url');
  }

  // 2. Upload binary video payload to upload_url
  const uploadRes = await fetch(startJson.upload_url, {
    method: 'POST',
    headers: {
      Authorization: `OAuth ${pageToken}`,
      offset: '0',
      file_size: String(fileSize),
      'Content-Type': 'application/octet-stream',
    },
    body: videoBuffer,
  });

  if (!uploadRes.ok) {
    const errText = await uploadRes.text();
    throw new Error(`Facebook Reels binary upload failed (${uploadRes.status}): ${errText}`);
  }

  // 3. Finish upload & publish Reel
  const finishRes = await fetch(`${GRAPH_API_BASE}/${pageId}/video_reels`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      upload_phase: 'finish',
      video_id: startJson.video_id,
      video_state: 'PUBLISHED',
      description,
      access_token: pageToken,
    }),
  });

  if (!finishRes.ok) {
    const errText = await finishRes.text();
    throw new Error(`Facebook Reels publish finish failed (${finishRes.status}): ${errText}`);
  }

  return {
    platformVideoId: startJson.video_id,
    videoUrl: `https://www.facebook.com/reel/${startJson.video_id}`,
  };
}

export async function fetchInstagramReelMetrics(
  mediaId: string,
): Promise<VideoStatMetrics | null> {
  const account = await SocialAccountModel.findOne({
    platform: 'INSTAGRAM',
    isConnected: true,
  }).sort({ updatedAt: -1 });
  if (!account || !mediaId) return null;

  const accessToken = decrypt(account.accessTokenEncrypted);

  try {
    const insightsUrl = new URL(`${GRAPH_API_BASE}/${mediaId}/insights`);
    insightsUrl.searchParams.set('metric', 'plays,likes,comments');
    insightsUrl.searchParams.set('access_token', accessToken);

    const insightsRes = await fetch(insightsUrl.toString());
    if (insightsRes.ok) {
      const json = (await insightsRes.json()) as {
        data?: Array<{ name?: string; values?: Array<{ value?: number }> }>;
      };
      const metricMap = new Map<string, number>();
      for (const entry of json.data ?? []) {
        if (entry.name) {
          metricMap.set(entry.name, Number(entry.values?.[0]?.value ?? 0) || 0);
        }
      }
      return {
        views: metricMap.get('plays') ?? 0,
        likes: metricMap.get('likes') ?? 0,
        comments: metricMap.get('comments') ?? 0,
      };
    }

    // Fallback to media object fields when insights metric is unavailable
    const fallbackUrl = new URL(`${GRAPH_API_BASE}/${mediaId}`);
    fallbackUrl.searchParams.set('fields', 'like_count,comments_count');
    fallbackUrl.searchParams.set('access_token', accessToken);

    const fallbackRes = await fetch(fallbackUrl.toString());
    if (!fallbackRes.ok) return null;

    const fbJson = (await fallbackRes.json()) as {
      like_count?: number;
      comments_count?: number;
    };
    return {
      views: 0,
      likes: Number(fbJson.like_count ?? 0) || 0,
      comments: Number(fbJson.comments_count ?? 0) || 0,
    };
  } catch {
    return null;
  }
}

export async function fetchFacebookVideoMetrics(
  videoId: string,
): Promise<VideoStatMetrics | null> {
  const account = await SocialAccountModel.findOne({
    platform: 'FACEBOOK',
    isConnected: true,
  }).sort({ updatedAt: -1 });
  if (!account || !videoId) return null;

  const pageToken = decrypt(account.accessTokenEncrypted);

  try {
    const url = new URL(`${GRAPH_API_BASE}/${videoId}`);
    url.searchParams.set('fields', 'views,likes.summary(true),comments.summary(true)');
    url.searchParams.set('access_token', pageToken);

    const res = await fetch(url.toString());
    if (!res.ok) return null;

    const json = (await res.json()) as {
      views?: number;
      likes?: { summary?: { total_count?: number } };
      comments?: { summary?: { total_count?: number } };
    };

    return {
      views: Number(json.views ?? 0) || 0,
      likes: Number(json.likes?.summary?.total_count ?? 0) || 0,
      comments: Number(json.comments?.summary?.total_count ?? 0) || 0,
    };
  } catch {
    return null;
  }
}
