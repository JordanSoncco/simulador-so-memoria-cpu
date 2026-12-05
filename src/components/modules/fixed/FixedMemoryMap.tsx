import type { FixedQueueMode, FixedSnapshot } from '../../../types/simulation';
import { formatPct, getProcessColor } from '../../../utils/colors';

interface FixedMemoryMapProps {
  osSize: number;
  totalMem: number;
  snapshot: FixedSnapshot;
  queueMode: FixedQueueMode;
  compact?: boolean;
}

export function FixedMemoryMap({
  osSize,
  totalMem,
  snapshot,
  queueMode,
  compact = false,
}: FixedMemoryMapProps) {
  const heightBudget = compact ? 165 : 250;
  const minOsH = compact ? 30 : 42;
  const minPartH = compact ? 42 : 56;

  return (
    <div className="space-y-2.5">
      <div className="rounded-xl border border-hairline overflow-hidden divide-y divide-hairline bg-surface">
        {osSize > 0 && (
          <div
            style={{ minHeight: `${Math.max(minOsH, Math.round((osSize / totalMem) * heightBudget))}px` }}
            className="hatch-so px-3 py-1.5 flex items-center justify-between text-xs"
          >
            <div className="flex items-center gap-1.5">
              <span className="font-bold text-ink">S.O.</span>
              <span className="font-mono text-[11px] text-muted">0K–{osSize}K</span>
            </div>
            <span className="font-mono text-[11px] font-semibold text-ink">
              {osSize}K ({formatPct(osSize, totalMem)}%)
            </span>
          </div>
        )}

        {snapshot.partStates.map((p) => {
          const minH = Math.max(minPartH, Math.round((p.size / totalMem) * heightBudget));
          const usedW = p.jobId !== null ? (p.jobSize / p.size) * 100 : 0;
          const fiW = p.jobId !== null ? (p.fi / p.size) * 100 : 0;

          return (
            <div key={p.name} style={{ minHeight: `${minH}px` }} className="flex flex-col">
              <div className="px-2.5 py-1 bg-subtle flex items-center justify-between text-[10px] font-mono text-muted border-b border-hairline">
                <span>
                  <strong className="text-ink">{p.name}</strong> · {p.size}K ({p.base}–{p.base + p.size}K)
                </span>
                <span className={p.jobId !== null && p.fi > 0 ? 'text-fi font-semibold' : ''}>
                  {p.jobId !== null ? `FI: ${p.fi}K` : 'LIBRE'}
                </span>
              </div>

              <div className="flex-1 flex">
                {p.jobId !== null ? (
                  <>
                    <div
                      style={{
                        width: `${usedW}%`,
                        background: getProcessColor(p.colorIdx),
                      }}
                      className="ram-bar-animate px-2 py-1.5 text-white flex items-center justify-between text-xs font-mono font-bold truncate"
                      title={`T${p.jobId}: ${p.jobSize}K de ${p.size}K`}
                    >
                      <span>T{p.jobId}</span>
                      <span className="opacity-90">{p.jobSize}K</span>
                    </div>
                    {p.fi > 0 && (
                      <div
                        style={{ width: `${fiW}%` }}
                        className="ram-bar-animate hatch-fi border-l border-fi/40 flex items-center justify-center text-[10px] font-mono font-bold text-fi px-1"
                        title={`Fragmentación interna: ${p.fi}K`}
                      >
                        {p.fi}K
                      </div>
                    )}
                  </>
                ) : (
                  <div className="w-full hatch-free flex items-center justify-center text-[11px] font-mono font-medium text-free">
                    Disponible · {p.size}K
                  </div>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* Colas de espera */}
      <div className="text-xs space-y-1">
        {queueMode === 'single' ? (
          <div className="flex items-center gap-1.5 flex-wrap">
            <span className="text-[10px] uppercase font-bold text-muted">Cola Única:</span>
            {snapshot.singleQ.length ? (
              snapshot.singleQ.map((id) => (
                <span
                  key={id}
                  className="px-1.5 py-0.5 rounded bg-subtle border border-hairline font-mono text-[11px] text-ink"
                >
                  T{id}
                </span>
              ))
            ) : (
              <span className="text-muted text-[11px]">Vacía</span>
            )}
          </div>
        ) : (
          snapshot.partStates.map((p) => (
            <div key={p.name} className="flex items-center gap-1.5 flex-wrap">
              <span className="text-[10px] font-mono font-bold text-muted w-9">{p.name}:</span>
              {p.q.length ? (
                p.q.map((id) => (
                  <span
                    key={id}
                    className="px-1.5 py-0.5 rounded bg-subtle border border-hairline font-mono text-[11px] text-ink"
                  >
                    T{id}
                  </span>
                ))
              ) : (
                <span className="text-muted text-[11px]">—</span>
              )}
            </div>
          ))
        )}
      </div>
    </div>
  );
}
