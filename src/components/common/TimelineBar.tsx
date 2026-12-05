import { useEffect, useId, useRef } from 'react';
import { ChevronLeft, ChevronRight, Pause, Play } from 'lucide-react';
import type { PlaybackSpeed } from '../../hooks/usePlayback';
import { SubTabs, type SubTabOption } from './SubTabs';

interface TimelineBarProps<T extends string> {
  index: number;
  maxIndex: number;
  currentLabel: string;
  maxLabel: string;
  isPlaying: boolean;
  speed: PlaybackSpeed;
  onStep: (delta: number) => void;
  onTogglePlay: () => void;
  onSeek: (idx: number) => void;
  onChangeSpeed: (speed: PlaybackSpeed) => void;
  subTabs?: {
    ariaLabel: string;
    options: Array<SubTabOption<T>>;
    value: T;
    onChange: (v: T) => void;
  };
}

const SPEEDS: PlaybackSpeed[] = [0.5, 1, 2];

export function TimelineBar<T extends string>({
  index,
  maxIndex,
  currentLabel,
  maxLabel,
  isPlaying,
  speed,
  onStep,
  onTogglePlay,
  onSeek,
  onChangeSpeed,
  subTabs,
}: TimelineBarProps<T>) {
  const sliderId = useId();
  const sliderRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    const el = sliderRef.current;
    if (!el) return;
    el.style.setProperty('--attr-min', '0');
    el.style.setProperty('--attr-max', String(Math.max(1, maxIndex)));
    el.style.setProperty('--control-value', String(index));
  }, [index, maxIndex]);

  return (
    <div className="bg-surface border border-hairline rounded-2xl px-3.5 py-2.5 flex flex-col lg:flex-row lg:items-center gap-3 no-print">
      <div className="flex items-center gap-1.5 shrink-0">
        <button
          type="button"
          onClick={() => onStep(-1)}
          disabled={index <= 0}
          aria-label="Paso anterior"
          title="Paso anterior (←)"
          className="w-8 h-8 rounded-lg border border-hairline flex items-center justify-center text-ink hover:bg-subtle disabled:opacity-40 transition-colors"
        >
          <ChevronLeft className="w-4 h-4" aria-hidden="true" />
        </button>

        {/* Omit aria-pressed when label switches between Reproducir and Pausar */}
        <button
          type="button"
          onClick={onTogglePlay}
          title="Reproducir o pausar simulación (Espacio)"
          className="inline-flex items-center gap-1.5 px-3 h-8 rounded-lg bg-accent text-white text-xs font-semibold hover:opacity-95 transition-opacity"
        >
          {isPlaying ? (
            <>
              <Pause className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Pausar</span>
            </>
          ) : (
            <>
              <Play className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Reproducir</span>
            </>
          )}
        </button>

        <button
          type="button"
          onClick={() => onStep(1)}
          disabled={index >= maxIndex}
          aria-label="Paso siguiente"
          title="Paso siguiente (→)"
          className="w-8 h-8 rounded-lg border border-hairline flex items-center justify-center text-ink hover:bg-subtle disabled:opacity-40 transition-colors"
        >
          <ChevronRight className="w-4 h-4" aria-hidden="true" />
        </button>

        <div
          role="group"
          aria-label="Velocidad de reproducción"
          className="hidden sm:inline-flex items-center bg-canvas p-0.5 rounded-lg border border-hairline ml-1"
        >
          {SPEEDS.map((sp) => (
            <button
              key={sp}
              type="button"
              onClick={() => onChangeSpeed(sp)}
              aria-pressed={speed === sp}
              className={`px-1.5 py-1 rounded text-[11px] font-mono font-semibold transition-colors ${
                speed === sp ? 'bg-surface text-ink shadow-xs' : 'text-muted hover:text-ink'
              }`}
            >
              {sp}x
            </button>
          ))}
        </div>
      </div>

      <div className="flex-1 flex items-center gap-3 min-w-0">
        <label htmlFor={sliderId} className="sr-only">
          Instante de tiempo de la simulación
        </label>
        <span className="font-mono text-xs font-bold tabular-nums text-ink shrink-0 min-w-[4.5rem]">
          {currentLabel}
        </span>
        <input
          ref={sliderRef}
          id={sliderId}
          type="range"
          min={0}
          max={Math.max(0, maxIndex)}
          step={1}
          value={index}
          aria-valuetext={`${currentLabel} de ${maxLabel}`}
          onChange={(e) => onSeek(Number(e.target.value))}
          className="studio-range flex-1 min-w-0"
        />
        <span className="font-mono text-[11px] text-muted tabular-nums shrink-0">
          {maxLabel}
        </span>
      </div>

      {subTabs && (
        <SubTabs
          ariaLabel={subTabs.ariaLabel}
          options={subTabs.options}
          value={subTabs.value}
          onChange={subTabs.onChange}
        />
      )}
    </div>
  );
}
