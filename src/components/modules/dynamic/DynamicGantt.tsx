import { useMemo } from 'react';
import type { DynamicJobResult, DynamicSnapshot } from '../../../types/simulation';
import { formatDeci, getProcessColor } from '../../../utils/colors';

interface DynamicGanttProps {
  jobs: DynamicJobResult[];
  snapshots: DynamicSnapshot[];
  maxDeci: number;
  currentDeci: number;
  revealedDeci?: number;
  timeLabel?: string;
  onSelectDeci: (deci: number) => void;
}

type SegmentKind = 'ram' | 'wait' | 'blocked';

interface DynamicJobSegment {
  kind: SegmentKind;
  startDeci: number;
  endDeci: number;
  base: number | null;
}

export function DynamicGantt({
  jobs,
  snapshots,
  maxDeci,
  currentDeci,
  revealedDeci,
  timeLabel,
  onSelectDeci,
}: DynamicGanttProps) {
  const safeMax = Math.max(1, maxDeci);
  const effectiveRevealed =
    revealedDeci !== undefined ? Math.max(0, Math.min(revealedDeci, safeMax)) : safeMax;
  const cursorPct =
    revealedDeci !== undefined
      ? (effectiveRevealed / safeMax) * 100
      : (currentDeci / safeMax) * 100;

  const { jobRows, minTrackPx } = useMemo(() => {
    const sortedJobs = [...jobs].sort((a, b) => a.ord - b.ord);
    let minSeg = safeMax;

    const rows = sortedJobs.map((job) => {
      if (job.rejected) {
        return { job, segments: [] as DynamicJobSegment[] };
      }

      const segments: DynamicJobSegment[] = [];
      for (const snap of snapshots) {
        if (snap.tDeci >= safeMax) continue;

        const resident = snap.blocks.find((b) => b.jobId === job.id);
        let kind: SegmentKind | null = null;
        let base: number | null = null;

        if (resident) {
          kind = 'ram';
          base = resident.base;
        } else {
          const waiting = snap.wait.find((w) => w.id === job.id);
          if (waiting) {
            kind = waiting.blocked ? 'blocked' : 'wait';
          }
        }

        if (!kind) continue;

        const prev = segments[segments.length - 1];
        if (
          prev &&
          prev.endDeci === snap.tDeci &&
          prev.kind === kind &&
          prev.base === base
        ) {
          prev.endDeci = snap.tDeci + 1;
        } else {
          segments.push({
            kind,
            startDeci: snap.tDeci,
            endDeci: snap.tDeci + 1,
            base,
          });
        }
      }

      segments.forEach((s) => {
        const len = s.endDeci - s.startDeci;
        if (len > 0 && len < minSeg) minSeg = len;
      });

      return { job, segments };
    });

    const track = Math.min(1800, Math.max(520, Math.ceil((safeMax / minSeg) * 34)));
    return { jobRows: rows, minTrackPx: track };
  }, [jobs, snapshots, safeMax]);

  const minRowPx = minTrackPx + 76;

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
        <span className="font-bold uppercase tracking-wider text-muted">
          Línea de Tiempo por Trabajo (Gantt)
        </span>

        <div className="flex flex-wrap items-center gap-3 text-[10px] font-sans text-muted">
          <span className="inline-flex items-center gap-1">
            <span className="w-2.5 h-2.5 rounded-xs bg-occ inline-block" /> En RAM
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="w-2.5 h-2.5 rounded-xs bg-ink/15 border border-dashed border-muted/60 inline-block" />{' '}
            Espera
          </span>
          <span className="inline-flex items-center gap-1 text-fe font-semibold">
            <span className="w-2.5 h-2.5 rounded-xs bg-fe/25 border border-fe/60 inline-block" />{' '}
            Bloqueado FE
          </span>
          <span className="font-mono text-muted">
            {timeLabel ?? `t = ${formatDeci(currentDeci)}s`}
          </span>
        </div>
      </div>

      <div className="overflow-x-auto studio-scroll pb-1">
        <div style={{ minWidth: `${minRowPx}px` }} className="space-y-1.5">
          {jobRows.map(({ job, segments }) => (
            <div key={job.id} className="flex items-center gap-2">
              <span
                className="w-16 text-[11px] font-mono text-muted shrink-0 truncate"
                title={`Trabajo T${job.id} (${job.size}K)`}
              >
                T{job.id} ({job.size}K)
              </span>

              {job.rejected ? (
                <div className="flex-1 h-7 rounded-lg bg-fe/10 border border-fe/30 flex items-center px-2.5 text-[10px] font-mono font-semibold text-fe">
                  Rechazado (supera RAM de usuario)
                </div>
              ) : (
                <div className="relative flex-1 h-7 rounded-lg bg-subtle border border-hairline overflow-hidden">
                  {segments.map((seg, i) => {
                    if (seg.startDeci >= effectiveRevealed) return null;
                    const visEnd = Math.min(seg.endDeci, effectiveRevealed);
                    if (visEnd <= seg.startDeci) return null;
                    const left = (seg.startDeci / safeMax) * 100;
                    const width = ((visEnd - seg.startDeci) / safeMax) * 100;
                    const estPx = (width / 100) * minTrackPx;
                    const rangeLabel = `${formatDeci(seg.startDeci)}s → ${formatDeci(seg.endDeci)}s`;

                    if (seg.kind === 'ram') {
                      return (
                        <button
                          key={`${job.id}-ram-${seg.startDeci}-${i}`}
                          type="button"
                          onClick={() => onSelectDeci(seg.startDeci)}
                          style={{
                            left: `${left}%`,
                            width: `${width}%`,
                            background: getProcessColor(job.colorIdx),
                          }}
                          title={`T${job.id} (${job.size}K) en RAM @${seg.base}K · ${rangeLabel} (clic para ir)`}
                          className="absolute top-0 bottom-0 border-r border-white/35 text-white text-[10px] font-mono font-bold flex items-center justify-center px-0.5 whitespace-nowrap overflow-hidden hover:brightness-110 transition"
                        >
                          {estPx >= 72 ? `T${job.id} @${seg.base}K` : `T${job.id}`}
                        </button>
                      );
                    }

                    if (seg.kind === 'blocked') {
                      return (
                        <button
                          key={`${job.id}-blk-${seg.startDeci}-${i}`}
                          type="button"
                          onClick={() => onSelectDeci(seg.startDeci)}
                          style={{ left: `${left}%`, width: `${width}%` }}
                          title={`T${job.id} bloqueado por Fragmentación Externa · ${rangeLabel} (clic para ir)`}
                          className="absolute top-0 bottom-0 bg-fe/25 border-r border-fe/60 text-fe text-[10px] font-mono font-bold flex items-center justify-center px-0.5 whitespace-nowrap overflow-hidden hover:bg-fe/35 transition"
                        >
                          FE
                        </button>
                      );
                    }

                    return (
                      <button
                        key={`${job.id}-wait-${seg.startDeci}-${i}`}
                        type="button"
                        onClick={() => onSelectDeci(seg.startDeci)}
                        style={{ left: `${left}%`, width: `${width}%` }}
                        title={`T${job.id} en cola de espera · ${rangeLabel} (clic para ir)`}
                        className="absolute top-0 bottom-0 bg-ink/8 border-r border-dashed border-muted/45 text-muted text-[10px] font-mono flex items-center justify-center px-0.5 whitespace-nowrap overflow-hidden hover:bg-ink/15 transition"
                      >
                        …
                      </button>
                    );
                  })}

                  <div
                    style={{ left: `${cursorPct}%` }}
                    className="absolute top-0 bottom-0 w-0.5 bg-ink shadow-[0_0_0_1px_var(--surface)] pointer-events-none"
                  />
                </div>
              )}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
