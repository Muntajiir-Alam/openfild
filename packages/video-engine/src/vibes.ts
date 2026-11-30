import {
  CameraMotion,
  CaptionTemplateId,
  ClipTransition,
  ProjectVibeConfig,
  SfxType,
  VibeId,
  VibeOverlayType,
} from '@studio/shared-types';

export interface VibePresetDefinition {
  id: VibeId;
  label: string;
  tagline: string;
  swatchColors: [string, string, string];
  cssFilter: string;
  vignetteIntensity: number;
  vignetteColor: string;
  overlay: VibeOverlayType;
  captionTemplate: CaptionTemplateId;
  captionFont: string;
  highlightColor: string;
  primaryTextColor: string;
  cameraMotion: CameraMotion;
  transition: ClipTransition;
  bgmUrl: string;
  bgmVolume: number;
  sfxPattern?: SfxType[];
}

export const VIBE_PRESETS: Record<VibeId, VibePresetDefinition> = {
  DARK_MYSTERY: {
    id: 'DARK_MYSTERY',
    label: 'Dark Mystery',
    tagline: 'Deep teal shadows, 35mm grain & suspense pacing',
    swatchColors: ['#061A1E', '#134E4A', '#22C55E'],
    cssFilter: 'contrast(1.18) saturate(0.75) brightness(0.92)',
    vignetteIntensity: 0.72,
    vignetteColor: '#031317',
    overlay: 'film_grain',
    captionTemplate: 'NEON_GLOW',
    captionFont: '"Plus Jakarta Sans", "Inter", sans-serif',
    highlightColor: '#22C55E',
    primaryTextColor: '#E2E8F0',
    cameraMotion: 'zoom_in',
    transition: 'crossfade',
    bgmUrl: '/api/audio/bgm/cinematic_tension.wav',
    bgmVolume: 0.18,
  },
  VINTAGE_DOC: {
    id: 'VINTAGE_DOC',
    label: 'Vintage Doc',
    tagline: 'Warm sepia film stock, dust specks & editorial serif',
    swatchColors: ['#2C2117', '#A16207', '#FACC15'],
    cssFilter: 'sepia(0.28) contrast(1.08) saturate(0.88)',
    vignetteIntensity: 0.45,
    vignetteColor: '#1C140C',
    overlay: 'dust',
    captionTemplate: 'MINIMAL_CLEAN',
    captionFont: '"Georgia", "Times New Roman", serif',
    highlightColor: '#FACC15',
    primaryTextColor: '#FAF5E8',
    cameraMotion: 'pan_right',
    transition: 'crossfade',
    bgmUrl: '/api/audio/bgm/lofi_ambient.wav',
    bgmVolume: 0.16,
  },
  VIRAL_EXPLAINER: {
    id: 'VIRAL_EXPLAINER',
    label: 'Viral Explainer',
    tagline: 'Punchy saturation, Hormozi captions & dynamic SFX cuts',
    swatchColors: ['#0C140F', '#22C55E', '#FACC15'],
    cssFilter: 'contrast(1.12) saturate(1.22)',
    vignetteIntensity: 0.12,
    vignetteColor: '#000000',
    overlay: 'none',
    captionTemplate: 'HORMOZI',
    captionFont: '"Plus Jakarta Sans", "Inter", sans-serif',
    highlightColor: '#22C55E',
    primaryTextColor: '#FFFFFF',
    cameraMotion: 'dynamic_action',
    transition: 'slide',
    bgmUrl: '/api/audio/bgm/upbeat_pulse.wav',
    bgmVolume: 0.17,
    sfxPattern: ['whoosh', 'pop'],
  },
  CYBERPUNK_TECH: {
    id: 'CYBERPUNK_TECH',
    label: 'Cyberpunk Tech',
    tagline: 'Cool neon grade, glitch cuts & electric cyan glow',
    swatchColors: ['#071821', '#06B6D4', '#22C55E'],
    cssFilter: 'contrast(1.2) saturate(1.35) hue-rotate(-10deg)',
    vignetteIntensity: 0.5,
    vignetteColor: '#04141D',
    overlay: 'glitch',
    captionTemplate: 'NEON_GLOW',
    captionFont: '"Plus Jakarta Sans", "Inter", sans-serif',
    highlightColor: '#22C55E',
    primaryTextColor: '#ECFEFF',
    cameraMotion: 'zoom_in',
    transition: 'glitch',
    bgmUrl: '/api/audio/bgm/upbeat_pulse.wav',
    bgmVolume: 0.19,
  },
  CLEAN_CINEMATIC: {
    id: 'CLEAN_CINEMATIC',
    label: 'Clean Cinematic',
    tagline: 'Balanced filmic curve, warm light leak & karaoke bar',
    swatchColors: ['#111827', '#D97706', '#FACC15'],
    cssFilter: 'contrast(1.06) saturate(1.08)',
    vignetteIntensity: 0.28,
    vignetteColor: '#0B120D',
    overlay: 'light_leak',
    captionTemplate: 'KARAOKE_BAR',
    captionFont: '"Plus Jakarta Sans", "Inter", sans-serif',
    highlightColor: '#FACC15',
    primaryTextColor: '#FFFFFF',
    cameraMotion: 'zoom_in',
    transition: 'crossfade',
    bgmUrl: '/api/audio/bgm/lofi_ambient.wav',
    bgmVolume: 0.14,
  },
};

export const VIBE_PRESET_LIST: VibePresetDefinition[] = Object.values(VIBE_PRESETS);

export function getVibePreset(vibeId: VibeId): VibePresetDefinition {
  return VIBE_PRESETS[vibeId];
}

export function resolveProjectVibeConfig(vibeId: VibeId): ProjectVibeConfig {
  const preset = VIBE_PRESETS[vibeId];
  return {
    vibeId: preset.id,
    cssFilter: preset.cssFilter,
    vignetteIntensity: preset.vignetteIntensity,
    vignetteColor: preset.vignetteColor,
    overlay: preset.overlay,
    accentColor: preset.highlightColor,
    primaryTextColor: preset.primaryTextColor,
  };
}
