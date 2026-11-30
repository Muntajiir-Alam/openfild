import { BrandKitDTO, CharacterDTO, IngredientDTO } from '@studio/shared-types';
import { Types } from 'mongoose';
import { getStorageService } from '../../config/storage';
import { BadRequestError, NotFoundError } from '../../shared/middleware/error-handler';
import { getVisualService } from '../pipeline/visual.service';
import { BrandKitModel, toBrandKitDTO } from './brandKit.model';
import { CharacterModel, toCharacterDTO } from './character.model';
import { IngredientModel, toIngredientDTO } from './ingredient.model';
import {
  CreateBrandKitBody,
  CreateCharacterBody,
  CreateIngredientBody,
  UpdateBrandKitBody,
  UpdateCharacterBody,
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
