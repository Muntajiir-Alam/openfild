import { ApiSuccessResponse, BgmTrackPreset, VoicePreset } from '@studio/shared-types';
import { studioApi, unwrapApiResponse } from '@/shared/api/studioApi';

export interface VoicePreviewResponse {
  audioUrl: string;
  provider: string;
  cached: boolean;
}

export const audioApi = studioApi.injectEndpoints({
  endpoints: (builder) => ({
    getVoices: builder.query<VoicePreset[], void>({
      query: () => '/audio/voices',
      transformResponse: (res: ApiSuccessResponse<VoicePreset[]>) => unwrapApiResponse(res),
    }),
    previewVoice: builder.mutation<
      VoicePreviewResponse,
      { voiceId: string; text?: string; rate?: string }
    >({
      query: (body) => ({
        url: '/audio/voices/preview',
        method: 'POST',
        body,
      }),
      transformResponse: (res: ApiSuccessResponse<VoicePreviewResponse>) =>
        unwrapApiResponse(res),
    }),
    getBgmTracks: builder.query<BgmTrackPreset[], void>({
      query: () => '/audio/bgm-tracks',
      transformResponse: (res: ApiSuccessResponse<BgmTrackPreset[]>) =>
        unwrapApiResponse(res),
    }),
  }),
});

export const {
  useGetVoicesQuery,
  usePreviewVoiceMutation,
  useGetBgmTracksQuery,
} = audioApi;
