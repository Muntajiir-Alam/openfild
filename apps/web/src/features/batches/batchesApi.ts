import {
  ApiSuccessResponse,
  BatchDTO,
  CreateBatchInput,
} from '@studio/shared-types';
import { studioApi, unwrapApiResponse } from '@/shared/api/studioApi';

export const batchesApi = studioApi.injectEndpoints({
  endpoints: (builder) => ({
    getBatches: builder.query<BatchDTO[], void>({
      query: () => '/batches',
      transformResponse: (res: ApiSuccessResponse<BatchDTO[]>) =>
        unwrapApiResponse(res),
      providesTags: ['BatchList'],
    }),
    getBatch: builder.query<BatchDTO, string>({
      query: (id) => `/batches/${id}`,
      transformResponse: (res: ApiSuccessResponse<BatchDTO>) =>
        unwrapApiResponse(res),
      providesTags: (_res, _err, id) => [{ type: 'BatchDetail', id }],
    }),
    createBatch: builder.mutation<BatchDTO, CreateBatchInput>({
      query: (body) => ({
        url: '/batches',
        method: 'POST',
        body,
      }),
      transformResponse: (res: ApiSuccessResponse<BatchDTO>) =>
        unwrapApiResponse(res),
      invalidatesTags: ['BatchList', 'ProjectList'],
    }),
    pauseBatch: builder.mutation<BatchDTO, string>({
      query: (id) => ({
        url: `/batches/${id}/pause`,
        method: 'POST',
      }),
      transformResponse: (res: ApiSuccessResponse<BatchDTO>) =>
        unwrapApiResponse(res),
      invalidatesTags: (_res, _err, id) => ['BatchList', { type: 'BatchDetail', id }],
    }),
    resumeBatch: builder.mutation<BatchDTO, string>({
      query: (id) => ({
        url: `/batches/${id}/resume`,
        method: 'POST',
      }),
      transformResponse: (res: ApiSuccessResponse<BatchDTO>) =>
        unwrapApiResponse(res),
      invalidatesTags: (_res, _err, id) => ['BatchList', { type: 'BatchDetail', id }],
    }),
    deleteBatch: builder.mutation<{ id: string }, string>({
      query: (id) => ({
        url: `/batches/${id}`,
        method: 'DELETE',
      }),
      transformResponse: (res: ApiSuccessResponse<{ id: string }>) =>
        unwrapApiResponse(res),
      invalidatesTags: ['BatchList', 'ProjectList'],
    }),
  }),
});

export const {
  useGetBatchesQuery,
  useGetBatchQuery,
  useCreateBatchMutation,
  usePauseBatchMutation,
  useResumeBatchMutation,
  useDeleteBatchMutation,
} = batchesApi;
