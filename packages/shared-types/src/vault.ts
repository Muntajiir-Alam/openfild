export const LOGO_POSITIONS = [
  'top-left',
  'top-right',
  'bottom-left',
  'bottom-right',
] as const;
export type LogoPosition = (typeof LOGO_POSITIONS)[number];

export interface BrandKitCaptionTheme {
  fontFamily: string;
  primaryColor: string;
  highlightColor: string;
  strokeColor: string;
}

export interface CharacterDTO {
  id: string;
  name: string;
  role: string | null;
  visualDescription: string;
  defaultSeed: number;
  previewImageUrl: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface CreateCharacterInput {
  name: string;
  role?: string | null;
  visualDescription: string;
  defaultSeed?: number;
}

export interface UpdateCharacterInput {
  name?: string;
  role?: string | null;
  visualDescription?: string;
  defaultSeed?: number;
}

export interface BrandKitDTO {
  id: string;
  name: string;
  logoUrl: string | null;
  logoPosition: LogoPosition;
  logoOpacity: number;
  defaultStylePreset: string;
  defaultVoiceId: string;
  captionTheme: BrandKitCaptionTheme;
  createdAt: string;
  updatedAt: string;
}

export interface CreateBrandKitInput {
  name: string;
  logoPosition?: LogoPosition;
  logoOpacity?: number;
  defaultStylePreset?: string;
  defaultVoiceId?: string;
  captionTheme?: Partial<BrandKitCaptionTheme>;
}

export interface UpdateBrandKitInput {
  name?: string;
  logoPosition?: LogoPosition;
  logoOpacity?: number;
  defaultStylePreset?: string;
  defaultVoiceId?: string;
  captionTheme?: Partial<BrandKitCaptionTheme>;
}

export interface VideoBrandKitInput {
  logoUrl?: string | null;
  logoPosition: LogoPosition;
  logoOpacity: number;
  captionTheme?: BrandKitCaptionTheme;
}

export const INGREDIENT_CATEGORIES = [
  'character',
  'prop',
  'background',
  'style',
] as const;
export type IngredientCategory = (typeof INGREDIENT_CATEGORIES)[number];

export interface IngredientDTO {
  id: string;
  name: string;
  category: IngredientCategory;
  imageUrl: string;
  promptNotes: string | null;
  createdAt: string;
  updatedAt: string;
}

export const INGREDIENT_REF_TYPES = ['CHARACTER', 'STYLE', 'CUSTOM'] as const;
export type IngredientRefType = (typeof INGREDIENT_REF_TYPES)[number];

export interface AttachedIngredient {
  refType: IngredientRefType;
  assetId?: string;
  imageUrl: string;
  label: string;
}
