import { createApi, fetchBaseQuery } from '@reduxjs/toolkit/query/react';
import { ApiSuccessResponse } from '@studio/shared-types';

const API_BASE_URL = (import.meta.env.VITE_API_URL as string | undefined) || '';

export const studioApi = createApi({
  reducerPath: 'studioApi',
  baseQuery: fetchBaseQuery({
    baseUrl: `${API_BASE_URL}/api`,
    credentials: 'include',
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
    'VaultMediaAsset',
    'Template',
    'BatchList',
    'BatchDetail',
    'Analytics',
  ],
  endpoints: () => ({}),
});

export function unwrapApiResponse<T>(response: ApiSuccessResponse<T>): T {
  return response.data;
}
