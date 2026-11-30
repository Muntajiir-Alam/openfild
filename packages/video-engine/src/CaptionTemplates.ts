import { CaptionTemplateId } from '@studio/shared-types';

export interface CaptionTemplateDefinition {
  id: CaptionTemplateId;
  label: string;
  description: string;
  uppercase: boolean;
  fontWeight: number;
  defaultHighlightColor: string;
  restingColor: string;
  strokeWidth: number;
  strokeColor: string;
  activeScale: number;
  textShadow: string;
  containerBg?: string;
  containerPadding?: string;
  containerRadius?: number;
  activeWordBg?: string;
  activeWordTextColor?: string;
  previewBg: string;
  previewAccent: string;
}

export const CAPTION_TEMPLATES: Record<CaptionTemplateId, CaptionTemplateDefinition> = {
  HORMOZI: {
    id: 'HORMOZI',
    label: 'Hormozi Pop',
    description: 'Heavy uppercase pop, thick stroke & bold active word',
    uppercase: true,
    fontWeight: 900,
    defaultHighlightColor: '#FACC15',
    restingColor: '#FFFFFF',
    strokeWidth: 4,
    strokeColor: '#000000',
    activeScale: 1.16,
    textShadow: '0 6px 0 #000000, 0 12px 24px rgba(0, 0, 0, 0.92)',
    previewBg: '#0C140F',
    previewAccent: '#FACC15',
  },
  MINIMAL_CLEAN: {
    id: 'MINIMAL_CLEAN',
    label: 'Minimal Clean',
    description: 'Crisp editorial sans, soft shadow & subtle active lift',
    uppercase: false,
    fontWeight: 700,
    defaultHighlightColor: '#FFFFFF',
    restingColor: '#D1D5DB',
    strokeWidth: 0,
    strokeColor: 'transparent',
    activeScale: 1.06,
    textShadow: '0 3px 14px rgba(0, 0, 0, 0.72)',
    previewBg: '#18221D',
    previewAccent: '#FFFFFF',
  },
  NEON_GLOW: {
    id: 'NEON_GLOW',
    label: 'Neon Glow',
    description: 'High-contrast emerald glow & luminous active word',
    uppercase: true,
    fontWeight: 900,
    defaultHighlightColor: '#22C55E',
    restingColor: '#F9FAFB',
    strokeWidth: 2,
    strokeColor: '#05140B',
    activeScale: 1.13,
    textShadow:
      '0 0 14px rgba(34, 197, 94, 0.9), 0 0 30px rgba(34, 197, 94, 0.6), 0 4px 10px rgba(0, 0, 0, 0.95)',
    previewBg: '#09120D',
    previewAccent: '#22C55E',
  },
  KARAOKE_BAR: {
    id: 'KARAOKE_BAR',
    label: 'Karaoke Bar',
    description: 'Dark translucent bar with highlighted active word pill',
    uppercase: false,
    fontWeight: 800,
    defaultHighlightColor: '#22C55E',
    restingColor: '#FFFFFF',
    strokeWidth: 0,
    strokeColor: 'transparent',
    activeScale: 1.05,
    textShadow: '0 2px 6px rgba(0, 0, 0, 0.45)',
    containerBg: 'rgba(12, 20, 15, 0.84)',
    containerPadding: '12px 22px',
    containerRadius: 20,
    activeWordBg: '#22C55E',
    activeWordTextColor: '#0C140F',
    previewBg: '#121C16',
    previewAccent: '#22C55E',
  },
};

export function getCaptionTemplatePreset(
  templateId?: CaptionTemplateId | null,
): CaptionTemplateDefinition {
  if (!templateId) return CAPTION_TEMPLATES.HORMOZI;
  return CAPTION_TEMPLATES[templateId] ?? CAPTION_TEMPLATES.HORMOZI;
}
