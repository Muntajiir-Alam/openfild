export type OpuscarCategory =
  | 'Edit & Documentary'
  | 'Film & Tape'
  | 'Cartoons'
  | 'Sketch & Board'
  | 'Artifacts & Objects'
  | 'Graphic & Type'
  | 'Screens & Interfaces'
  | 'Line Diagrams'
  | 'Print & Printmaking'
  | 'Data & Maps'
  | 'Traditional Crafts';

export type OpuscarProceduralMotif =
  | 'vignette'
  | 'blueprint'
  | 'terminal'
  | 'swiss'
  | 'risograph'
  | 'chalk'
  | 'telemetry'
  | 'paper';

export interface OpuscarStyleDefinition {
  id: string;
  label: string;
  category: OpuscarCategory;
  description: string;
  styleKeywords: string;
  lighting: string;
  colorPalette: string;
  pacingRule: string;
  proceduralTheme: {
    topRgb: [number, number, number];
    bottomRgb: [number, number, number];
    glowRgb: [number, number, number];
    motif: OpuscarProceduralMotif;
  };
}

export const OPUSCAR_STYLES: OpuscarStyleDefinition[] = [
  {
    id: 'dark_documentary',
    label: 'Dark Documentary',
    category: 'Edit & Documentary',
    description: 'Gritty investigative realism, 35mm grain & atmospheric tension',
    styleKeywords:
      'gritty investigative documentary photography, moody 8k photorealism, film grain, subtle lens vignette, realistic textures, dramatic editorial framing',
    lighting:
      'low-key overhead practical lighting, harsh shadows, cold ambient moonlight, misty atmospheric haze',
    colorPalette:
      'desaturated steel blue, obsidian black, cold slate gray, subtle amber warning highlights',
    pacingRule:
      'High-tension rhythmic cuts (3-6 seconds) using slow zoom-ins on evidence, silhouettes, and atmospheric environments',
    proceduralTheme: {
      topRgb: [10, 18, 24],
      bottomRgb: [22, 34, 44],
      glowRgb: [34, 197, 94],
      motif: 'vignette',
    },
  },
  {
    id: 'cinematic_history',
    label: 'Cinematic History',
    category: 'Film & Tape',
    description: 'Anamorphic 35mm film stills, chiaroscuro & archival epic scale',
    styleKeywords:
      'epic historical film still, photorealistic 35mm anamorphic cinematography, Ridley Scott epic scale, authentic period costumes and weathered architecture, shallow depth of field',
    lighting:
      'naturalistic chiaroscuro, golden hour volumetric sunbeams, flickering torchlight and atmospheric dust motes',
    colorPalette:
      'warm bronze, muted parchment gold, charcoal slate, earthy desaturated crimson and umber',
    pacingRule:
      'Deliberate sweeping wide establishing shots alternating with intense medium portraits (4-7 seconds per scene)',
    proceduralTheme: {
      topRgb: [28, 18, 12],
      bottomRgb: [58, 36, 20],
      glowRgb: [245, 158, 11],
      motif: 'vignette',
    },
  },
  {
    id: '2d_anime',
    label: '2D Anime',
    category: 'Cartoons',
    description: 'Crisp cel shading, luminous twilight bloom & expressive framing',
    styleKeywords:
      'high-budget 2D Japanese anime illustration, clean crisp line art, expressive cel shading, Makoto Shinkai and ufotable aesthetic, cinematic background detail',
    lighting:
      'dramatic rim lighting, glowing atmospheric bloom, crisp highlights and deep stylized shadows',
    colorPalette:
      'vibrant saturated jewel tones, deep indigo shadows, neon accents, rich twilight skies',
    pacingRule:
      'Snappy visual cuts every 3-5 seconds with dynamic action angles and expressive close-ups on emotional beats',
    proceduralTheme: {
      topRgb: [16, 18, 42],
      bottomRgb: [38, 28, 72],
      glowRgb: [56, 189, 248],
      motif: 'vignette',
    },
  },
  {
    id: 'minimalist_stickman',
    label: 'Minimalist Stickman',
    category: 'Sketch & Board',
    description: 'Bold ink explainer stick figures & rapid whiteboard storytelling',
    styleKeywords:
      'clean 2D minimalist vector explainer illustration, expressive black-and-white stick figure characters, bold ink strokes, crisp hand-drawn whiteboard diagram aesthetic',
    lighting:
      'flat clean studio illumination, subtle soft drop shadows on textured off-white background',
    colorPalette:
      'matte charcoal ink, warm cream canvas, single high-contrast accent color in electric coral or cobalt blue',
    pacingRule:
      'Rapid visual storytelling (3-5 seconds per beat) with clear iconography, exaggerated poses, and clean visual metaphors',
    proceduralTheme: {
      topRgb: [24, 28, 32],
      bottomRgb: [40, 46, 52],
      glowRgb: [248, 113, 113],
      motif: 'chalk',
    },
  },
  {
    id: '3d_pixar',
    label: '3D Pixar',
    category: 'Artifacts & Objects',
    description: 'Tactile 3D character render, soft bounce light & cinema bokeh',
    styleKeywords:
      'stylized 3D animated feature film render, Pixar and Disney animation quality, subsurface skin scattering, tactile fabric textures, expressive big-eyed character proportions, Octane render',
    lighting:
      'warm soft global illumination, cozy bounce light, dreamy cinematic bokeh and specular eye catchlights',
    colorPalette:
      'rich warm pastels, golden amber highlights, vibrant turquoise and sunset orange harmonies',
    pacingRule:
      'Engaging storytelling rhythm (4-6 seconds per scene) emphasizing character facial expressions and smooth camera sweeps',
    proceduralTheme: {
      topRgb: [20, 24, 38],
      bottomRgb: [46, 36, 58],
      glowRgb: [251, 191, 36],
      motif: 'paper',
    },
  },
  {
    id: 'swiss_motion',
    label: 'Swiss Motion (Opuscar)',
    category: 'Graphic & Type',
    description: 'Bauhaus modernist grids, bold geometric blocks & editorial punch',
    styleKeywords:
      'Swiss International Typographic Style poster art, Josef Muller-Brockmann geometric composition, bold flat shapes, clean asymmetric grid layout, ultra-crisp graphic design',
    lighting:
      'flat uniform studio print lighting, razor-sharp edges, clean high-contrast graphic shadows',
    colorPalette:
      'deep carbon charcoal, off-white cream paper, vivid vermilion red and emerald geometric blocks',
    pacingRule:
      'Crisp rhythmic beat cuts (3-5 seconds) aligned with strong geometric visual anchors',
    proceduralTheme: {
      topRgb: [16, 18, 20],
      bottomRgb: [28, 32, 36],
      glowRgb: [239, 68, 68],
      motif: 'swiss',
    },
  },
  {
    id: 'terminal_hud',
    label: 'Terminal HUD (Opuscar)',
    category: 'Screens & Interfaces',
    description: 'Monochrome phosphor CRT terminal, scanlines & systems telemetry',
    styleKeywords:
      'retro-futuristic green phosphor CRT terminal interface, glowing vector oscilloscope waveforms, clean CLI diagnostic overlay, dark glass screen reflection',
    lighting:
      'self-illuminated phosphor bloom against pitch-black obsidian console background',
    colorPalette:
      'obsidian black, deep forest green, electric emerald #22C55E phosphor glow',
    pacingRule:
      'Fast technical beats (3-5 seconds) emphasizing system state changes and focal readouts',
    proceduralTheme: {
      topRgb: [6, 14, 10],
      bottomRgb: [10, 28, 18],
      glowRgb: [34, 197, 94],
      motif: 'terminal',
    },
  },
  {
    id: 'blueprint_schematic',
    label: 'Blueprint Schematic (Opuscar)',
    category: 'Line Diagrams',
    description: 'Orthographic cyanotype drafting lines, crosshairs & CAD markers',
    styleKeywords:
      'architectural cyanotype blueprint technical drawing, crisp white hairline vector schematics, exploded isometric engineering diagram, dimension callouts',
    lighting:
      'even technical lightbox illumination across matte Prussian blue drafting paper',
    colorPalette:
      'deep Prussian cobalt blue, ice cyan gridlines, crisp drafting chalk white',
    pacingRule:
      'Structured analytical pacing (4-6 seconds) zooming cleanly onto schematic subsystems',
    proceduralTheme: {
      topRgb: [10, 26, 56],
      bottomRgb: [16, 48, 96],
      glowRgb: [56, 189, 248],
      motif: 'blueprint',
    },
  },
  {
    id: 'risograph_print',
    label: 'Risograph Zine (Opuscar)',
    category: 'Print & Printmaking',
    description: 'Soy-ink halftone grain, slight overprint offset & zine collage',
    styleKeywords:
      'vintage Japanese risograph printmaking illustration, coarse halftone dot grain, misaligned two-tone soy ink overprint, tactile warm cotton paper texture',
    lighting:
      'soft matte diffused tabletop print lighting showing paper fiber depth',
    colorPalette:
      'warm cream stock, fluorescent coral ink, deep indigo ink, chartreuse highlights',
    pacingRule:
      'Snappy editorial montage cuts (3-5 seconds) with bold high-contrast textures',
    proceduralTheme: {
      topRgb: [30, 22, 34],
      bottomRgb: [56, 30, 44],
      glowRgb: [251, 113, 133],
      motif: 'risograph',
    },
  },
  {
    id: 'chalkboard_sketch',
    label: 'Chalkboard Explainer (Opuscar)',
    category: 'Sketch & Board',
    description: 'Slate blackboard chalk diagrams, arrows & classroom storytelling',
    styleKeywords:
      'authentic dusty green-black slate chalkboard illustration, hand-drawn pastel chalk diagrams, bold directional arrows and rough sketched icons',
    lighting:
      'warm overhead classroom spotlight casting gentle vignette around slate texture',
    colorPalette:
      'deep chalkboard slate, chalk dust white, pastel yellow and mint green highlights',
    pacingRule:
      'Clear step-by-step explainer beats (4-6 seconds) highlighting one concept per frame',
    proceduralTheme: {
      topRgb: [16, 26, 22],
      bottomRgb: [26, 42, 36],
      glowRgb: [250, 204, 21],
      motif: 'chalk',
    },
  },
  {
    id: 'data_telemetry',
    label: 'Data Cartography (Opuscar)',
    category: 'Data & Maps',
    description: 'Topographic vector lines, radar arcs & geopolitical telemetry',
    styleKeywords:
      'editorial intelligence data cartography, glowing topographic contour maps, subtle latitude longitude graticules, sleek radar sweep arcs',
    lighting:
      'dark mission-control luminance with high-contrast glowing vector markers',
    colorPalette:
      'midnight navy slate, muted teal contours, luminous emerald and amber trajectory lines',
    pacingRule:
      'Focused investigative cuts (4-6 seconds) tracking geographic and quantitative shifts',
    proceduralTheme: {
      topRgb: [8, 20, 28],
      bottomRgb: [14, 38, 48],
      glowRgb: [45, 212, 191],
      motif: 'telemetry',
    },
  },
  {
    id: 'paper_craft_cutout',
    label: 'Paper Craft Diorama (Opuscar)',
    category: 'Traditional Crafts',
    description: 'Layered cut-paper diorama depth, soft craft shadows & folds',
    styleKeywords:
      'intricate layered cut-paper diorama art, multi-plane shadowbox depth, tactile cardstock fiber edges, origami craft geometry',
    lighting:
      'warm angled miniature studio key light creating crisp layered paper shadows',
    colorPalette:
      'sage green, terracotta coral, warm ivory parchment, deep pine shadow layers',
    pacingRule:
      'Smooth parallax pans (4-6 seconds) accentuating depth between foreground and backdrop layers',
    proceduralTheme: {
      topRgb: [18, 28, 24],
      bottomRgb: [36, 54, 42],
      glowRgb: [251, 146, 60],
      motif: 'paper',
    },
  },
  {
    id: 'ukiyo_e_woodblock',
    label: 'Ukiyo-e Woodblock (Opuscar)',
    category: 'Traditional Crafts',
    description: 'Edo ink outlines, mineral pigments & textured washi grain',
    styleKeywords:
      'traditional Japanese Ukiyo-e woodblock print art, Hiroshige and Hokusai expressive ink outlines, flat mineral pigment planes, aged mulberry washi paper',
    lighting:
      'ambient flat daylight woodblock aesthetic with dramatic graphic sky gradients',
    colorPalette:
      'Prussian indigo blue, aged rice-paper beige, cinnabar vermilion, pine ink black',
    pacingRule:
      'Poetic composed cuts (4-7 seconds) with horizontal pans across layered landscapes',
    proceduralTheme: {
      topRgb: [18, 28, 48],
      bottomRgb: [44, 52, 68],
      glowRgb: [239, 68, 68],
      motif: 'paper',
    },
  },
];

