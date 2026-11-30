export async function detectBeatsFromAudioUrl(
  audioUrl: string,
  fps = 30,
  maxBeats = 240,
): Promise<number[]> {
  if (typeof window === 'undefined' || !audioUrl) {
    return [];
  }

  const AudioCtx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!AudioCtx) {
    return [];
  }

  const response = await fetch(audioUrl);
  if (!response.ok) {
    throw new Error(`Failed to fetch BGM audio for beat detection (${response.status})`);
  }
  const arrayBuffer = await response.arrayBuffer();

  const tempCtx = new AudioCtx();
  let decoded: AudioBuffer;
  try {
    decoded = await tempCtx.decodeAudioData(arrayBuffer);
  } finally {
    await tempCtx.close().catch(() => undefined);
  }

  // Run lightweight offline mixdown to mono for deterministic energy peak detection
  const OfflineCtx =
    window.OfflineAudioContext ||
    (window as unknown as { webkitOfflineAudioContext?: typeof OfflineAudioContext })
      .webkitOfflineAudioContext;

  let samples: Float32Array;
  let sampleRate = decoded.sampleRate;

  if (OfflineCtx) {
    const offline = new OfflineCtx(1, decoded.length, decoded.sampleRate);
    const source = offline.createBufferSource();
    source.buffer = decoded;
    source.connect(offline.destination);
    source.start(0);
    const rendered = await offline.startRendering();
    samples = rendered.getChannelData(0);
    sampleRate = rendered.sampleRate;
  } else {
    samples = decoded.getChannelData(0);
  }

  const windowSize = Math.max(512, Math.floor(sampleRate * 0.045)); // ~45ms windows
  const energies: number[] = [];

  for (let i = 0; i < samples.length; i += windowSize) {
    let sumSq = 0;
    const end = Math.min(samples.length, i + windowSize);
    for (let j = i; j < end; j += 1) {
      const s = samples[j] ?? 0;
      sumSq += s * s;
    }
    energies.push(Math.sqrt(sumSq / Math.max(1, end - i)));
  }

  const beatFrames: number[] = [];
  const historyRadius = 18; // ~0.8s local average window
  const minSpacingWindows = Math.max(4, Math.round(0.32 / (windowSize / sampleRate)));
  let lastPeakIdx = -minSpacingWindows;

  for (let i = 1; i < energies.length - 1; i += 1) {
    if (i - lastPeakIdx < minSpacingWindows) continue;

    const start = Math.max(0, i - historyRadius);
    const end = Math.min(energies.length, i + historyRadius + 1);
    let sum = 0;
    for (let k = start; k < end; k += 1) {
      sum += energies[k] ?? 0;
    }
    const localAvg = sum / Math.max(1, end - start);
    const cur = energies[i] ?? 0;
    const prev = energies[i - 1] ?? 0;
    const next = energies[i + 1] ?? 0;

    if (cur > 0.015 && cur > localAvg * 1.32 && cur >= prev && cur >= next) {
      const timeSec = (i * windowSize) / sampleRate;
      beatFrames.push(Math.round(timeSec * fps));
      lastPeakIdx = i;
      if (beatFrames.length >= maxBeats) break;
    }
  }

  return Array.from(new Set(beatFrames)).sort((a, b) => a - b);
}
