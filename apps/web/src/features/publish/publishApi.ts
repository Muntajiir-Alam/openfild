import {
  ApiSuccessResponse,
  CreatePublishLogInput,
  PublishLogDTO,
  PublishProjectInput,
  SocialAccountDTO,
} from '@studio/shared-types';
import { studioApi, unwrapApiResponse } from '@/shared/api/studioApi';

export const publishApi = studioApi.injectEndpoints({
  endpoints: (builder) => ({
    getSocialAccounts: builder.query<SocialAccountDTO[], void>({
      query: () => '/publish/accounts',
      transformResponse: (res: ApiSuccessResponse<SocialAccountDTO[]>) =>
        unwrapApiResponse(res),
      providesTags: ['SocialAccount'],
    }),
    disconnectSocialAccount: builder.mutation<{ id: string }, string>({
      query: (accountId) => ({
        url: `/publish/accounts/${accountId}`,
        method: 'DELETE',
      }),
      transformResponse: (res: ApiSuccessResponse<{ id: string }>) =>
        unwrapApiResponse(res),
      invalidatesTags: ['SocialAccount'],
    }),
    getProjectPublishLogs: builder.query<PublishLogDTO[], string>({
      query: (projectId) => `/projects/${projectId}/publish-logs`,
      transformResponse: (res: ApiSuccessResponse<PublishLogDTO[]>) =>
        unwrapApiResponse(res),
      providesTags: (_res, _err, projectId) => [{ type: 'PublishLog', id: projectId }],
    }),
    publishProject: builder.mutation<
      PublishLogDTO[],
      { projectId: string; body: PublishProjectInput }
    >({
      query: ({ projectId, body }) => ({
        url: `/projects/${projectId}/publish`,
        method: 'POST',
        body,
      }),
      transformResponse: (res: ApiSuccessResponse<PublishLogDTO[]>) =>
        unwrapApiResponse(res),
      invalidatesTags: (_res, _err, { projectId }) => [
        { type: 'ProjectDetail', id: projectId },
        { type: 'PublishLog', id: projectId },
      ],
    }),
    retryPublishLog: builder.mutation<
      PublishLogDTO,
      { logId: string; projectId: string }
    >({
      query: ({ logId }) => ({
        url: `/publish/logs/${logId}/retry`,
        method: 'POST',
      }),
      transformResponse: (res: ApiSuccessResponse<PublishLogDTO>) => unwrapApiResponse(res),
      invalidatesTags: (_res, _err, { projectId }) => [
        { type: 'ProjectDetail', id: projectId },
        { type: 'PublishLog', id: projectId },
      ],
    }),
    createPublishLog: builder.mutation<PublishLogDTO, CreatePublishLogInput>({
      query: (body) => ({
        url: '/publish',
        method: 'POST',
        body,
      }),
      transformResponse: (res: ApiSuccessResponse<PublishLogDTO>) => unwrapApiResponse(res),
      invalidatesTags: (_res, _err, body) => [
        { type: 'ProjectDetail', id: body.projectId },
        { type: 'PublishLog', id: body.projectId },
      ],
    }),
    deletePublishLog: builder.mutation<
      { id: string },
      { logId: string; projectId: string }
    >({
      query: ({ logId }) => ({
        url: `/publish/logs/${logId}`,
        method: 'DELETE',
      }),
      transformResponse: (res: ApiSuccessResponse<{ id: string }>) => unwrapApiResponse(res),
      invalidatesTags: (_res, _err, { projectId }) => [
        { type: 'ProjectDetail', id: projectId },
        { type: 'PublishLog', id: projectId },
      ],
    }),
  }),
});

export const {
  useGetSocialAccountsQuery,
  useDisconnectSocialAccountMutation,
  useGetProjectPublishLogsQuery,
  usePublishProjectMutation,
  useRetryPublishLogMutation,
  useCreatePublishLogMutation,
  useDeletePublishLogMutation,
} = publishApi;
