export interface StylePresetConfig {
  id: string;
  label: string;
  styleKeywords: string;
  lighting: string;
  colorPalette: string;
  pacingRule: string;
}

export const STYLE_PRESETS: Record<string, StylePresetConfig> = {
  '2d_anime': {
    id: '2d_anime',
    label: '2D Anime',
    styleKeywords:
      'high-budget 2D Japanese anime illustration, clean crisp line art, expressive cel shading, Makoto Shinkai and ufotable aesthetic, cinematic background detail',
    lighting:
      'dramatic rim lighting, glowing atmospheric bloom, crisp highlights and deep stylized shadows',
    colorPalette:
      'vibrant saturated jewel tones, deep indigo shadows, neon accents, rich twilight skies',
    pacingRule:
      'Snappy visual cuts every 3-5 seconds with dynamic action angles and expressive close-ups on emotional beats',
  },
  cinematic_history: {
    id: 'cinematic_history',
    label: 'Cinematic History',
    styleKeywords:
      'epic historical film still, photorealistic 35mm anamorphic cinematography, Ridley Scott epic scale, authentic period costumes and weathered architecture, shallow depth of field',
    lighting:
      'naturalistic chiaroscuro, golden hour volumetric sunbeams, flickering torchlight and atmospheric dust motes',
    colorPalette:
      'warm bronze, muted parchment gold, charcoal slate, earthy desaturated crimson and umber',
    pacingRule:
      'Deliberate sweeping wide establishing shots alternating with intense medium portraits (4-7 seconds per scene)',
  },
  dark_documentary: {
    id: 'dark_documentary',
    label: 'Dark Documentary',
    styleKeywords:
      'gritty investigative documentary photography, moody 8k photorealism, film grain, subtle lens vignette, realistic textures, dramatic editorial framing',
    lighting:
      'low-key overhead practical lighting, harsh shadows, cold ambient moonlight, misty atmospheric haze',
    colorPalette:
      'desaturated steel blue, obsidian black, cold slate gray, subtle amber warning highlights',
    pacingRule:
      'High-tension rhythmic cuts (3-6 seconds) using slow zoom-ins on evidence, silhouettes, and atmospheric environments',
  },
  minimalist_stickman: {
    id: 'minimalist_stickman',
    label: 'Minimalist Stickman',
    styleKeywords:
      'clean 2D minimalist vector explainer illustration, expressive black-and-white stick figure characters, bold ink strokes, crisp hand-drawn whiteboard diagram aesthetic',
    lighting:
      'flat clean studio illumination, subtle soft drop shadows on textured off-white background',
    colorPalette:
      'matte charcoal ink, warm cream canvas, single high-contrast accent color in electric coral or cobalt blue',
    pacingRule:
      'Rapid visual storytelling (3-5 seconds per beat) with clear iconography, exaggerated poses, and clean visual metaphors',
  },
  '3d_pixar': {
    id: '3d_pixar',
    label: '3D Pixar',
    styleKeywords:
      'stylized 3D animated feature film render, Pixar and Disney animation quality, subsurface skin scattering, tactile fabric textures, expressive big-eyed character proportions, Octane render',
    lighting:
      'warm soft global illumination, cozy bounce light, dreamy cinematic bokeh and specular eye catchlights',
    colorPalette:
      'rich warm pastels, golden amber highlights, vibrant turquoise and sunset orange harmonies',
    pacingRule:
      'Engaging storytelling rhythm (4-6 seconds per scene) emphasizing character facial expressions and smooth camera sweeps',
  },
};

const STYLE_PRESET_ALIASES: Record<string, string> = {
  cinematic: 'cinematic_history',
  history: 'cinematic_history',
  anime: '2d_anime',
  documentary: 'dark_documentary',
  dark: 'dark_documentary',
  stickman: 'minimalist_stickman',
  whiteboard: 'minimalist_stickman',
  pixar: '3d_pixar',
  '3d': '3d_pixar',
};

export function getStylePreset(presetKey: string): StylePresetConfig {
  const normalized = presetKey.trim().toLowerCase().replace(/[\s-]+/g, '_');
  const aliased = STYLE_PRESET_ALIASES[normalized] ?? normalized;
  return (
    STYLE_PRESETS[presetKey] ??
    STYLE_PRESETS[aliased] ??
    STYLE_PRESETS.dark_documentary!
  );
}