const STYLE_ALIASES: Record<string, string> = {
  cinematic: 'cinematic_history',
  history: 'cinematic_history',
  anime: '2d_anime',
  documentary: 'dark_documentary',
  dark: 'dark_documentary',
  stickman: 'minimalist_stickman',
  whiteboard: 'minimalist_stickman',
  pixar: '3d_pixar',
  '3d': '3d_pixar',
  swiss: 'swiss_motion',
  terminal: 'terminal_hud',
  hud: 'terminal_hud',
  blueprint: 'blueprint_schematic',
  risograph: 'risograph_print',
  zine: 'risograph_print',
  chalk: 'chalkboard_sketch',
  chalkboard: 'chalkboard_sketch',
  data: 'data_telemetry',
  map: 'data_telemetry',
  telemetry: 'data_telemetry',
  paper: 'paper_craft_cutout',
  papercraft: 'paper_craft_cutout',
  ukiyo: 'ukiyo_e_woodblock',
  woodblock: 'ukiyo_e_woodblock',
};

const STYLE_BY_ID = new Map<string, OpuscarStyleDefinition>(
  OPUSCAR_STYLES.map((style) => [style.id, style]),
);

export function getOpuscarStyle(presetKey: string): OpuscarStyleDefinition {
  const direct = STYLE_BY_ID.get(presetKey);
  if (direct) return direct;

  const normalized = presetKey.trim().toLowerCase().replace(/[\s-]+/g, '_');
  const aliased = STYLE_ALIASES[normalized] ?? normalized;
  return STYLE_BY_ID.get(aliased) ?? OPUSCAR_STYLES[0]!;
}
