import {
  ApiSuccessResponse,
  CreateTemplateInput,
  UpdateTemplateInput,
  VideoTemplate,
} from '@studio/shared-types';
import { studioApi, unwrapApiResponse } from '@/shared/api/studioApi';

export const templatesApi = studioApi.injectEndpoints({
  endpoints: (builder) => ({
    getTemplates: builder.query<VideoTemplate[], void>({
      query: () => '/templates',
      transformResponse: (res: ApiSuccessResponse<VideoTemplate[]>) =>
        unwrapApiResponse(res),
      providesTags: ['Template'],
    }),
    createTemplate: builder.mutation<VideoTemplate, CreateTemplateInput>({
      query: (body) => ({
        url: '/templates',
        method: 'POST',
        body,
      }),
      transformResponse: (res: ApiSuccessResponse<VideoTemplate>) =>
        unwrapApiResponse(res),
      invalidatesTags: ['Template'],
    }),
    updateTemplate: builder.mutation<
      VideoTemplate,
      { id: string; body: UpdateTemplateInput }
    >({
      query: ({ id, body }) => ({
        url: `/templates/${id}`,
        method: 'PATCH',
        body,
      }),
      transformResponse: (res: ApiSuccessResponse<VideoTemplate>) =>
        unwrapApiResponse(res),
      invalidatesTags: ['Template'],
    }),
    deleteTemplate: builder.mutation<{ id: string }, string>({
      query: (id) => ({
        url: `/templates/${id}`,
        method: 'DELETE',
      }),
      transformResponse: (res: ApiSuccessResponse<{ id: string }>) =>
        unwrapApiResponse(res),
      invalidatesTags: ['Template'],
    }),
  }),
});

export const {
  useGetTemplatesQuery,
  useCreateTemplateMutation,
  useUpdateTemplateMutation,
  useDeleteTemplateMutation,
} = templatesApi;
