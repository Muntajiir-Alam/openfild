import fs from 'fs';
import fsPromises from 'fs/promises';
import { google } from 'googleapis';
import { Types } from 'mongoose';
import { AspectRatio, YoutubePrivacyStatus } from '@studio/shared-types';
import { env } from '../../../config/env';
import { resolveLocalFilePathFromUrl } from '../../../config/storage';
import { decrypt, encrypt } from '../../../shared/tokenCrypto';
import { SocialAccountModel } from '../socialAccount.model';

export interface YouTubeUploadParams {
  userId?: string;
  finalVideoUrl: string;
  thumbnailUrl?: string | null;
  aspectRatio: AspectRatio;
  captionTitle: string;
  description: string;
  hashtags: string[];
  privacyStatus?: YoutubePrivacyStatus;
  scheduledAt?: Date | null;
}

export interface PlatformUploadResult {
  platformVideoId: string;
  videoUrl: string;
}

export interface VideoStatMetrics {
  views: number;
  likes: number;
  comments: number;
}

async function getAuthenticatedYouTubeClient(userId?: string) {
  const account = await SocialAccountModel.findOne({
    ...(userId ? { userId: new Types.ObjectId(userId) } : {}),
    platform: 'YOUTUBE',
    isConnected: true,
  }).sort({ updatedAt: -1 });

  if (!account) {
    return null;
  }

  if (!env.YOUTUBE_CLIENT_ID || !env.YOUTUBE_CLIENT_SECRET) {
    return null;
  }

  const oauth2Client = new google.auth.OAuth2(
    env.YOUTUBE_CLIENT_ID,
    env.YOUTUBE_CLIENT_SECRET,
    env.YOUTUBE_REDIRECT_URI,
  );

  const accessToken = decrypt(account.accessTokenEncrypted);
  const refreshToken = account.refreshTokenEncrypted
    ? decrypt(account.refreshTokenEncrypted)
    : undefined;

  oauth2Client.setCredentials({
    access_token: accessToken,
    refresh_token: refreshToken,
    expiry_date: account.tokenExpiresAt ? account.tokenExpiresAt.getTime() : undefined,
  });

  const needsRefresh =
    refreshToken &&
    (!account.tokenExpiresAt ||
      account.tokenExpiresAt.getTime() <= Date.now() + 5 * 60 * 1000);

  if (needsRefresh) {
    const { credentials } = await oauth2Client.refreshAccessToken();
    if (credentials.access_token) {
      account.accessTokenEncrypted = encrypt(credentials.access_token);
      if (credentials.refresh_token) {
        account.refreshTokenEncrypted = encrypt(credentials.refresh_token);
      }
      if (credentials.expiry_date) {
        account.tokenExpiresAt = new Date(credentials.expiry_date);
      }
      await account.save();
      oauth2Client.setCredentials(credentials);
    }
  }

  return google.youtube({ version: 'v3', auth: oauth2Client });
}

export async function fetchYouTubeVideoStatsBatch(
  videoIds: string[],
  userId?: string,
): Promise<Map<string, VideoStatMetrics>> {
  const result = new Map<string, VideoStatMetrics>();
  const uniqueIds = Array.from(new Set(videoIds.filter(Boolean)));
  if (uniqueIds.length === 0) return result;

  const youtube = await getAuthenticatedYouTubeClient(userId);
  if (!youtube) return result;

  for (let i = 0; i < uniqueIds.length; i += 50) {
    const chunk = uniqueIds.slice(i, i + 50);
    const response = await youtube.videos.list({
      part: ['statistics'],
      id: chunk,
    });

    for (const item of response.data.items ?? []) {
      if (!item.id || !item.statistics) continue;
      result.set(item.id, {
        views: Number(item.statistics.viewCount ?? 0) || 0,
        likes: Number(item.statistics.likeCount ?? 0) || 0,
        comments: Number(item.statistics.commentCount ?? 0) || 0,
      });
    }
  }

  return result;
}

export async function uploadToYouTube(
  params: YouTubeUploadParams,
): Promise<PlatformUploadResult> {
  if (!env.YOUTUBE_CLIENT_ID || !env.YOUTUBE_CLIENT_SECRET) {
    throw new Error('YOUTUBE_CLIENT_ID and YOUTUBE_CLIENT_SECRET are not configured');
  }

  const youtube = await getAuthenticatedYouTubeClient(params.userId);
  if (!youtube) {
    throw new Error('No connected YouTube account found. Please connect YouTube first.');
  }

  const localVideoPath = resolveLocalFilePathFromUrl(params.finalVideoUrl);
  await fsPromises.access(localVideoPath);

  const normalizedHashtags = params.hashtags
    .map((tag) => (tag.startsWith('#') ? tag : `#${tag}`))
    .filter(Boolean);

  let fullDescription = params.description.trim();
  if (normalizedHashtags.length > 0) {
    fullDescription = `${fullDescription}\n\n${normalizedHashtags.join(' ')}`.trim();
  }
  if (
    params.aspectRatio === '9:16' &&
    !fullDescription.toLowerCase().includes('#shorts')
  ) {
    fullDescription = `${fullDescription}\n#Shorts`.trim();
  }

  const tags = normalizedHashtags.map((tag) => tag.replace(/^#/, ''));
  const isFutureSchedule =
    params.scheduledAt && params.scheduledAt.getTime() > Date.now() + 60_000;

  const response = await youtube.videos.insert({
    part: ['snippet', 'status'],
    requestBody: {
      snippet: {
        title: params.captionTitle.slice(0, 100),
        description: fullDescription,
        tags: tags.length > 0 ? tags : undefined,
      },
      status: isFutureSchedule
        ? {
            privacyStatus: 'private',
            publishAt: params.scheduledAt!.toISOString(),
          }
        : {
            privacyStatus: params.privacyStatus ?? 'public',
          },
    },
    media: {
      body: fs.createReadStream(localVideoPath),
    },
  });

  const videoId = response.data.id;
  if (!videoId) {
    throw new Error('YouTube upload succeeded without returning a video ID');
  }

  if (params.thumbnailUrl && params.aspectRatio === '16:9') {
    try {
      const localThumbPath = resolveLocalFilePathFromUrl(params.thumbnailUrl);
      await fsPromises.access(localThumbPath);
      await youtube.thumbnails.set({
        videoId,
        media: {
          body: fs.createReadStream(localThumbPath),
        },
      });
    } catch (thumbErr) {
      console.warn(
        `[YouTubeService] Video ${videoId} uploaded, but custom thumbnail attach failed:`,
        thumbErr instanceof Error ? thumbErr.message : String(thumbErr),
      );
    }
  }

  return {
    platformVideoId: videoId,
    videoUrl: `https://www.youtube.com/watch?v=${videoId}`,
  };
}
