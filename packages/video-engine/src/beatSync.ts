import { TimelineState } from '@studio/shared-types';

export interface BeatSyncResult {
  timeline: TimelineState;
  snappedSceneIds: string[];
  skippedLockedSceneIds: string[];
}

export function snapUnlockedCutsToBeats(
  timeline: TimelineState,
  beatFrames: number[],
  toleranceFrames = 12,
): BeatSyncResult {
  const fps = timeline.fps || 30;
  const cleanBeats = Array.from(
    new Set(
      beatFrames
        .filter((b) => Number.isFinite(b) && b >= 0)
        .map((b) => Math.round(b)),
    ),
  ).sort((a, b) => a - b);

  if (cleanBeats.length === 0 || timeline.visualTrack.length <= 1) {
    return { timeline, snappedSceneIds: [], skippedLockedSceneIds: [] };
  }

  const snappedSceneIds: string[] = [];
  const skippedLockedSceneIds: string[] = [];

  let cursor = 0;
  const nextVisual = timeline.visualTrack.map((clip, idx) => {
    const isLast = idx === timeline.visualTrack.length - 1;
    const baseDuration = Math.max(fps, Math.round(clip.durationInFrames));
    const naturalCut = cursor + baseDuration;

    if (isLast) {
      const updated = { ...clip, startFrame: cursor, durationInFrames: baseDuration };
      cursor += baseDuration;
      return updated;
    }

    if (clip.isLocked) {
      skippedLockedSceneIds.push(clip.sceneId);
      const updated = { ...clip, startFrame: cursor, durationInFrames: baseDuration };
      cursor += baseDuration;
      return updated;
    }

    let nearestBeat: number | null = null;
    let bestDelta = toleranceFrames + 1;

    for (const beat of cleanBeats) {
      const delta = Math.abs(beat - naturalCut);
      if (delta <= toleranceFrames && delta < bestDelta) {
        const candidateDuration = beat - cursor;
        if (candidateDuration >= fps) {
          bestDelta = delta;
          nearestBeat = beat;
        }
      }
    }

    const finalDuration =
      nearestBeat !== null ? Math.max(fps, nearestBeat - cursor) : baseDuration;
    if (nearestBeat !== null && finalDuration !== baseDuration) {
      snappedSceneIds.push(clip.sceneId);
    }

    const updated = {
      ...clip,
      orderIndex: idx + 1,
      startFrame: cursor,
      durationInFrames: finalDuration,
    };
    cursor += finalDuration;
    return updated;
  });

  const audioByScene = new Map(timeline.audioTrack.map((a) => [a.sceneId, a]));
  const captionByScene = new Map(
    timeline.captionTrack.segments.map((c) => [c.sceneId, c]),
  );

  const nextAudio = nextVisual.map((v) => {
    const existing = audioByScene.get(v.sceneId);
    return {
      id: existing?.id ?? `audio_${v.sceneId}`,
      sceneId: v.sceneId,
      startFrame: v.startFrame,
      durationInFrames: v.durationInFrames,
      audioUrl: existing?.audioUrl ?? null,
      volume: existing?.volume ?? 1,
      narrationText: existing?.narrationText,
    };
  });

  const nextSegments = nextVisual.map((v) => {
    const existing = captionByScene.get(v.sceneId);
    return {
      id: existing?.id ?? `cap_${v.sceneId}`,
      sceneId: v.sceneId,
      startFrame: v.startFrame,
      durationInFrames: v.durationInFrames,
      wordTimestamps: existing?.wordTimestamps ?? [],
      text: existing?.text ?? '',
      ...(existing?.captionTemplate !== undefined
        ? { captionTemplate: existing.captionTemplate }
        : {}),
      ...(existing?.isLocked !== undefined ? { isLocked: existing.isLocked } : {}),
      ...(existing?.manuallyEditedFields !== undefined
        ? { manuallyEditedFields: existing.manuallyEditedFields }
        : {}),
    };
  });

  return {
    timeline: {
      ...timeline,
      visualTrack: nextVisual,
      audioTrack: nextAudio,
      captionTrack: {
        ...timeline.captionTrack,
        segments: nextSegments,
      },
      bgmTrack: {
        ...timeline.bgmTrack,
        beatFrames: cleanBeats,
      },
      totalDurationInFrames: Math.max(cursor, fps),
    },
    snappedSceneIds,
    skippedLockedSceneIds,
  };
}
