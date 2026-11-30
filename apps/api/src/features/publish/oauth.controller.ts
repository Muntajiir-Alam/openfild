import { Request, Response } from 'express';
import { google } from 'googleapis';
import { Types } from 'mongoose';
import { env } from '../../config/env';
import { AppError, BadRequestError, NotFoundError } from '../../shared/middleware/error-handler';
import { encrypt } from '../../shared/tokenCrypto';
import { sendSuccess } from '../../shared/utils/http';
import { AuthenticatedRequest, requireAuthUserId } from '../auth/auth.middleware';
import { signOAuthState, verifyAuthToken, verifyOAuthState } from '../auth/auth.service';
import { SocialAccountModel, toSocialAccountDTO } from './socialAccount.model';

function resolveOAuthUserId(req: AuthenticatedRequest): string {
  if (req.authUser?.id) {
    return req.authUser.id;
  }
  const queryToken = typeof req.query.token === 'string' ? req.query.token.trim() : '';
  if (queryToken) {
    const payload = verifyAuthToken(queryToken);
    if (payload?.sub) {
      return payload.sub;
    }
  }
  throw new AppError('Authentication required to connect social accounts', 401, 'UNAUTHORIZED');
}

const GRAPH_API_BASE = 'https://graph.facebook.com/v21.0';

function createYouTubeOAuthClient() {
  if (!env.YOUTUBE_CLIENT_ID || !env.YOUTUBE_CLIENT_SECRET) {
    throw new BadRequestError(
      'YOUTUBE_CLIENT_ID and YOUTUBE_CLIENT_SECRET must be configured',
    );
  }
  return new google.auth.OAuth2(
    env.YOUTUBE_CLIENT_ID,
    env.YOUTUBE_CLIENT_SECRET,
    env.YOUTUBE_REDIRECT_URI,
  );
}

function getFrontendRedirectUrl(query: string): string {
  const base = env.FRONTEND_URL.replace(/\/+$/, '');
  return `${base}/settings?${query}`;
}

export async function startYouTubeAuth(
  req: AuthenticatedRequest,
  res: Response,
): Promise<void> {
  const userId = resolveOAuthUserId(req);
  const state = signOAuthState(userId);
  const oauth2Client = createYouTubeOAuthClient();
  const authUrl = oauth2Client.generateAuthUrl({
    access_type: 'offline',
    prompt: 'consent',
    state,
    scope: [
      'https://www.googleapis.com/auth/youtube.upload',
      'https://www.googleapis.com/auth/youtube.readonly',
    ],
  });

  res.redirect(authUrl);
}

export async function handleYouTubeCallback(req: Request, res: Response): Promise<void> {
  const errorParam = req.query.error as string | undefined;
  if (errorParam) {
    res.redirect(getFrontendRedirectUrl(`error=${encodeURIComponent(errorParam)}`));
    return;
  }

  const stateParam = typeof req.query.state === 'string' ? req.query.state : '';
  const userId = verifyOAuthState(stateParam);
  if (!userId || !Types.ObjectId.isValid(userId)) {
    res.redirect(getFrontendRedirectUrl('error=invalid_oauth_state'));
    return;
  }

  const code = req.query.code as string | undefined;
  if (!code) {
    throw new BadRequestError('Missing OAuth authorization code from Google');
  }

  const oauth2Client = createYouTubeOAuthClient();
  const { tokens } = await oauth2Client.getToken(code);

  if (!tokens.access_token) {
    throw new BadRequestError('Google OAuth did not return an access token');
  }

  oauth2Client.setCredentials(tokens);
  const youtube = google.youtube({ version: 'v3', auth: oauth2Client });
  const channelRes = await youtube.channels.list({
    part: ['snippet'],
    mine: true,
  });

  const channel = channelRes.data.items?.[0];
  if (!channel?.id) {
    throw new BadRequestError('No YouTube channel found for the authorized Google account');
  }

  const channelTitle = channel.snippet?.title || 'YouTube Channel';
  const encryptedAccess = encrypt(tokens.access_token);
  const encryptedRefresh = tokens.refresh_token ? encrypt(tokens.refresh_token) : undefined;
  const expiresAt = tokens.expiry_date
    ? new Date(tokens.expiry_date)
    : new Date(Date.now() + 3600 * 1000);

  await SocialAccountModel.findOneAndUpdate(
    {
      userId: new Types.ObjectId(userId),
      platform: 'YOUTUBE',
      platformAccountId: channel.id,
    },
    {
      $set: {
        userId: new Types.ObjectId(userId),
        accountName: channelTitle,
        accessTokenEncrypted: encryptedAccess,
        ...(encryptedRefresh ? { refreshTokenEncrypted: encryptedRefresh } : {}),
        tokenExpiresAt: expiresAt,
        isConnected: true,
      },
    },
    { upsert: true, new: true },
  );

  res.redirect(getFrontendRedirectUrl('connected=youtube'));
}

export async function startMetaAuth(
  req: AuthenticatedRequest,
  res: Response,
): Promise<void> {
  if (!env.META_APP_ID || !env.META_APP_SECRET) {
    throw new BadRequestError('META_APP_ID and META_APP_SECRET must be configured');
  }

  const userId = resolveOAuthUserId(req);
  const state = signOAuthState(userId);

  const params = new URLSearchParams({
    client_id: env.META_APP_ID,
    redirect_uri: env.META_REDIRECT_URI,
    state,
    scope: [
      'pages_show_list',
      'pages_read_engagement',
      'pages_manage_posts',
      'instagram_basic',
      'instagram_content_publish',
    ].join(','),
    response_type: 'code',
  });

  res.redirect(`https://www.facebook.com/v21.0/dialog/oauth?${params.toString()}`);
}

