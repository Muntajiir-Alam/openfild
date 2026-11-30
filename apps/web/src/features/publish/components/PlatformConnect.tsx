import { PublishPlatform, SocialAccountDTO } from '@studio/shared-types';
import { CheckCircle2, Link2, Unplug, Youtube } from 'lucide-react';
import { useAppSelector } from '@/app/store';
import {
  useDisconnectSocialAccountMutation,
  useGetSocialAccountsQuery,
} from '../publishApi';

const API_BASE_URL = (import.meta.env.VITE_API_URL as string | undefined) || '';

interface PlatformCardMeta {
  platform: PublishPlatform;
  title: string;
  subtitle: string;
  authPath: string;
  pillClass: string;
}

const PLATFORM_CARDS: PlatformCardMeta[] = [
  {
    platform: 'YOUTUBE',
    title: 'YouTube',
    subtitle: 'Upload 9:16 Shorts and 16:9 videos via YouTube Data API v3',
    authPath: `${API_BASE_URL}/api/publish/auth/youtube`,
    pillClass: 'bg-red-50 text-[#EF4444] border-red-200',
  },
  {
    platform: 'INSTAGRAM',
    title: 'Instagram Business',
    subtitle: 'Auto-publish Reels via Meta Graph API v21.0 (requires public HTTPS video URL)',
    authPath: `${API_BASE_URL}/api/publish/auth/meta`,
    pillClass: 'bg-[#FEF3C7] text-[#92400E] border-amber-200',
  },
  {
    platform: 'FACEBOOK',
    title: 'Facebook Page',
    subtitle: 'Publish Reels directly to your linked Facebook Page',
    authPath: `${API_BASE_URL}/api/publish/auth/meta`,
    pillClass: 'bg-[#DCEADF] text-[#15803D] border-[#C8DEC9]',
  },
];

export function PlatformConnect() {
  const token = useAppSelector((state) => state.auth.token);
  const { data: accounts = [], isLoading } = useGetSocialAccountsQuery();
  const [disconnectAccount, { isLoading: isDisconnecting }] =
    useDisconnectSocialAccountMutation();

  const searchParams = new URLSearchParams(window.location.search);
  const connectedBanner = searchParams.get('connected');
  const errorBanner = searchParams.get('error');

  const getAccountForPlatform = (
    platform: PublishPlatform,
  ): SocialAccountDTO | undefined => accounts.find((acc) => acc.platform === platform);

  return (
    <div className="space-y-5">
      <div className="rounded-2xl border border-[#E6EBE8] bg-white p-6 shadow-sm">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#0D1710] text-[#22C55E]">
            <Link2 className="h-5 w-5" />
          </div>
          <div>
            <h2 className="text-lg font-semibold text-[#111827]">
              Connected Social Accounts
            </h2>
            <p className="text-xs text-[#6B7280]">
              OAuth 2.0 tokens are encrypted at rest with AES-256-GCM before storage.
            </p>
          </div>
        </div>

        {connectedBanner && (
          <div className="mt-4 flex items-center gap-2 rounded-xl border border-[#C8DEC9] bg-[#DCEADF] px-4 py-2.5 text-xs font-medium text-[#15803D]">
            <CheckCircle2 className="h-4 w-4 shrink-0 text-[#22C55E]" />
            Successfully connected{' '}
            <span className="font-semibold uppercase">{connectedBanner}</span>!
          </div>
        )}

        {errorBanner && (
          <div className="mt-4 rounded-xl border border-[#EF4444]/40 bg-red-50 px-4 py-2.5 text-xs text-[#EF4444]">
            OAuth connection error: {errorBanner}
          </div>
        )}

        <div className="mt-6 grid grid-cols-1 gap-5 md:grid-cols-3">
          {PLATFORM_CARDS.map((card) => {
            const connected = getAccountForPlatform(card.platform);

            return (
              <div
                key={card.platform}
                className="flex flex-col justify-between rounded-2xl border border-[#E6EBE8] bg-[#F5F7F6] p-5"
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span
                      className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold ${card.pillClass}`}
                    >
                      {card.platform === 'YOUTUBE' && <Youtube className="h-3.5 w-3.5" />}
                      {card.title}
                    </span>
                    <span
                      className={`text-[11px] font-semibold ${
                        connected ? 'text-[#15803D]' : 'text-[#6B7280]'
                      }`}
                    >
                      {connected ? 'Connected' : 'Not linked'}
                    </span>
                  </div>

                  <p className="mt-3 text-xs leading-relaxed text-[#6B7280]">
                    {card.subtitle}
                  </p>

                  {connected && (
                    <div className="mt-3 rounded-xl border border-[#C8DEC9] bg-[#DCEADF] px-3 py-2 text-xs">
                      <p className="font-semibold text-[#15803D]">
                        {connected.accountName}
                      </p>
                      <p className="mt-0.5 font-mono text-[10px] text-[#111827]/70">
                        ID: {connected.platformAccountId}
                      </p>
                    </div>
                  )}
                </div>

                <div className="mt-4 pt-2">
                  {connected ? (
                    <button
                      type="button"
                      disabled={isDisconnecting}
                      onClick={() => void disconnectAccount(connected.id)}
                      className="inline-flex w-full items-center justify-center gap-1.5 rounded-full border border-[#EF4444]/30 bg-red-50 px-4 py-2 text-xs font-semibold text-[#EF4444] transition hover:bg-red-100 disabled:opacity-50"
                    >
                      <Unplug className="h-3.5 w-3.5" />
                      Disconnect
                    </button>
                  ) : (
                    <a
                      href={
                        token
                          ? `${card.authPath}?token=${encodeURIComponent(token)}`
                          : card.authPath
                      }
                      className="inline-flex w-full items-center justify-center gap-1.5 rounded-full bg-[#0F1712] px-4 py-2 text-xs font-semibold text-white transition hover:bg-[#1C2A21]"
                    >
                      <Link2 className="h-3.5 w-3.5 text-[#22C55E]" />
                      {isLoading ? 'Checking...' : `Connect ${card.title}`}
                    </a>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
