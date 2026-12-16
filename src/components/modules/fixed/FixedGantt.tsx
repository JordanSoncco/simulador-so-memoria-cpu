import type { FixedPartitionSchedule } from '../../../types/simulation';
import { formatDeci, getProcessColor } from '../../../utils/colors';

interface FixedGanttProps {
  parts: FixedPartitionSchedule[];
  maxDeci: number;
  currentDeci: number;
  revealedDeci?: number;
  timeLabel?: string;
  onSelectDeci: (deci: number) => void;
}

export function FixedGantt({
  parts,
  maxDeci,
  currentDeci,
  revealedDeci,
  timeLabel,
  onSelectDeci,
}: FixedGanttProps) {
  const safeMax = Math.max(1, maxDeci);
  const effectiveRevealed =
    revealedDeci !== undefined ? Math.max(0, Math.min(revealedDeci, safeMax)) : safeMax;
  const cursorPct =
    revealedDeci !== undefined
      ? (effectiveRevealed / safeMax) * 100
      : (currentDeci / safeMax) * 100;

  let minSegDeci = safeMax;
  parts.forEach((p) => {
    p.schedule.forEach((seg) => {
      const len = seg.endDeci - seg.startDeci;
      if (len > 0 && len < minSegDeci) minSegDeci = len;
    });
  });
  const minTrackPx = Math.min(1800, Math.max(420, Math.ceil((safeMax / minSegDeci) * 32)));
  const minRowPx = minTrackPx + 76;

  return (
    <div className="pt-3 border-t border-hairline space-y-2">
      <div className="flex items-center justify-between text-[11px]">
        <span className="font-bold uppercase tracking-wider text-muted">
          Línea de Tiempo por Partición
        </span>
        <span className="font-mono text-muted">
          {timeLabel ?? `t = ${formatDeci(currentDeci)}s`}
        </span>
      </div>

      <div className="overflow-x-auto studio-scroll pb-1">
        <div style={{ minWidth: `${minRowPx}px` }} className="space-y-1.5">
          {parts.map((p) => (
            <div key={p.name} className="flex items-center gap-2">
              <span className="w-16 text-[11px] font-mono text-muted shrink-0">
                {p.name} ({p.size}K)
              </span>
              <div className="relative flex-1 h-7 rounded-lg bg-subtle border border-hairline overflow-hidden">
                {p.schedule.map((seg, i) => {
                  if (seg.startDeci >= effectiveRevealed) return null;
                  const visEnd = Math.min(seg.endDeci, effectiveRevealed);
                  if (visEnd <= seg.startDeci) return null;
                  const left = (seg.startDeci / safeMax) * 100;
                  const width = ((visEnd - seg.startDeci) / safeMax) * 100;
                  return (
                    <button
                      key={`${seg.jobId}-${seg.startDeci}-${i}`}
                      type="button"
                      onClick={() => onSelectDeci(seg.startDeci)}
                      style={{
                        left: `${left}%`,
                        width: `${width}%`,
                        background: getProcessColor(seg.colorIdx),
                      }}
                      title={`T${seg.jobId} (${seg.size}K) · ${formatDeci(seg.startDeci)}s → ${formatDeci(seg.endDeci)}s · FI ${seg.fi}K (clic para ir)`}
                      className="absolute top-0 bottom-0 border-r border-white/35 text-white text-[10px] font-mono font-bold flex items-center justify-center px-0.5 whitespace-nowrap overflow-hidden hover:brightness-110 transition"
                    >
                      T{seg.jobId}
                    </button>
                  );
                })}
                <div
                  style={{ left: `${cursorPct}%` }}
                  className="absolute top-0 bottom-0 w-0.5 bg-ink shadow-[0_0_0_1px_var(--surface)] pointer-events-none"
                />
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
