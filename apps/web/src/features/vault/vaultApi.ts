import {
  ApiSuccessResponse,
  BrandKitDTO,
  CharacterDTO,
  CreateBrandKitInput,
  CreateCharacterInput,
  IngredientCategory,
  IngredientDTO,
  MediaAssetCategory,
  MediaAssetDTO,
  UpdateBrandKitInput,
  UpdateCharacterInput,
  UpdateIngredientInput,
  UpdateMediaAssetInput,
} from '@studio/shared-types';
import { studioApi, unwrapApiResponse } from '@/shared/api/studioApi';

export const vaultApi = studioApi.injectEndpoints({
  endpoints: (builder) => ({
    getCharacters: builder.query<CharacterDTO[], void>({
      query: () => '/vault/characters',
      transformResponse: (res: ApiSuccessResponse<CharacterDTO[]>) =>
        unwrapApiResponse(res),
      providesTags: ['VaultCharacter'],
    }),
    createCharacter: builder.mutation<CharacterDTO, CreateCharacterInput>({
      query: (body) => ({
        url: '/vault/characters',
        method: 'POST',
        body,
      }),
      transformResponse: (res: ApiSuccessResponse<CharacterDTO>) =>
        unwrapApiResponse(res),
      invalidatesTags: ['VaultCharacter'],
    }),
    updateCharacter: builder.mutation<
      CharacterDTO,
      { id: string; body: UpdateCharacterInput }
    >({
      query: ({ id, body }) => ({
        url: `/vault/characters/${id}`,
        method: 'PATCH',
        body,
      }),
      transformResponse: (res: ApiSuccessResponse<CharacterDTO>) =>
        unwrapApiResponse(res),
      invalidatesTags: ['VaultCharacter'],
    }),
    deleteCharacter: builder.mutation<{ id: string }, string>({
      query: (id) => ({
        url: `/vault/characters/${id}`,
        method: 'DELETE',
      }),
      transformResponse: (res: ApiSuccessResponse<{ id: string }>) =>
        unwrapApiResponse(res),
      invalidatesTags: ['VaultCharacter'],
    }),
    generateCharacterPreview: builder.mutation<CharacterDTO, string>({
      query: (id) => ({
        url: `/vault/characters/${id}/generate-preview`,
        method: 'POST',
      }),
      transformResponse: (res: ApiSuccessResponse<CharacterDTO>) =>
        unwrapApiResponse(res),
      invalidatesTags: ['VaultCharacter'],
    }),

    getBrandKits: builder.query<BrandKitDTO[], void>({
      query: () => '/vault/brand-kits',
      transformResponse: (res: ApiSuccessResponse<BrandKitDTO[]>) =>
        unwrapApiResponse(res),
      providesTags: ['VaultBrandKit'],
    }),
    createBrandKit: builder.mutation<BrandKitDTO, CreateBrandKitInput>({
      query: (body) => ({
        url: '/vault/brand-kits',
        method: 'POST',
        body,
      }),
      transformResponse: (res: ApiSuccessResponse<BrandKitDTO>) =>
        unwrapApiResponse(res),
      invalidatesTags: ['VaultBrandKit'],
    }),
    updateBrandKit: builder.mutation<
      BrandKitDTO,
      { id: string; body: UpdateBrandKitInput }
    >({
      query: ({ id, body }) => ({
        url: `/vault/brand-kits/${id}`,
        method: 'PATCH',
        body,
      }),
      transformResponse: (res: ApiSuccessResponse<BrandKitDTO>) =>
        unwrapApiResponse(res),
      invalidatesTags: ['VaultBrandKit'],
    }),
    deleteBrandKit: builder.mutation<{ id: string }, string>({
      query: (id) => ({
        url: `/vault/brand-kits/${id}`,
        method: 'DELETE',
      }),
      transformResponse: (res: ApiSuccessResponse<{ id: string }>) =>
        unwrapApiResponse(res),
      invalidatesTags: ['VaultBrandKit'],
    }),
    uploadBrandKitLogo: builder.mutation<
      BrandKitDTO,
      { id: string; file: File }
    >({
      query: ({ id, file }) => {
        const formData = new FormData();
        formData.append('logo', file);
        return {
          url: `/vault/brand-kits/${id}/logo`,
          method: 'POST',
          body: formData,
        };
      },
      transformResponse: (res: ApiSuccessResponse<BrandKitDTO>) =>
        unwrapApiResponse(res),
      invalidatesTags: ['VaultBrandKit'],
    }),

    getIngredients: builder.query<IngredientDTO[], void>({
      query: () => '/vault/ingredients',
      transformResponse: (res: ApiSuccessResponse<IngredientDTO[]>) =>
        unwrapApiResponse(res),
      providesTags: ['VaultIngredient'],
    }),
    createIngredient: builder.mutation<
      IngredientDTO,
      {
        name: string;
        category: IngredientCategory;
        promptNotes?: string;
        imageUrl?: string;
        file?: File;
      }
    >({
      query: ({ name, category, promptNotes, imageUrl, file }) => {
        if (file) {
          const formData = new FormData();
          formData.append('name', name);
          formData.append('category', category);
          if (promptNotes) formData.append('promptNotes', promptNotes);
          formData.append('file', file);
          return {
            url: '/vault/ingredients',
            method: 'POST',
            body: formData,
          };
        }
        return {
          url: '/vault/ingredients',
          method: 'POST',
          body: { name, category, promptNotes, imageUrl },
        };
      },
      transformResponse: (res: ApiSuccessResponse<IngredientDTO>) =>
        unwrapApiResponse(res),
      invalidatesTags: ['VaultIngredient'],
    }),
    updateIngredient: builder.mutation<
      IngredientDTO,
      { id: string; body: UpdateIngredientInput }
    >({
      query: ({ id, body }) => ({
        url: `/vault/ingredients/${id}`,
        method: 'PATCH',
        body,
      }),
      transformResponse: (res: ApiSuccessResponse<IngredientDTO>) =>
        unwrapApiResponse(res),
      invalidatesTags: ['VaultIngredient'],
    }),
    deleteIngredient: builder.mutation<{ id: string }, string>({
      query: (id) => ({
        url: `/vault/ingredients/${id}`,
        method: 'DELETE',
      }),
      transformResponse: (res: ApiSuccessResponse<{ id: string }>) =>
        unwrapApiResponse(res),
      invalidatesTags: ['VaultIngredient'],
    }),

    getMediaAssets: builder.query<MediaAssetDTO[], MediaAssetCategory | void>({
      query: (category) =>
        category ? `/vault/assets?category=${encodeURIComponent(category)}` : '/vault/assets',
      transformResponse: (res: ApiSuccessResponse<MediaAssetDTO[]>) =>
        unwrapApiResponse(res),
      providesTags: ['VaultMediaAsset'],
    }),
    uploadMediaAssets: builder.mutation<
      MediaAssetDTO[],
      { files: File[]; name?: string; tags?: string[] }
    >({
      query: ({ files, name, tags }) => {
        const formData = new FormData();
        files.forEach((f) => formData.append('files', f));
        if (name) formData.append('name', name);
        if (tags && tags.length > 0) formData.append('tags', tags.join(','));
        return {
          url: '/vault/assets',
          method: 'POST',
          body: formData,
        };
      },
      transformResponse: (res: ApiSuccessResponse<MediaAssetDTO[]>) =>
        unwrapApiResponse(res),
      invalidatesTags: ['VaultMediaAsset'],
    }),
    updateMediaAsset: builder.mutation<
      MediaAssetDTO,
      { id: string; body: UpdateMediaAssetInput }
    >({
      query: ({ id, body }) => ({
        url: `/vault/assets/${id}`,
        method: 'PATCH',
        body,
      }),
      transformResponse: (res: ApiSuccessResponse<MediaAssetDTO>) =>
        unwrapApiResponse(res),
      invalidatesTags: ['VaultMediaAsset'],
    }),
    deleteMediaAsset: builder.mutation<{ id: string }, string>({
      query: (id) => ({
        url: `/vault/assets/${id}`,
        method: 'DELETE',
      }),
      transformResponse: (res: ApiSuccessResponse<{ id: string }>) =>
        unwrapApiResponse(res),
      invalidatesTags: ['VaultMediaAsset'],
    }),
  }),
});

export const {
  useGetCharactersQuery,
  useCreateCharacterMutation,
  useUpdateCharacterMutation,
  useDeleteCharacterMutation,
  useGenerateCharacterPreviewMutation,
  useGetBrandKitsQuery,
  useCreateBrandKitMutation,
  useUpdateBrandKitMutation,
  useDeleteBrandKitMutation,
  useUploadBrandKitLogoMutation,
  useGetIngredientsQuery,
  useCreateIngredientMutation,
  useUpdateIngredientMutation,
  useDeleteIngredientMutation,
  useGetMediaAssetsQuery,
  useUploadMediaAssetsMutation,
  useUpdateMediaAssetMutation,
  useDeleteMediaAssetMutation,
} = vaultApi;
