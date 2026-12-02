import {
  OPUSCAR_STYLES,
  OpuscarCategory,
  OpuscarStyleDefinition,
  getOpuscarStyle,
} from '@studio/shared-types';

export interface StylePresetConfig {
  id: string;
  label: string;
  category: OpuscarCategory;
  description: string;
  styleKeywords: string;
  lighting: string;
  colorPalette: string;
  pacingRule: string;
  proceduralTheme: OpuscarStyleDefinition['proceduralTheme'];
}

export const STYLE_PRESETS: Record<string, StylePresetConfig> = Object.fromEntries(
  OPUSCAR_STYLES.map((style) => [
    style.id,
    {
      id: style.id,
      label: style.label,
      category: style.category,
      description: style.description,
      styleKeywords: style.styleKeywords,
      lighting: style.lighting,
      colorPalette: style.colorPalette,
      pacingRule: style.pacingRule,
      proceduralTheme: style.proceduralTheme,
    },
  ]),
);

export function getStylePreset(presetKey: string): StylePresetConfig {
  const matched = getOpuscarStyle(presetKey);
  return STYLE_PRESETS[matched.id] ?? matched;
}
