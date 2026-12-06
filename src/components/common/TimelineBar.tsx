import { useEffect, useId, useRef } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Gauge,
  Pause,
  Play,
  RotateCcw,
  SkipBack,
  SkipForward,
} from 'lucide-react';
import { MAX_SPEED, MIN_SPEED, type PlaybackSpeed } from '../../hooks/usePlayback';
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

const SPEED_PRESETS = [0.1, 0.25, 0.5, 1, 2, 5, 10];

/** Slider 0..100 -> velocidad logarítmica 0.1x..10x (50 = 1x). */
function sliderToSpeed(pos: number): number {
  const raw = 10 ** (-1 + (pos / 100) * 2);
  if (raw >= MAX_SPEED) return MAX_SPEED;
  if (raw < 1) return Math.round(raw * 100) / 100;
  return Math.round(raw * 10) / 10;
}

function speedToSlider(sp: number): number {
  const clamped = Math.max(MIN_SPEED, Math.min(MAX_SPEED, sp));
  return Math.round(((Math.log10(clamped) + 1) / 2) * 100);
}

function formatSpeed(sp: number): string {
  return Number.isInteger(sp) ? String(sp) : String(Number(sp.toFixed(2)));
}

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
  const speedSliderRef = useRef<HTMLInputElement | null>(null);
  const speedPopId = `speed-pop-${useId().replace(/:/g, '')}`;

  const isFinished = maxIndex > 0 && index >= maxIndex && !isPlaying;

  useEffect(() => {
    const el = sliderRef.current;
    if (!el) return;
    el.style.setProperty('--attr-min', '0');
    el.style.setProperty('--attr-max', String(Math.max(1, maxIndex)));
    el.style.setProperty('--control-value', String(index));
  }, [index, maxIndex]);

  useEffect(() => {
    const el = speedSliderRef.current;
    if (!el) return;
    el.style.setProperty('--attr-min', '0');
    el.style.setProperty('--attr-max', '100');
    el.style.setProperty('--control-value', String(speedToSlider(speed)));
  }, [speed]);

  const iconBtn =
    'w-8 h-8 rounded-lg border border-hairline flex items-center justify-center text-ink hover:bg-subtle disabled:opacity-40 transition-colors';

  return (
    <div className="bg-surface border border-hairline rounded-2xl px-3.5 py-2.5 flex flex-col lg:flex-row lg:items-center gap-3 no-print">
      <div className="flex items-center gap-1.5 shrink-0 flex-wrap">
        <button
          type="button"
          onClick={() => onSeek(0)}
          disabled={index <= 0}
          aria-label="Reiniciar al inicio"
          title="Ir al inicio (Home)"
          className={iconBtn}
        >
          <SkipBack className="w-4 h-4" aria-hidden="true" />
        </button>

        <button
          type="button"
          onClick={() => onStep(-1)}
          disabled={index <= 0}
          aria-label="Paso anterior"
          title="Paso anterior (←)"
          className={iconBtn}
        >
          <ChevronLeft className="w-4 h-4" aria-hidden="true" />
        </button>

        {/* Omit aria-pressed when label switches between Reproducir, Pausar y Reiniciar */}
        <button
          type="button"
          onClick={onTogglePlay}
          title="Reproducir, pausar o reiniciar simulación (Espacio)"
          className="inline-flex items-center gap-1.5 px-3 h-8 rounded-lg bg-accent text-white text-xs font-semibold hover:opacity-95 transition-opacity"
        >
          {isPlaying ? (
            <>
              <Pause className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Pausar</span>
            </>
          ) : isFinished ? (
            <>
              <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Reiniciar</span>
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
          className={iconBtn}
        >
          <ChevronRight className="w-4 h-4" aria-hidden="true" />
        </button>

        <button
          type="button"
          onClick={() => onSeek(maxIndex)}
          disabled={index >= maxIndex}
          aria-label="Terminar simulación"
          title="Ir al final sin esperar (End)"
          className="inline-flex items-center gap-1.5 px-2 h-8 rounded-lg border border-hairline text-xs font-semibold text-ink hover:bg-subtle disabled:opacity-40 transition-colors"
        >
          <SkipForward className="w-4 h-4" aria-hidden="true" />
          <span className="hidden xl:inline">Terminar</span>
        </button>

        {/* Velocidad continua 0.1x – 10x */}
        <button
          type="button"
          aria-label={`Velocidad de reproducción: ${formatSpeed(speed)}x`}
          title="Cambiar velocidad (0.1x – 10x)"
          style={{ anchorName: `--anchor-${speedPopId}` } as React.CSSProperties}
          {...({
            commandfor: speedPopId,
            command: 'toggle-popover',
          } as Record<string, string>)}
          className="inline-flex items-center gap-1 px-2 h-8 rounded-lg border border-hairline text-[11px] font-mono font-semibold text-ink hover:bg-subtle transition-colors focus-visible:outline-2 focus-visible:outline-accent"
        >
          <Gauge className="w-3.5 h-3.5" aria-hidden="true" />
          {formatSpeed(speed)}x
        </button>

        <div
          id={speedPopId}
          popover="auto"
          style={{ positionAnchor: `--anchor-${speedPopId}` } as React.CSSProperties}
          className="studio-popover anchored-popover w-64 rounded-xl bg-surface text-ink border border-hairline shadow-xl p-3.5 space-y-3 z-50"
        >
          <div className="flex items-center justify-between text-xs">
            <span className="font-bold text-ink">Velocidad</span>
            <span className="font-mono font-bold text-accent">{formatSpeed(speed)}x</span>
          </div>
          <input
            ref={speedSliderRef}
            type="range"
            min={0}
            max={100}
            step={1}
            value={speedToSlider(speed)}
            aria-label="Velocidad de reproducción"
            aria-valuetext={`${formatSpeed(speed)}x`}
            onChange={(e) => onChangeSpeed(sliderToSpeed(Number(e.target.value)))}
            className="studio-range w-full"
          />
          <div className="flex items-center justify-between text-[10px] text-muted font-mono">
            <span>0.1x lenta</span>
            <span>10x rápida</span>
          </div>
          <div className="flex flex-wrap gap-1">
            {SPEED_PRESETS.map((sp) => (
              <button
                key={sp}
                type="button"
                onClick={() => onChangeSpeed(sp)}
                aria-pressed={speed === sp}
                className={`px-1.5 py-1 rounded text-[11px] font-mono font-semibold transition-colors ${
                  speed === sp
                    ? 'bg-accent text-white'
                    : 'border border-hairline text-muted hover:text-ink hover:bg-subtle'
                }`}
              >
                {sp}x
              </button>
            ))}
          </div>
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
        {isFinished && (
          <span className="shrink-0 inline-flex items-center px-2 py-0.5 rounded-full border border-free/40 bg-free/10 text-free text-[11px] font-semibold">
            Finalizado
          </span>
        )}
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
