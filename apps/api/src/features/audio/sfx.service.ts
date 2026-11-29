import fs from 'fs/promises';
import path from 'path';
import { SFX_TYPES, SfxType } from '@studio/shared-types';
import { getLocalStorageRootDir } from '../../config/storage';

function buildWavBuffer(samples: Float32Array, sampleRate = 22050): Buffer {
  const numChannels = 1;
  const bitsPerSample = 16;
  const dataSize = samples.length * 2;
  const buffer = Buffer.alloc(44 + dataSize);

  buffer.write('RIFF', 0);
  buffer.writeUInt32LE(36 + dataSize, 4);
  buffer.write('WAVE', 8);
  buffer.write('fmt ', 12);
  buffer.writeUInt32LE(16, 16);
  buffer.writeUInt16LE(1, 20);
  buffer.writeUInt16LE(numChannels, 22);
  buffer.writeUInt32LE(sampleRate, 24);
  buffer.writeUInt32LE((sampleRate * numChannels * bitsPerSample) / 8, 28);
  buffer.writeUInt16LE((numChannels * bitsPerSample) / 8, 32);
  buffer.writeUInt16LE(bitsPerSample, 34);
  buffer.write('data', 36);
  buffer.writeUInt32LE(dataSize, 40);

  for (let i = 0; i < samples.length; i++) {
    const clamped = Math.max(-1, Math.min(1, samples[i] ?? 0));
    buffer.writeInt16LE(Math.round(clamped * 32767), 44 + i * 2);
  }
  return buffer;
}

function synthesizeSfx(sfxType: SfxType): Buffer {
  const sampleRate = 22050;

  if (sfxType === 'pop') {
    const dur = 0.14;
    const len = Math.floor(sampleRate * dur);
    const out = new Float32Array(len);
    for (let i = 0; i < len; i++) {
      const t = i / sampleRate;
      const freq = 520 * Math.exp(-t * 14) + 180;
      const env = Math.exp(-t * 28);
      out[i] = Math.sin(2 * Math.PI * freq * t) * env * 0.75;
    }
    return buildWavBuffer(out, sampleRate);
  }

  if (sfxType === 'riser') {
    const dur = 0.9;
    const len = Math.floor(sampleRate * dur);
    const out = new Float32Array(len);
    let phase = 0;
    for (let i = 0; i < len; i++) {
      const t = i / sampleRate;
      const p = t / dur;
      const freq = 140 + 780 * p * p;
      phase += (2 * Math.PI * freq) / sampleRate;
      const noise = (Math.random() * 2 - 1) * 0.12 * p;
      const env = Math.sin(Math.PI * Math.min(1, p * 0.95));
      out[i] = (Math.sin(phase) * 0.55 + noise) * env * 0.65;
    }
    return buildWavBuffer(out, sampleRate);
  }

  // whoosh
  const dur = 0.45;
  const len = Math.floor(sampleRate * dur);
  const out = new Float32Array(len);
  let lp = 0;
  for (let i = 0; i < len; i++) {
    const t = i / sampleRate;
    const p = t / dur;
    const env = Math.sin(Math.PI * p);
    const white = Math.random() * 2 - 1;
    const alpha = 0.08 + 0.35 * env;
    lp = lp + alpha * (white - lp);
    const tone = Math.sin(2 * Math.PI * (160 + 260 * Math.sin(Math.PI * p)) * t) * 0.25;
    out[i] = (lp * 0.8 + tone) * env * 0.75;
  }
  return buildWavBuffer(out, sampleRate);
}

export async function ensureSfxTrackFile(sfxRaw: string): Promise<string | null> {
  const cleanId = sfxRaw.replace(/\.wav$/i, '').toLowerCase();
  if (!SFX_TYPES.includes(cleanId as SfxType)) {
    return null;
  }
  const sfxType = cleanId as SfxType;
  const sfxDir = path.join(getLocalStorageRootDir(), 'sfx');
  const filePath = path.join(sfxDir, `${sfxType}.wav`);

  try {
    await fs.access(filePath);
    return filePath;
  } catch {
    await fs.mkdir(sfxDir, { recursive: true });
    await fs.writeFile(filePath, synthesizeSfx(sfxType));
    return filePath;
  }
}

