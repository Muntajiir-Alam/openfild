import { ApiSuccessResponse, BgmTrackPreset, VoicePreset } from '@studio/shared-types';
import { studioApi, unwrapApiResponse } from '@/shared/api/studioApi';

export const audioApi = studioApi.injectEndpoints({
  endpoints: (builder) => ({
    getVoices: builder.query<VoicePreset[], void>({
      query: () => '/audio/voices',
      transformResponse: (res: ApiSuccessResponse<VoicePreset[]>) => unwrapApiResponse(res),
    }),
    getBgmTracks: builder.query<BgmTrackPreset[], void>({
      query: () => '/audio/bgm-tracks',
      transformResponse: (res: ApiSuccessResponse<BgmTrackPreset[]>) =>
        unwrapApiResponse(res),
    }),
  }),
});

export const { useGetVoicesQuery, useGetBgmTracksQuery } = audioApi;
