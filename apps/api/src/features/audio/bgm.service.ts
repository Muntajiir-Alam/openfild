import fs from 'fs/promises';
import path from 'path';
import { BgmTrackPreset } from '@studio/shared-types';
import { getLocalStorageRootDir } from '../../config/storage';

interface BgmSynthProfile {
  preset: BgmTrackPreset;
  /** 4-chord progression (each chord is an array of frequencies in Hz) */
  chords: number[][];
  pulseHz: number;
  warmth: number;
}

const BGM_PROFILES: BgmSynthProfile[] = [
  {
    preset: {
      id: 'lofi_ambient',
      name: 'Lo-Fi Warm Pad',
      mood: 'Calm / Storytelling',
      url: '/api/audio/bgm/lofi_ambient.wav',
    },
    // Am7 -> Fmaj7 -> Cmaj7 -> G6
    chords: [
      [220.0, 261.63, 329.63, 392.0],
      [174.61, 220.0, 261.63, 329.63],
      [130.81, 196.0, 246.94, 329.63],
      [196.0, 246.94, 293.66, 329.63],
    ],
    pulseHz: 0.75,
    warmth: 0.35,
  },
  {
    preset: {
      id: 'cinematic_tension',
      name: 'Cinematic Deep Drone',
      mood: 'Dark / Suspense',
      url: '/api/audio/bgm/cinematic_tension.wav',
    },
    // Dm -> Bb -> Gm -> A7
    chords: [
      [146.83, 220.0, 261.63, 349.23],
      [116.54, 174.61, 233.08, 293.66],
      [98.0, 146.83, 196.0, 233.08],
      [110.0, 164.81, 220.0, 277.18],
    ],
    pulseHz: 0.4,
    warmth: 0.45,
  },
  {
    preset: {
      id: 'upbeat_pulse',
      name: 'Upbeat Tech Pulse',
      mood: 'Energetic / Shorts',
      url: '/api/audio/bgm/upbeat_pulse.wav',
    },
    // Em -> C -> G -> D
    chords: [
      [164.81, 246.94, 329.63, 392.0],
      [130.81, 196.0, 261.63, 329.63],
      [196.0, 246.94, 293.66, 392.0],
      [146.83, 220.0, 293.66, 369.99],
    ],
    pulseHz: 2.0,
    warmth: 0.25,
  },
];

export function getCuratedBgmTracks(): BgmTrackPreset[] {
  return BGM_PROFILES.map((item) => item.preset);
}

function synthesizeAmbientWavBuffer(profile: BgmSynthProfile, durationSec = 16): Buffer {
  const sampleRate = 22050;
  const numChannels = 1;
  const bitsPerSample = 16;
  const totalSamples = sampleRate * durationSec;
  const dataSize = totalSamples * numChannels * (bitsPerSample / 8);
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

  const chordDurationSec = durationSec / profile.chords.length;
  const chordFadeSec = 0.35;
  const loopFadeSamples = Math.floor(sampleRate * 0.4);

  for (let i = 0; i < totalSamples; i++) {
    const t = i / sampleRate;
    const chordIdx = Math.min(
      profile.chords.length - 1,
      Math.floor(t / chordDurationSec),
    );
    const chord = profile.chords[chordIdx]!;
    const chordLocalT = t - chordIdx * chordDurationSec;

    // Smooth cross-envelope per chord bar to avoid clicks
    let chordEnv = 1;
    if (chordLocalT < chordFadeSec) {
      chordEnv = chordLocalT / chordFadeSec;
    } else if (chordLocalT > chordDurationSec - chordFadeSec) {
      chordEnv = (chordDurationSec - chordLocalT) / chordFadeSec;
    }

    let sum = 0;
    for (let fIdx = 0; fIdx < chord.length; fIdx++) {
      const freq = chord[fIdx]!;
      const weight = 1 / (fIdx + 1.1);
      const fundamental = Math.sin(2 * Math.PI * freq * t);
      const softHarmonic = Math.sin(2 * Math.PI * (freq * 2) * t) * profile.warmth * 0.3;
      const subBass = fIdx === 0 ? Math.sin(2 * Math.PI * (freq * 0.5) * t) * 0.35 : 0;
      sum += (fundamental + softHarmonic + subBass) * weight;
    }

    const lfo = 0.78 + 0.22 * Math.sin(2 * Math.PI * profile.pulseHz * t);
    let loopEnv = 1;
    if (i < loopFadeSamples) {
      loopEnv = i / loopFadeSamples;
    } else if (i > totalSamples - loopFadeSamples) {
      loopEnv = (totalSamples - i) / loopFadeSamples;
    }

    const normalized = (sum / chord.length) * lfo * chordEnv * loopEnv * 0.45;
    const clamped = Math.max(-1, Math.min(1, normalized));
    buffer.writeInt16LE(Math.round(clamped * 32767), 44 + i * 2);
  }

  return buffer;
}

export async function ensureBgmTrackFile(trackIdRaw: string): Promise<string | null> {
  const cleanId = trackIdRaw.replace(/\.wav$/i, '');
  const profile = BGM_PROFILES.find((item) => item.preset.id === cleanId);
  if (!profile) {
    return null;
  }

  const bgmDir = path.join(getLocalStorageRootDir(), 'bgm');
  const filePath = path.join(bgmDir, `${cleanId}.wav`);

  try {
    await fs.access(filePath);
    return filePath;
  } catch {
    await fs.mkdir(bgmDir, { recursive: true });
    const wavBuffer = synthesizeAmbientWavBuffer(profile);
    await fs.writeFile(filePath, wavBuffer);
    return filePath;
  }
}
