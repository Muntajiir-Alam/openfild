import {
  ApiSuccessResponse,
  JobDTO,
  SceneDTO,
  UpdateSceneInput,
} from '@studio/shared-types';
import { studioApi, unwrapApiResponse } from '@/shared/api/studioApi';

export interface UpdateSceneResponse {
  scene: SceneDTO;
  jobs: JobDTO[];
}

export const scenesApi = studioApi.injectEndpoints({
  endpoints: (builder) => ({
    updateScene: builder.mutation<
      UpdateSceneResponse,
      { sceneId: string; projectId: string; body: UpdateSceneInput }
    >({
      query: ({ sceneId, body }) => ({
        url: `/scenes/${sceneId}`,
        method: 'PATCH',
        body,
      }),
      transformResponse: (res: ApiSuccessResponse<UpdateSceneResponse>) =>
        unwrapApiResponse(res),
      invalidatesTags: (_res, _err, { projectId }) => [
        { type: 'ProjectDetail', id: projectId },
      ],
    }),
    regenerateSceneAudio: builder.mutation<
      UpdateSceneResponse,
      { sceneId: string; projectId: string }
    >({
      query: ({ sceneId }) => ({
        url: `/scenes/${sceneId}/regenerate-audio`,
        method: 'POST',
      }),
      transformResponse: (res: ApiSuccessResponse<UpdateSceneResponse>) =>
        unwrapApiResponse(res),
      invalidatesTags: (_res, _err, { projectId }) => [
        { type: 'ProjectDetail', id: projectId },
      ],
    }),
    regenerateSceneVisual: builder.mutation<
      UpdateSceneResponse,
      { sceneId: string; projectId: string; visualPrompt?: string; seed?: number }
    >({
      query: ({ sceneId, visualPrompt, seed }) => ({
        url: `/scenes/${sceneId}/regenerate-visual`,
        method: 'POST',
        body: {
          ...(visualPrompt !== undefined ? { visualPrompt } : {}),
          ...(seed !== undefined ? { seed } : {}),
        },
      }),
      transformResponse: (res: ApiSuccessResponse<UpdateSceneResponse>) =>
        unwrapApiResponse(res),
      invalidatesTags: (_res, _err, { projectId }) => [
        { type: 'ProjectDetail', id: projectId },
      ],
    }),
  }),
});

export const {
  useUpdateSceneMutation,
  useRegenerateSceneAudioMutation,
  useRegenerateSceneVisualMutation,
} = scenesApi;
