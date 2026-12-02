import {
  BrandKitDTO,
  CharacterDTO,
  IngredientDTO,
  MediaAssetCategory,
  MediaAssetDTO,
} from '@studio/shared-types';
import fs from 'fs/promises';
import path from 'path';
import { Types } from 'mongoose';
import { getStorageService, resolveLocalFilePathFromUrl } from '../../config/storage';
import { BadRequestError, NotFoundError } from '../../shared/middleware/error-handler';
import { getVisualService } from '../pipeline/visual.service';
import { BrandKitModel, toBrandKitDTO } from './brandKit.model';
import { CharacterModel, toCharacterDTO } from './character.model';
import { IngredientModel, toIngredientDTO } from './ingredient.model';
import { MediaAssetModel, toMediaAssetDTO } from './mediaAsset.model';
import {
  CreateBrandKitBody,
  CreateCharacterBody,
  CreateIngredientBody,
  UpdateBrandKitBody,
  UpdateCharacterBody,
  UpdateIngredientBody,
  UpdateMediaAssetBody,
} from './vault.schema';

// ─── Characters ───────────────────────────────────────────────────────────────

function buildOwnedQuery(id: string, userId?: string): Record<string, unknown> {
  return userId
    ? { _id: new Types.ObjectId(id), userId: new Types.ObjectId(userId) }
    : { _id: new Types.ObjectId(id) };
}

export async function listCharacters(userId?: string): Promise<CharacterDTO[]> {
  const filter = userId ? { userId: new Types.ObjectId(userId) } : {};
  const docs = await CharacterModel.find(filter).sort({ createdAt: -1 });
  return docs.map(toCharacterDTO);
}

export async function createCharacter(
  input: CreateCharacterBody,
  userId?: string,
): Promise<CharacterDTO> {
  const doc = await CharacterModel.create({
    userId: userId ? new Types.ObjectId(userId) : null,
    name: input.name,
    role: input.role ?? null,
    visualDescription: input.visualDescription,
    defaultSeed:
      input.defaultSeed ?? Math.floor(Math.random() * 900_000_000) + 1000,
    previewImageUrl: null,
  });
  return toCharacterDTO(doc);
}

export async function updateCharacter(
  id: string,
  input: UpdateCharacterBody,
  userId?: string,
): Promise<CharacterDTO> {
  const updated = await CharacterModel.findOneAndUpdate(
    buildOwnedQuery(id, userId),
    { $set: input },
    { new: true, runValidators: true },
  );
  if (!updated) {
    throw new NotFoundError('Character', id);
  }
  return toCharacterDTO(updated);
}

export async function deleteCharacter(
  id: string,
  userId?: string,
): Promise<{ id: string }> {
  const deleted = await CharacterModel.findOneAndDelete(buildOwnedQuery(id, userId));
  if (!deleted) {
    throw new NotFoundError('Character', id);
  }
  return { id };
}

export async function generateCharacterPreview(
  id: string,
  userId?: string,
): Promise<CharacterDTO> {
  const doc = await CharacterModel.findOne(buildOwnedQuery(id, userId));
  if (!doc) {
    throw new NotFoundError('Character', id);
  }

  const portraitPrompt = `${doc.visualDescription}, centered character portrait headshot, clean lighting, crisp detail`;
  const result = await getVisualService().generateSceneImage({
    prompt: portraitPrompt,
    aspectRatio: '9:16',
    seed: doc.defaultSeed,
  });

  const ext = result.mimeType.includes('png') ? 'png' : 'jpg';
  const storageKey = `vault/characters/${id}_${Date.now()}.${ext}`;
  const previewImageUrl = await getStorageService().saveFile(result.buffer, storageKey);

  doc.previewImageUrl = previewImageUrl;
  await doc.save();

  return toCharacterDTO(doc);
}

// ─── Brand Kits ───────────────────────────────────────────────────────────────

export async function listBrandKits(userId?: string): Promise<BrandKitDTO[]> {
  const filter = userId ? { userId: new Types.ObjectId(userId) } : {};
  const docs = await BrandKitModel.find(filter).sort({ createdAt: -1 });
  return docs.map(toBrandKitDTO);
}

