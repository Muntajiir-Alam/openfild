import { useEffect } from 'react';
import { useAppDispatch } from '@/app/store';
import { redoTimeline, undoTimeline } from './timelineSlice';

interface UseTimelineShortcutsOptions {
  currentFrame: number;
  totalDurationInFrames: number;
  fps: number;
  onTogglePlay: () => void;
  onPause: () => void;
  onSeekFrame: (frame: number) => void;
  enabled?: boolean;
}

function isEditableElement(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  const tag = target.tagName;
  if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return true;
  if (target.isContentEditable) return true;
  return Boolean(target.closest('[contenteditable="true"]'));
}

export function useTimelineShortcuts({
  currentFrame,
  totalDurationInFrames,
  fps,
  onTogglePlay,
  onPause,
  onSeekFrame,
  enabled = true,
}: UseTimelineShortcutsOptions): void {
  const dispatch = useAppDispatch();

  useEffect(() => {
    if (!enabled) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (isEditableElement(e.target)) return;

      const key = e.key.toLowerCase();
      const maxFrame = Math.max(0, totalDurationInFrames - 1);

      // Cmd/Ctrl + Z & Cmd/Ctrl + Shift + Z -> Undo / Redo
      if ((e.metaKey || e.ctrlKey) && key === 'z') {
        e.preventDefault();
        if (e.shiftKey) {
          dispatch(redoTimeline());
        } else {
          dispatch(undoTimeline());
        }
        return;
      }

      if (e.metaKey || e.ctrlKey || e.altKey) return;

      // Space -> Play / Pause
      if (e.code === 'Space') {
        e.preventDefault();
        onTogglePlay();
        return;
      }

      // ArrowLeft / ArrowRight -> 1 frame (Shift = 10 frames)
      if (e.key === 'ArrowLeft') {
        e.preventDefault();
        const step = e.shiftKey ? 10 : 1;
        onSeekFrame(Math.max(0, currentFrame - step));
        return;
      }
      if (e.key === 'ArrowRight') {
        e.preventDefault();
        const step = e.shiftKey ? 10 : 1;
        onSeekFrame(Math.min(maxFrame, currentFrame + step));
        return;
      }

      // J / K / L -> Rewind / Pause / Fast-Forward
      if (key === 'j') {
        e.preventDefault();
        onSeekFrame(Math.max(0, currentFrame - fps));
        return;
      }
      if (key === 'k') {
        e.preventDefault();
        onPause();
        return;
      }
      if (key === 'l') {
        e.preventDefault();
        onSeekFrame(Math.min(maxFrame, currentFrame + fps));
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [
    enabled,
    currentFrame,
    totalDurationInFrames,
    fps,
    onTogglePlay,
    onPause,
    onSeekFrame,
    dispatch,
  ]);
}