interface MetaTokenResponse {
  access_token: string;
  token_type?: string;
  expires_in?: number;
}

interface MetaAccountsResponse {
  data?: Array<{
    id: string;
    name: string;
    access_token: string;
    instagram_business_account?: {
      id: string;
      username?: string;
    };
  }>;
}

export async function handleMetaCallback(req: Request, res: Response): Promise<void> {
  const errorParam = req.query.error as string | undefined;
  if (errorParam) {
    res.redirect(getFrontendRedirectUrl(`error=${encodeURIComponent(errorParam)}`));
    return;
  }

  const stateParam = typeof req.query.state === 'string' ? req.query.state : '';
  const userId = verifyOAuthState(stateParam);
  if (!userId || !Types.ObjectId.isValid(userId)) {
    res.redirect(getFrontendRedirectUrl('error=invalid_oauth_state'));
    return;
  }

  const code = req.query.code as string | undefined;
  if (!code) {
    throw new BadRequestError('Missing OAuth authorization code from Meta');
  }

  if (!env.META_APP_ID || !env.META_APP_SECRET) {
    throw new BadRequestError('META_APP_ID and META_APP_SECRET must be configured');
  }

  // 1. Exchange code for short-lived token
  const shortUrl = new URL(`${GRAPH_API_BASE}/oauth/access_token`);
  shortUrl.searchParams.set('client_id', env.META_APP_ID);
  shortUrl.searchParams.set('redirect_uri', env.META_REDIRECT_URI);
  shortUrl.searchParams.set('client_secret', env.META_APP_SECRET);
  shortUrl.searchParams.set('code', code);

  const shortRes = await fetch(shortUrl.toString());
  if (!shortRes.ok) {
    throw new BadRequestError(`Meta token exchange failed (${shortRes.status})`);
  }
  const shortData = (await shortRes.json()) as MetaTokenResponse;

  // 2. Exchange short-lived token for 60-day long-lived token
  const longUrl = new URL(`${GRAPH_API_BASE}/oauth/access_token`);
  longUrl.searchParams.set('grant_type', 'fb_exchange_token');
  longUrl.searchParams.set('client_id', env.META_APP_ID);
  longUrl.searchParams.set('client_secret', env.META_APP_SECRET);
  longUrl.searchParams.set('fb_exchange_token', shortData.access_token);

  const longRes = await fetch(longUrl.toString());
  if (!longRes.ok) {
    throw new BadRequestError(`Meta long-lived token exchange failed (${longRes.status})`);
  }
  const longData = (await longRes.json()) as MetaTokenResponse;
  const userLongToken = longData.access_token;
  const expiresAt = new Date(
    Date.now() + (longData.expires_in ?? 60 * 24 * 3600) * 1000,
  );

  // 3. Fetch connected Facebook Pages and linked Instagram Business Accounts
  const accountsUrl = new URL(`${GRAPH_API_BASE}/me/accounts`);
  accountsUrl.searchParams.set(
    'fields',
    'id,name,access_token,instagram_business_account{id,username}',
  );
  accountsUrl.searchParams.set('access_token', userLongToken);

  const accountsRes = await fetch(accountsUrl.toString());
  if (!accountsRes.ok) {
    throw new BadRequestError(`Failed to fetch Meta pages (${accountsRes.status})`);
  }
  const accountsData = (await accountsRes.json()) as MetaAccountsResponse;
  const pages = accountsData.data ?? [];

  if (pages.length === 0) {
    res.redirect(getFrontendRedirectUrl('error=no_facebook_pages_found'));
    return;
  }

  const ownerObjectId = new Types.ObjectId(userId);
  for (const page of pages) {
    const encryptedPageToken = encrypt(page.access_token);

    await SocialAccountModel.findOneAndUpdate(
      { userId: ownerObjectId, platform: 'FACEBOOK', platformAccountId: page.id },
      {
        $set: {
          userId: ownerObjectId,
          accountName: page.name,
          accessTokenEncrypted: encryptedPageToken,
          tokenExpiresAt: expiresAt,
          isConnected: true,
        },
      },
      { upsert: true, new: true },
    );

    if (page.instagram_business_account?.id) {
      await SocialAccountModel.findOneAndUpdate(
        {
          userId: ownerObjectId,
          platform: 'INSTAGRAM',
          platformAccountId: page.instagram_business_account.id,
        },
        {
          $set: {
            userId: ownerObjectId,
            accountName:
              page.instagram_business_account.username || `${page.name} (IG)`,
            accessTokenEncrypted: encryptedPageToken,
            tokenExpiresAt: expiresAt,
            isConnected: true,
          },
        },
        { upsert: true, new: true },
      );
    }
  }

  res.redirect(getFrontendRedirectUrl('connected=meta'));
}

export async function listConnectedAccounts(
  req: AuthenticatedRequest,
  res: Response,
): Promise<void> {
  const userId = requireAuthUserId(req);
  const accounts = await SocialAccountModel.find({
    userId: new Types.ObjectId(userId),
    isConnected: true,
  }).sort({
    platform: 1,
    createdAt: -1,
  });
  sendSuccess(res, accounts.map(toSocialAccountDTO));
}

export async function disconnectAccount(
  req: AuthenticatedRequest,
  res: Response,
): Promise<void> {
  const userId = requireAuthUserId(req);
  const accountId = req.params.id as string;
  const deleted = await SocialAccountModel.findOneAndDelete({
    _id: new Types.ObjectId(accountId),
    userId: new Types.ObjectId(userId),
  });
  if (!deleted) {
    throw new NotFoundError('SocialAccount', accountId);
  }
  sendSuccess(res, { id: accountId });
}
