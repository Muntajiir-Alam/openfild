import {
  ApiSuccessResponse,
  AspectRatio,
  AttachedIngredient,
  JobDTO,
  SceneDTO,
  UpdateSceneInput,
} from '@studio/shared-types';
import { studioApi, unwrapApiResponse } from '@/shared/api/studioApi';

export interface UpdateSceneResponse {
  scene: SceneDTO;
  jobs: JobDTO[];
}

export interface GenerateTakesRequest {
  sceneId: string;
  projectId: string;
  prompt?: string;
  count: 1 | 2 | 4;
  attachedIngredients?: AttachedIngredient[];
  aspectRatio?: AspectRatio;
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
    generateSceneTakes: builder.mutation<UpdateSceneResponse, GenerateTakesRequest>({
      query: ({ sceneId, prompt, count, attachedIngredients, aspectRatio }) => ({
        url: `/scenes/${sceneId}/generate-takes`,
        method: 'POST',
        body: {
          ...(prompt !== undefined ? { prompt } : {}),
          count,
          attachedIngredients: attachedIngredients ?? [],
          ...(aspectRatio !== undefined ? { aspectRatio } : {}),
        },
      }),
      transformResponse: (res: ApiSuccessResponse<UpdateSceneResponse>) =>
        unwrapApiResponse(res),
      invalidatesTags: (_res, _err, { projectId }) => [
        { type: 'ProjectDetail', id: projectId },
      ],
    }),
    selectSceneTake: builder.mutation<
      SceneDTO,
      { sceneId: string; projectId: string; takeId: string }
    >({
      query: ({ sceneId, takeId }) => ({
        url: `/scenes/${sceneId}/select-take`,
        method: 'PATCH',
        body: { takeId },
      }),
      transformResponse: (res: ApiSuccessResponse<SceneDTO>) =>
        unwrapApiResponse(res),
      invalidatesTags: (_res, _err, { projectId }) => [
        { type: 'ProjectDetail', id: projectId },
      ],
    }),
    attachMediaToScene: builder.mutation<
      SceneDTO,
      { sceneId: string; projectId: string; file: File }
    >({
      query: ({ sceneId, file }) => {
        const formData = new FormData();
        formData.append('file', file);
        return {
          url: `/scenes/${sceneId}/attach-media`,
          method: 'POST',
          body: formData,
        };
      },
      transformResponse: (res: ApiSuccessResponse<SceneDTO>) =>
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
  useGenerateSceneTakesMutation,
  useSelectSceneTakeMutation,
  useAttachMediaToSceneMutation,
} = scenesApi;
