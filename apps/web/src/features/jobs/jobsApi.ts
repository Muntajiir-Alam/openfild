import { ApiSuccessResponse, JobDTO } from '@studio/shared-types';
import { studioApi, unwrapApiResponse } from '@/shared/api/studioApi';

export const jobsApi = studioApi.injectEndpoints({
  endpoints: (builder) => ({
    retryJob: builder.mutation<JobDTO, string>({
      query: (jobId) => ({
        url: `/jobs/${jobId}/retry`,
        method: 'POST',
      }),
      transformResponse: (res: ApiSuccessResponse<JobDTO>) => unwrapApiResponse(res),
      invalidatesTags: (_res, _err, _jobId) => ['ProjectList'],
    }),
    deleteJob: builder.mutation<{ id: string }, string>({
      query: (jobId) => ({
        url: `/jobs/${jobId}`,
        method: 'DELETE',
      }),
      transformResponse: (res: ApiSuccessResponse<{ id: string }>) =>
        unwrapApiResponse(res),
    }),
  }),
});

export const { useRetryJobMutation, useDeleteJobMutation } = jobsApi;
