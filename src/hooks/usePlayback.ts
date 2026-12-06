import { useCallback, useEffect, useState } from 'react';

export type PlaybackSpeed = number;

export const MIN_SPEED = 0.1;
export const MAX_SPEED = 10;

interface UsePlaybackOptions {
  maxIndex: number;
  initialIndex?: number;
  baseIntervalMs?: number;
  enableKeyboard?: boolean;
}

function isTypingContext(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  const tag = target.tagName;
  if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || target.isContentEditable) {
    return true;
  }
  return Boolean(document.querySelector('dialog[open]'));
}

export function usePlayback({
  maxIndex,
  initialIndex = 0,
  baseIntervalMs = 550,
  enableKeyboard = true,
}: UsePlaybackOptions) {
  const safeMax = Math.max(0, maxIndex);
  const [index, setIndex] = useState(() => Math.min(initialIndex, safeMax));
  const [isPlaying, setIsPlaying] = useState(false);
  const [speed, setSpeedState] = useState<PlaybackSpeed>(1);

  const setSpeed = useCallback((next: number) => {
    const clamped = Math.max(MIN_SPEED, Math.min(MAX_SPEED, next));
    setSpeedState(Math.round(clamped * 100) / 100);
  }, []);

  useEffect(() => {
    setIndex((prev) => Math.max(0, Math.min(prev, safeMax)));
  }, [safeMax]);

  const stop = useCallback(() => {
    setIsPlaying(false);
  }, []);

  const seek = useCallback(
    (next: number) => {
      setIsPlaying(false);
      setIndex(Math.max(0, Math.min(next, safeMax)));
    },
    [safeMax]
  );

  const step = useCallback(
    (delta: number) => {
      setIsPlaying(false);
      setIndex((prev) => Math.max(0, Math.min(prev + delta, safeMax)));
    },
    [safeMax]
  );

  const togglePlay = useCallback(() => {
    if (safeMax === 0) return;
    setIsPlaying((prev) => {
      if (prev) return false;
      setIndex((curr) => (curr >= safeMax ? 0 : curr));
      return true;
    });
  }, [safeMax]);

  useEffect(() => {
    if (!isPlaying) return;
    const ms = Math.max(40, Math.round(baseIntervalMs / speed));
    const id = window.setInterval(() => {
      setIndex((prev) => {
        if (prev >= safeMax) {
          setIsPlaying(false);
          return prev;
        }
        return prev + 1;
      });
    }, ms);
    return () => window.clearInterval(id);
  }, [isPlaying, speed, safeMax, baseIntervalMs]);

  useEffect(() => {
    if (!enableKeyboard) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (isTypingContext(e.target)) return;
      if (e.metaKey || e.ctrlKey || e.altKey) return;

      if (e.code === 'Space') {
        e.preventDefault();
        togglePlay();
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        step(-1);
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        step(1);
      } else if (e.key === 'Home') {
        e.preventDefault();
        seek(0);
      } else if (e.key === 'End') {
        e.preventDefault();
        seek(safeMax);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [enableKeyboard, togglePlay, step, seek, safeMax]);

  return {
    index: Math.min(index, safeMax),
    isPlaying,
    speed,
    setSpeed,
    seek,
    step,
    togglePlay,
    stop,
  };
}
