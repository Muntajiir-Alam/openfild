import {
  ApiSuccessResponse,
  AuthResponseDTO,
  AuthUserDTO,
  LoginInput,
  RegisterInput,
} from '@studio/shared-types';
import { studioApi, unwrapApiResponse } from '@/shared/api/studioApi';

export const authApi = studioApi.injectEndpoints({
  endpoints: (builder) => ({
    login: builder.mutation<AuthResponseDTO, LoginInput>({
      query: (body) => ({
        url: '/auth/login',
        method: 'POST',
        body,
      }),
      transformResponse: (res: ApiSuccessResponse<AuthResponseDTO>) => unwrapApiResponse(res),
      invalidatesTags: ['AuthUser'],
    }),
    register: builder.mutation<AuthResponseDTO, RegisterInput>({
      query: (body) => ({
        url: '/auth/register',
        method: 'POST',
        body,
      }),
      transformResponse: (res: ApiSuccessResponse<AuthResponseDTO>) => unwrapApiResponse(res),
      invalidatesTags: ['AuthUser'],
    }),
    getMe: builder.query<AuthUserDTO, void>({
      query: () => '/auth/me',
      transformResponse: (res: ApiSuccessResponse<AuthUserDTO>) => unwrapApiResponse(res),
      providesTags: ['AuthUser'],
    }),
    logout: builder.mutation<{ loggedOut: boolean }, void>({
      query: () => ({
        url: '/auth/logout',
        method: 'POST',
      }),
      transformResponse: (res: ApiSuccessResponse<{ loggedOut: boolean }>) =>
        unwrapApiResponse(res),
    }),
  }),
});

export const {
  useLoginMutation,
  useRegisterMutation,
  useGetMeQuery,
  useLogoutMutation,
} = authApi;
