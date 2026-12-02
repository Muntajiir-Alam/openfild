import {
  ApiSuccessResponse,
  AspectRatio,
  AttachedIngredient,
  CrawledVideoCandidate,
  CreateSceneInput,
  JobDTO,
  MediaType,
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
    createScene: builder.mutation<
      SceneDTO,
      { projectId: string; body: CreateSceneInput }
    >({
      query: ({ projectId, body }) => ({
        url: `/scenes/project/${projectId}`,
        method: 'POST',
        body,
      }),
      transformResponse: (res: ApiSuccessResponse<SceneDTO>) => unwrapApiResponse(res),
      invalidatesTags: (_res, _err, { projectId }) => [
        { type: 'ProjectDetail', id: projectId },
      ],
    }),
    duplicateScene: builder.mutation<SceneDTO, { sceneId: string; projectId: string }>({
      query: ({ sceneId }) => ({
        url: `/scenes/${sceneId}/duplicate`,
        method: 'POST',
      }),
      transformResponse: (res: ApiSuccessResponse<SceneDTO>) => unwrapApiResponse(res),
      invalidatesTags: (_res, _err, { projectId }) => [
        { type: 'ProjectDetail', id: projectId },
      ],
    }),
    deleteScene: builder.mutation<{ id: string }, { sceneId: string; projectId: string }>({
      query: ({ sceneId }) => ({
        url: `/scenes/${sceneId}`,
        method: 'DELETE',
      }),
      transformResponse: (res: ApiSuccessResponse<{ id: string }>) =>
        unwrapApiResponse(res),
      invalidatesTags: (_res, _err, { projectId }) => [
        { type: 'ProjectDetail', id: projectId },
      ],
    }),
    reorderScenes: builder.mutation<
      SceneDTO[],
      { projectId: string; orderedSceneIds: string[] }
    >({
      query: ({ projectId, orderedSceneIds }) => ({
        url: `/scenes/project/${projectId}/reorder`,
        method: 'PATCH',
        body: { orderedSceneIds },
      }),
      transformResponse: (res: ApiSuccessResponse<SceneDTO[]>) => unwrapApiResponse(res),
      invalidatesTags: (_res, _err, { projectId }) => [
        { type: 'ProjectDetail', id: projectId },
      ],
    }),
    deleteSceneTake: builder.mutation<
      SceneDTO,
      { sceneId: string; projectId: string; takeId: string }
    >({
      query: ({ sceneId, takeId }) => ({
        url: `/scenes/${sceneId}/takes/${encodeURIComponent(takeId)}`,
        method: 'DELETE',
      }),
      transformResponse: (res: ApiSuccessResponse<SceneDTO>) => unwrapApiResponse(res),
      invalidatesTags: (_res, _err, { projectId }) => [
        { type: 'ProjectDetail', id: projectId },
      ],
    }),
    assignMediaToScene: builder.mutation<
      SceneDTO,
      {
        sceneId: string;
        projectId: string;
        mediaUrl: string;
        mediaType?: MediaType;
        label?: string;
      }
    >({
      query: ({ sceneId, mediaUrl, mediaType, label }) => ({
        url: `/scenes/${sceneId}/assign-media`,
        method: 'PATCH',
        body: { mediaUrl, mediaType, label },
      }),
      transformResponse: (res: ApiSuccessResponse<SceneDTO>) => unwrapApiResponse(res),
      invalidatesTags: (_res, _err, { projectId }) => [
        { type: 'ProjectDetail', id: projectId },
      ],
    }),
    attachAudioToScene: builder.mutation<
      SceneDTO,
      { sceneId: string; projectId: string; file: File }
    >({
      query: ({ sceneId, file }) => {
        const formData = new FormData();
        formData.append('file', file);
        return {
          url: `/scenes/${sceneId}/attach-audio`,
          method: 'POST',
          body: formData,
        };
      },
      transformResponse: (res: ApiSuccessResponse<SceneDTO>) => unwrapApiResponse(res),
      invalidatesTags: (_res, _err, { projectId }) => [
        { type: 'ProjectDetail', id: projectId },
      ],
    }),
    crawlVideos: builder.query<
      CrawledVideoCandidate[],
      { q: string; aspectRatio?: AspectRatio }
    >({
      query: ({ q, aspectRatio = '9:16' }) =>
        `/scenes/crawl-videos?q=${encodeURIComponent(q)}&aspectRatio=${encodeURIComponent(aspectRatio)}`,
      transformResponse: (res: ApiSuccessResponse<CrawledVideoCandidate[]>) =>
        unwrapApiResponse(res),
    }),
    crawlSceneVideo: builder.mutation<
      SceneDTO,
      {
        sceneId: string;
        projectId: string;
        query?: string;
        videoUrl?: string;
        mode?: 'crawl' | 'motion_mp4';
        durationSec?: number;
      }
    >({
      query: ({ sceneId, query, videoUrl, mode, durationSec }) => ({
        url: `/scenes/${sceneId}/crawl-video`,
        method: 'POST',
        body: { query, videoUrl, mode, durationSec },
      }),
      transformResponse: (res: ApiSuccessResponse<SceneDTO>) => unwrapApiResponse(res),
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
  useCreateSceneMutation,
  useDuplicateSceneMutation,
  useDeleteSceneMutation,
  useReorderScenesMutation,
  useDeleteSceneTakeMutation,
  useAssignMediaToSceneMutation,
  useAttachAudioToSceneMutation,
  useLazyCrawlVideosQuery,
  useCrawlSceneVideoMutation,
} = scenesApi;