export async function createBrandKit(
  input: CreateBrandKitBody,
  userId?: string,
): Promise<BrandKitDTO> {
  const doc = await BrandKitModel.create({
    userId: userId ? new Types.ObjectId(userId) : null,
    name: input.name,
    logoUrl: null,
    logoPosition: input.logoPosition ?? 'top-right',
    logoOpacity: input.logoOpacity ?? 0.75,
    defaultStylePreset: input.defaultStylePreset ?? 'dark_documentary',
    defaultVoiceId: input.defaultVoiceId ?? 'hi-IN-MadhurNeural',
    captionTheme: {
      fontFamily:
        input.captionTheme?.fontFamily ??
        '"Noto Sans", "Noto Sans Devanagari", "Plus Jakarta Sans", Arial, sans-serif',
      primaryColor: input.captionTheme?.primaryColor ?? '#FFFFFF',
      highlightColor: input.captionTheme?.highlightColor ?? '#FACC15',
      strokeColor: input.captionTheme?.strokeColor ?? '#000000',
    },
  });
  return toBrandKitDTO(doc);
}

export async function updateBrandKit(
  id: string,
  input: UpdateBrandKitBody,
  userId?: string,
): Promise<BrandKitDTO> {
  const doc = await BrandKitModel.findOne(buildOwnedQuery(id, userId));
  if (!doc) {
    throw new NotFoundError('BrandKit', id);
  }

  if (input.name !== undefined) doc.name = input.name;
  if (input.logoPosition !== undefined) doc.logoPosition = input.logoPosition;
  if (input.logoOpacity !== undefined) doc.logoOpacity = input.logoOpacity;
  if (input.defaultStylePreset !== undefined) {
    doc.defaultStylePreset = input.defaultStylePreset;
  }
  if (input.defaultVoiceId !== undefined) doc.defaultVoiceId = input.defaultVoiceId;
  if (input.captionTheme) {
    doc.captionTheme = {
      fontFamily: input.captionTheme.fontFamily ?? doc.captionTheme.fontFamily,
      primaryColor: input.captionTheme.primaryColor ?? doc.captionTheme.primaryColor,
      highlightColor: input.captionTheme.highlightColor ?? doc.captionTheme.highlightColor,
      strokeColor: input.captionTheme.strokeColor ?? doc.captionTheme.strokeColor,
    };
  }

  await doc.save();
  return toBrandKitDTO(doc);
}

export async function deleteBrandKit(
  id: string,
  userId?: string,
): Promise<{ id: string }> {
  const deleted = await BrandKitModel.findOneAndDelete(buildOwnedQuery(id, userId));
  if (!deleted) {
    throw new NotFoundError('BrandKit', id);
  }
  return { id };
}

export async function uploadBrandKitLogo(
  id: string,
  file: Express.Multer.File | undefined,
  userId?: string,
): Promise<BrandKitDTO> {
  if (!file) {
    throw new BadRequestError('No logo file uploaded');
  }
  if (file.mimetype !== 'image/png' && file.mimetype !== 'image/webp') {
    throw new BadRequestError('Logo must be a PNG or WebP image');
  }

  const doc = await BrandKitModel.findOne(buildOwnedQuery(id, userId));
  if (!doc) {
    throw new NotFoundError('BrandKit', id);
  }

  const ext = file.mimetype === 'image/webp' ? 'webp' : 'png';
  const storageKey = `vault/brand-kits/${id}_logo_${Date.now()}.${ext}`;
  const logoUrl = await getStorageService().saveFile(file.buffer, storageKey);

  doc.logoUrl = logoUrl;
  await doc.save();

  return toBrandKitDTO(doc);
}

// ─── Ingredients ──────────────────────────────────────────────────────────────

export async function listIngredients(userId?: string): Promise<IngredientDTO[]> {
  const filter = userId ? { userId: new Types.ObjectId(userId) } : {};
  const docs = await IngredientModel.find(filter).sort({ createdAt: -1 });
  return docs.map(toIngredientDTO);
}

export async function createIngredient(
  input: CreateIngredientBody,
  file?: Express.Multer.File,
  userId?: string,
): Promise<IngredientDTO> {
  let imageUrl = input.imageUrl?.trim() || '';

  if (file) {
    const ext =
      file.mimetype === 'image/png'
        ? 'png'
        : file.mimetype === 'image/webp'
          ? 'webp'
          : 'jpg';
    const key = `vault/ingredients/ing_${Date.now()}_${Math.random().toString(36).slice(2, 6)}.${ext}`;
    imageUrl = await getStorageService().saveFile(file.buffer, key);
  }

  if (!imageUrl) {
    throw new BadRequestError('Provide an image file or imageUrl for the ingredient');
  }

  const doc = await IngredientModel.create({
    userId: userId ? new Types.ObjectId(userId) : null,
    name: input.name,
    category: input.category ?? 'prop',
    imageUrl,
    promptNotes: input.promptNotes ?? null,
  });

  return toIngredientDTO(doc);
}

