import {
  AnalyticsOverviewDTO,
  AnalyticsRange,
  ApiSuccessResponse,
  TriggerAnalyticsSyncResponse,
} from '@studio/shared-types';
import { studioApi, unwrapApiResponse } from '@/shared/api/studioApi';

export const analyticsApi = studioApi.injectEndpoints({
  endpoints: (builder) => ({
    getAnalyticsOverview: builder.query<AnalyticsOverviewDTO, AnalyticsRange>({
      query: (range = '7d') => `/analytics/overview?range=${range}`,
      transformResponse: (res: ApiSuccessResponse<AnalyticsOverviewDTO>) =>
        unwrapApiResponse(res),
      providesTags: (_res, _err, range) => [
        'Analytics',
        { type: 'Analytics', id: range },
      ],
    }),
    triggerAnalyticsSync: builder.mutation<TriggerAnalyticsSyncResponse, void>({
      query: () => ({
        url: '/analytics/sync',
        method: 'POST',
      }),
      transformResponse: (res: ApiSuccessResponse<TriggerAnalyticsSyncResponse>) =>
        unwrapApiResponse(res),
      invalidatesTags: ['Analytics', 'PublishLog'],
    }),
  }),
});

export const {
  useGetAnalyticsOverviewQuery,
  useTriggerAnalyticsSyncMutation,
} = analyticsApi;
