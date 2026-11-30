import { createApi, fetchBaseQuery } from '@reduxjs/toolkit/query/react';
import { ApiSuccessResponse } from '@studio/shared-types';
import { readStoredAuthToken } from '@/features/auth/authStorage';

const API_BASE_URL = (import.meta.env.VITE_API_URL as string | undefined) || '';

export const studioApi = createApi({
  reducerPath: 'studioApi',
  baseQuery: fetchBaseQuery({
    baseUrl: `${API_BASE_URL}/api`,
    prepareHeaders: (headers) => {
      const token = readStoredAuthToken();
      if (token) {
        headers.set('authorization', `Bearer ${token}`);
      }
      return headers;
    },
  }),
  tagTypes: [
    'AuthUser',
    'ProjectList',
    'ProjectDetail',
    'Scene',
    'Job',
    'PublishLog',
    'SocialAccount',
    'VaultCharacter',
    'VaultBrandKit',
    'VaultIngredient',
    'BatchList',
    'BatchDetail',
    'Analytics',
  ],
  endpoints: () => ({}),
});

export function unwrapApiResponse<T>(response: ApiSuccessResponse<T>): T {
  return response.data;
}