export async function updateIngredient(
  id: string,
  input: UpdateIngredientBody,
  userId?: string,
): Promise<IngredientDTO> {
  const updated = await IngredientModel.findOneAndUpdate(
    buildOwnedQuery(id, userId),
    { $set: input },
    { new: true, runValidators: true },
  );
  if (!updated) {
    throw new NotFoundError('Ingredient', id);
  }
  return toIngredientDTO(updated);
}

export async function deleteIngredient(
  id: string,
  userId?: string,
): Promise<{ id: string }> {
  const deleted = await IngredientModel.findOneAndDelete(buildOwnedQuery(id, userId));
  if (!deleted) {
    throw new NotFoundError('Ingredient', id);
  }
  return { id };
}

// ─── Local Media Assets Library ───────────────────────────────────────────────

function detectMediaAssetType(file: Express.Multer.File): {
  category: MediaAssetCategory;
  ext: string;
} {
  const extLower = path.extname(file.originalname || '').toLowerCase();
  const mime = (file.mimetype || '').toLowerCase();

  if (mime.startsWith('video/') || extLower === '.mp4' || extLower === '.webm') {
    return {
      category: 'video',
      ext: extLower === '.webm' || mime.includes('webm') ? 'webm' : 'mp4',
    };
  }
  if (
    mime.startsWith('audio/') ||
    extLower === '.mp3' ||
    extLower === '.wav' ||
    extLower === '.m4a' ||
    extLower === '.ogg'
  ) {
    const audioExt =
      extLower === '.wav' || mime.includes('wav')
        ? 'wav'
        : extLower === '.m4a' || mime.includes('mp4')
          ? 'm4a'
          : extLower === '.ogg' || mime.includes('ogg')
            ? 'ogg'
            : 'mp3';
    return { category: 'audio', ext: audioExt };
  }

  const imageExt =
    extLower === '.png' || mime.includes('png')
      ? 'png'
      : extLower === '.webp' || mime.includes('webp')
        ? 'webp'
        : 'jpg';
  return { category: 'image', ext: imageExt };
}

export async function listMediaAssets(
  userId?: string,
  category?: MediaAssetCategory,
): Promise<MediaAssetDTO[]> {
  const filter: Record<string, unknown> = userId
    ? { userId: new Types.ObjectId(userId) }
    : {};
  if (category) {
    filter.category = category;
  }
  const docs = await MediaAssetModel.find(filter).sort({ createdAt: -1 }).limit(200);
  return docs.map(toMediaAssetDTO);
}

export async function uploadMediaAssets(
  files: Express.Multer.File[],
  userId?: string,
  customName?: string,
  tags: string[] = [],
): Promise<MediaAssetDTO[]> {
  if (!files || files.length === 0) {
    throw new BadRequestError('Select at least one image, video, or audio file to upload');
  }

  const storage = getStorageService();
  const created: MediaAssetDTO[] = [];

  for (const file of files) {
    const { category, ext } = detectMediaAssetType(file);
    const baseName =
      customName && files.length === 1
        ? customName.trim()
        : (file.originalname || `asset.${ext}`).replace(/\.[^/.]+$/, '').slice(0, 120);
    const key = `vault/assets/${category}_${Date.now()}_${Math.random().toString(36).slice(2, 6)}.${ext}`;
    const mediaUrl = await storage.saveFile(file.buffer, key);

    const doc = await MediaAssetModel.create({
      userId: userId ? new Types.ObjectId(userId) : null,
      name: baseName || `Uploaded ${category}`,
      category,
      mediaUrl,
      mimeType: file.mimetype || `${category}/${ext}`,
      fileSizeBytes: file.size || file.buffer.length,
      tags,
    });

    created.push(toMediaAssetDTO(doc));
  }

  return created;
}

export async function updateMediaAsset(
  id: string,
  input: UpdateMediaAssetBody,
  userId?: string,
): Promise<MediaAssetDTO> {
  const updated = await MediaAssetModel.findOneAndUpdate(
    buildOwnedQuery(id, userId),
    { $set: input },
    { new: true, runValidators: true },
  );
  if (!updated) {
    throw new NotFoundError('MediaAsset', id);
  }
  return toMediaAssetDTO(updated);
}

export async function deleteMediaAsset(
  id: string,
  userId?: string,
): Promise<{ id: string }> {
  const deleted = await MediaAssetModel.findOneAndDelete(buildOwnedQuery(id, userId));
  if (!deleted) {
    throw new NotFoundError('MediaAsset', id);
  }

  try {
    if (deleted.mediaUrl.includes('/storage/vault/assets/')) {
      const localPath = resolveLocalFilePathFromUrl(deleted.mediaUrl);
      await fs.rm(localPath, { force: true });
    }
  } catch {
    // Non-fatal cleanup
  }

  return { id };
}
