import { ExtractedPalette } from '@studio/shared-types';

interface ColorBucket {
  rSum: number;
  gSum: number;
  bSum: number;
  count: number;
}

function componentToHex(value: number): string {
  return Math.max(0, Math.min(255, Math.round(value)))
    .toString(16)
    .padStart(2, '0')
    .toUpperCase();
}

function rgbToHex(r: number, g: number, b: number): string {
  return `#${componentToHex(r)}${componentToHex(g)}${componentToHex(b)}`;
}

function computeLuminance(r: number, g: number, b: number): number {
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function computeSaturation(r: number, g: number, b: number): number {
  const max = Math.max(r, g, b) / 255;
  const min = Math.min(r, g, b) / 255;
  if (max === 0) return 0;
  return (max - min) / max;
}

export function extractPaletteFromImageElement(
  img: HTMLImageElement,
  sourceLabel?: string,
): ExtractedPalette {
  const size = 64;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');

  if (!ctx) {
    return {
      primaryAccent: '#22C55E',
      darkTone: '#0C140F',
      lightTone: '#F8FAFC',
      sourceLabel,
    };
  }

  ctx.drawImage(img, 0, 0, size, size);
  const { data } = ctx.getImageData(0, 0, size, size);

  const buckets = new Map<number, ColorBucket>();

  for (let i = 0; i < data.length; i += 4) {
    const r = data[i] ?? 0;
    const g = data[i + 1] ?? 0;
    const b = data[i + 2] ?? 0;
    const a = data[i + 3] ?? 255;
    if (a < 128) continue;

    // 5-bit per channel quantization
    const key = ((r >> 3) << 10) | ((g >> 3) << 5) | (b >> 3);
    const existing = buckets.get(key);
    if (existing) {
      existing.rSum += r;
      existing.gSum += g;
      existing.bSum += b;
      existing.count += 1;
    } else {
      buckets.set(key, { rSum: r, gSum: g, bSum: b, count: 1 });
    }
  }

  let bestAccentScore = -1;
  let primaryAccent = '#22C55E';

  let bestDarkScore = -1;
  let darkTone = '#0C140F';

  let bestLightScore = -1;
  let lightTone = '#F8FAFC';

  for (const bucket of buckets.values()) {
    const r = bucket.rSum / bucket.count;
    const g = bucket.gSum / bucket.count;
    const b = bucket.bSum / bucket.count;
    const lum = computeLuminance(r, g, b);
    const sat = computeSaturation(r, g, b);
    const freqWeight = Math.sqrt(bucket.count);

    // 1. Vibrant accent candidate (avoid extreme black/white)
    if (lum > 45 && lum < 230 && sat > 0.18) {
      const accentScore = sat * 2.2 * freqWeight;
      if (accentScore > bestAccentScore) {
        bestAccentScore = accentScore;
        primaryAccent = rgbToHex(r, g, b);
      }
    }

    // 2. Deep dark shadow tone candidate
    if (lum < 95) {
      const darkScore = (1 - lum / 100) * freqWeight;
      if (darkScore > bestDarkScore) {
        bestDarkScore = darkScore;
        darkTone = rgbToHex(r, g, b);
      }
    }

    // 3. Crisp bright highlight tone candidate
    if (lum > 170) {
      const lightScore = (lum / 255) * freqWeight;
      if (lightScore > bestLightScore) {
        bestLightScore = lightScore;
        lightTone = rgbToHex(r, g, b);
      }
    }
  }

  return {
    primaryAccent,
    darkTone,
    lightTone,
    sourceLabel,
  };
}

export async function extractPaletteFromImageUrl(
  imageUrl: string,
  sourceLabel?: string,
): Promise<ExtractedPalette> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      try {
        resolve(extractPaletteFromImageElement(img, sourceLabel));
      } catch (err) {
        reject(
          err instanceof Error
            ? err
            : new Error('Unable to read pixels from reference image'),
        );
      }
    };
    img.onerror = () => {
      reject(new Error('Failed to load reference image for palette extraction'));
    };
    img.src = imageUrl;
  });
}

export async function extractPaletteFromFile(file: File): Promise<ExtractedPalette> {
  const objectUrl = URL.createObjectURL(file);
  try {
    return await extractPaletteFromImageUrl(objectUrl, file.name);
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}
