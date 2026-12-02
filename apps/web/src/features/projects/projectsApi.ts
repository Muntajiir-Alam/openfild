import {
  AgentEditResponse,
  AgentMacroId,
  ApiSuccessResponse,
  CopilotChatMessageInput,
  CopilotChatResponse,
  CreateProjectInput,
  GenerateThumbnailInput,
  JobDTO,
  ProjectDTO,
  ProjectDetailDTO,
  StartAutoPilotInput,
  TimelineState,
  UpdateAudioSettingsInput,
  UpdateProjectInput,
} from '@studio/shared-types';
import { studioApi, unwrapApiResponse } from '@/shared/api/studioApi';

export const projectsApi = studioApi.injectEndpoints({
  endpoints: (builder) => ({
    getProjects: builder.query<ProjectDTO[], void>({
      query: () => '/projects',
      transformResponse: (res: ApiSuccessResponse<ProjectDTO[]>) => unwrapApiResponse(res),
      providesTags: ['ProjectList'],
    }),
    getProjectDetail: builder.query<ProjectDetailDTO, string>({
      query: (projectId) => `/projects/${projectId}`,
      transformResponse: (res: ApiSuccessResponse<ProjectDetailDTO>) => unwrapApiResponse(res),
      providesTags: (_result, _error, projectId) => [
        { type: 'ProjectDetail', id: projectId },
      ],
    }),
    createProject: builder.mutation<ProjectDetailDTO, CreateProjectInput>({
      query: (body) => ({
        url: '/projects',
        method: 'POST',
        body,
      }),
      transformResponse: (res: ApiSuccessResponse<ProjectDetailDTO>) => unwrapApiResponse(res),
      invalidatesTags: ['ProjectList'],
    }),
    updateProject: builder.mutation<ProjectDTO, { id: string; body: UpdateProjectInput }>({
      query: ({ id, body }) => ({
        url: `/projects/${id}`,
        method: 'PATCH',
        body,
      }),
      transformResponse: (res: ApiSuccessResponse<ProjectDTO>) => unwrapApiResponse(res),
      invalidatesTags: (_res, _err, { id }) => [
        'ProjectList',
        { type: 'ProjectDetail', id },
      ],
    }),
    deleteProject: builder.mutation<{ id: string }, string>({
      query: (id) => ({
        url: `/projects/${id}`,
        method: 'DELETE',
      }),
      transformResponse: (res: ApiSuccessResponse<{ id: string }>) => unwrapApiResponse(res),
      invalidatesTags: ['ProjectList'],
    }),
    duplicateProject: builder.mutation<ProjectDetailDTO, string>({
      query: (id) => ({
        url: `/projects/${id}/duplicate`,
        method: 'POST',
      }),
      transformResponse: (res: ApiSuccessResponse<ProjectDetailDTO>) => unwrapApiResponse(res),
      invalidatesTags: ['ProjectList'],
    }),
    renderProject: builder.mutation<JobDTO, string>({
      query: (id) => ({
        url: `/projects/${id}/render`,
        method: 'POST',
      }),
      transformResponse: (res: ApiSuccessResponse<JobDTO>) => unwrapApiResponse(res),
      invalidatesTags: (_res, _err, id) => [{ type: 'ProjectDetail', id }],
    }),
    analyzeProject: builder.mutation<JobDTO, string>({
      query: (id) => ({
        url: `/projects/${id}/analyze`,
        method: 'POST',
      }),
      transformResponse: (res: ApiSuccessResponse<JobDTO>) => unwrapApiResponse(res),
      invalidatesTags: (_res, _err, id) => [
        'ProjectList',
        { type: 'ProjectDetail', id },
      ],
    }),
    generateProjectAudio: builder.mutation<
      { queuedCount: number; jobs: JobDTO[] },
      { projectId: string; onlyMissing?: boolean }
    >({
      query: ({ projectId, onlyMissing = false }) => ({
        url: `/projects/${projectId}/generate-audio`,
        method: 'POST',
        body: { onlyMissing },
      }),
      transformResponse: (
        res: ApiSuccessResponse<{ queuedCount: number; jobs: JobDTO[] }>,
      ) => unwrapApiResponse(res),
      invalidatesTags: (_res, _err, { projectId }) => [
        'ProjectList',
        { type: 'ProjectDetail', id: projectId },
      ],
    }),
    generateProjectVisuals: builder.mutation<
      { queuedCount: number; queuedJobIds: string[]; jobs: JobDTO[] },
      { projectId: string; onlyMissing?: boolean }
    >({
      query: ({ projectId, onlyMissing = false }) => ({
        url: `/projects/${projectId}/generate-visuals`,
        method: 'POST',
        body: { onlyMissing },
      }),
      transformResponse: (
        res: ApiSuccessResponse<{
          queuedCount: number;
          queuedJobIds: string[];
          jobs: JobDTO[];
        }>,
      ) => unwrapApiResponse(res),
      invalidatesTags: (_res, _err, { projectId }) => [
        'ProjectList',
        { type: 'ProjectDetail', id: projectId },
      ],
    }),
    updateProjectAudioSettings: builder.mutation<
      ProjectDTO,
      { id: string; body: UpdateAudioSettingsInput }
    >({
      query: ({ id, body }) => ({
        url: `/projects/${id}/audio-settings`,
        method: 'PATCH',
        body,
      }),
      transformResponse: (res: ApiSuccessResponse<ProjectDTO>) => unwrapApiResponse(res),
      invalidatesTags: (_res, _err, { id }) => [{ type: 'ProjectDetail', id }],
    }),
    saveProjectTimeline: builder.mutation<
      ProjectDTO,
      { id: string; timeline: TimelineState }
    >({
      query: ({ id, timeline }) => ({
        url: `/projects/${id}/timeline`,
        method: 'PATCH',
        body: timeline,
      }),
      transformResponse: (res: ApiSuccessResponse<ProjectDTO>) => unwrapApiResponse(res),
      invalidatesTags: (_res, _err, { id }) => ['ProjectList', { type: 'ProjectDetail', id }],
    }),
    agentEditProject: builder.mutation<
      AgentEditResponse,
      {
        id: string;
        instruction: string;
        macroId?: AgentMacroId;
        currentTimeline: TimelineState;
      }
    >({
      query: ({ id, instruction, macroId, currentTimeline }) => ({
        url: `/projects/${id}/agent-edit`,
        method: 'POST',
        body: { instruction, ...(macroId ? { macroId } : {}), currentTimeline },
      }),
      transformResponse: (res: ApiSuccessResponse<AgentEditResponse>) =>
        unwrapApiResponse(res),
    }),
    startAutoPilot: builder.mutation<
      ProjectDTO,
      { id: string; body: StartAutoPilotInput }
    >({
      query: ({ id, body }) => ({
        url: `/projects/${id}/autopilot/start`,
        method: 'POST',
        body,
      }),
      transformResponse: (res: ApiSuccessResponse<ProjectDTO>) => unwrapApiResponse(res),
      invalidatesTags: (_res, _err, { id }) => ['ProjectList', { type: 'ProjectDetail', id }],
    }),
    pauseAutoPilot: builder.mutation<ProjectDTO, string>({
      query: (id) => ({
        url: `/projects/${id}/autopilot/pause`,
        method: 'POST',
      }),
      transformResponse: (res: ApiSuccessResponse<ProjectDTO>) => unwrapApiResponse(res),
      invalidatesTags: (_res, _err, id) => ['ProjectList', { type: 'ProjectDetail', id }],
    }),
    resumeAutoPilot: builder.mutation<ProjectDTO, string>({
      query: (id) => ({
        url: `/projects/${id}/autopilot/resume`,
        method: 'POST',
      }),
      transformResponse: (res: ApiSuccessResponse<ProjectDTO>) => unwrapApiResponse(res),
      invalidatesTags: (_res, _err, id) => ['ProjectList', { type: 'ProjectDetail', id }],
    }),
    generateProjectThumbnail: builder.mutation<
      JobDTO,
      { projectId: string; body?: GenerateThumbnailInput }
    >({
      query: ({ projectId, body = {} }) => ({
        url: `/projects/${projectId}/generate-thumbnail`,
        method: 'POST',
        body,
      }),
      transformResponse: (res: ApiSuccessResponse<JobDTO>) => unwrapApiResponse(res),
      invalidatesTags: (_res, _err, { projectId }) => [
        { type: 'ProjectDetail', id: projectId },
      ],
    }),
    copilotChatProject: builder.mutation<
      CopilotChatResponse,
      {
        id: string;
        message: string;
        history?: CopilotChatMessageInput[];
        generateImages?: boolean;
      }
    >({
      query: ({ id, message, history = [], generateImages = true }) => ({
        url: `/projects/${id}/copilot-chat`,
        method: 'POST',
        body: { message, history, generateImages },
      }),
      transformResponse: (res: ApiSuccessResponse<CopilotChatResponse>) =>
        unwrapApiResponse(res),
    }),
  }),
});

export const {
  useGetProjectsQuery,
  useGetProjectDetailQuery,
  useCreateProjectMutation,
  useUpdateProjectMutation,
  useDeleteProjectMutation,
  useDuplicateProjectMutation,
  useRenderProjectMutation,
  useAnalyzeProjectMutation,
  useGenerateProjectAudioMutation,
  useGenerateProjectVisualsMutation,
  useUpdateProjectAudioSettingsMutation,
  useSaveProjectTimelineMutation,
  useAgentEditProjectMutation,
  useCopilotChatProjectMutation,
  useStartAutoPilotMutation,
  usePauseAutoPilotMutation,
  useResumeAutoPilotMutation,
  useGenerateProjectThumbnailMutation,
} = projectsApi;
