import type { CpuSegment } from '../../../types/simulation';
import { getProcessColor } from '../../../utils/colors';

interface CpuGanttProps {
  segments: CpuSegment[];
  totalTime: number;
  currentTime: number;
  activeProcId: string | null;
  readyQueue: string[];
  onSeekTime: (t: number) => void;
}

export function CpuGantt({
  segments,
  totalTime,
  currentTime,
  activeProcId,
  readyQueue,
  onSeekTime,
}: CpuGanttProps) {
  const safeTotal = Math.max(1, totalTime);
  const visible = segments
    .filter((s) => s.start < currentTime)
    .map((s) => ({ ...s, end: Math.min(s.end, currentTime) }));

  const ticks = [0, ...visible.map((s) => s.end)].filter(
    (v, i, arr) => arr.indexOf(v) === i
  );

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 text-xs bg-subtle border border-hairline rounded-xl px-3.5 py-2.5">
        <div className="flex items-center gap-2">
          <span className="text-[11px] uppercase font-bold text-muted">En CPU:</span>
          <span className="font-mono font-bold px-2.5 py-0.5 rounded-md bg-surface border border-hairline text-ink">
            {currentTime === 0 ? 'Inicio' : activeProcId ?? 'IDLE'}
          </span>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <span className="text-[11px] uppercase font-bold text-muted">Cola Listos:</span>
          {readyQueue.length ? (
            <div className="flex flex-wrap gap-1 font-mono">
              {readyQueue.map((id) => (
                <span
                  key={id}
                  className="px-2 py-0.5 rounded bg-surface border border-hairline text-ink font-semibold"
                >
                  {id}
                </span>
              ))}
            </div>
          ) : (
            <span className="text-muted">Vacía</span>
          )}
        </div>
      </div>

      <div className="overflow-x-auto studio-scroll pb-1">
        <div className="min-w-[540px]">
          <div className="relative w-full h-14 rounded-xl bg-subtle border border-hairline overflow-hidden">
            {visible.map((s, idx) => {
              const left = (s.start / safeTotal) * 100;
              const width = ((s.end - s.start) / safeTotal) * 100;
              return s.id ? (
                <button
                  key={`${s.id}-${s.start}-${idx}`}
                  type="button"
                  onClick={() => onSeekTime(s.end)}
                  style={{
                    left: `${left}%`,
                    width: `${width}%`,
                    background: getProcessColor(s.colorIdx),
                  }}
                  title={`${s.id}: t=${s.start} → ${s.end} (clic para inspeccionar t=${s.end})`}
                  className="ram-bar-animate absolute top-0 bottom-0 border-r border-white/30 text-white text-xs font-mono font-bold flex items-center justify-center truncate hover:brightness-110 transition"
                >
                  {width > 3.5 ? s.id : ''}
                </button>
              ) : (
                <div
                  key={`idle-${s.start}-${idx}`}
                  style={{ left: `${left}%`, width: `${width}%` }}
                  className="absolute top-0 bottom-0 hatch-free border-r border-hairline text-[10px] font-mono text-muted flex items-center justify-center"
                >
                  IDLE
                </div>
              );
            })}
          </div>

          <div className="relative h-5 mt-1 text-[10px] font-mono text-muted select-none">
            {ticks.map((pos) => (
              <span
                key={pos}
                style={{
                  left: `${(pos / safeTotal) * 100}%`,
                  transform:
                    pos === 0
                      ? 'translateX(0)'
                      : pos === safeTotal
                      ? 'translateX(-100%)'
                      : 'translateX(-50%)',
                }}
                className="absolute top-0"
              >
                {pos}
              </span>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
