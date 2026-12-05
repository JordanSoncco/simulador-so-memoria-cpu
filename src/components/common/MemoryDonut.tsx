import { formatPct } from '../../utils/colors';

interface MemoryDonutProps {
  total: number;
  occ: number;
  fi: number;
  free: number;
  showInternalFrag?: boolean;
}

export function MemoryDonut({
  total,
  occ,
  fi,
  free,
  showInternalFrag = true,
}: MemoryDonutProps) {
  const safeTotal = Math.max(1, total);
  const r = 34;
  const c = 2 * Math.PI * r;

  const occLen = (occ / safeTotal) * c;
  const fiLen = (fi / safeTotal) * c;
  const freeLen = Math.max(0, c - occLen - fiLen);

  return (
    <div className="flex items-center gap-4 bg-subtle border border-hairline rounded-xl px-3.5 py-2.5">
      <div className="relative w-20 h-20 shrink-0 flex items-center justify-center">
        <svg viewBox="0 0 84 84" className="w-full h-full -rotate-90" aria-hidden="true">
          <circle
            cx="42"
            cy="42"
            r={r}
            fill="none"
            stroke="var(--hairline)"
            strokeWidth="10"
          />
          <circle
            cx="42"
            cy="42"
            r={r}
            fill="none"
            stroke="var(--occ)"
            strokeWidth="10"
            strokeDasharray={`${occLen} ${c}`}
            strokeDashoffset={0}
          />
          {showInternalFrag && fiLen > 0 && (
            <circle
              cx="42"
              cy="42"
              r={r}
              fill="none"
              stroke="var(--fi)"
              strokeWidth="10"
              strokeDasharray={`${fiLen} ${c}`}
              strokeDashoffset={-occLen}
            />
          )}
          {freeLen > 0 && (
            <circle
              cx="42"
              cy="42"
              r={r}
              fill="none"
              stroke="var(--free)"
              strokeOpacity={0.45}
              strokeWidth="10"
              strokeDasharray={`${freeLen} ${c}`}
              strokeDashoffset={-(occLen + fiLen)}
            />
          )}
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center leading-none">
          <span className="font-mono text-xs font-extrabold text-ink">
            {formatPct(occ, safeTotal)}%
          </span>
          <span className="text-[9px] text-muted uppercase mt-0.5">Uso</span>
        </div>
      </div>

      <div className="flex-1 min-w-0 space-y-1 text-xs font-mono">
        <div className="flex items-center justify-between gap-2">
          <span className="flex items-center gap-1.5 font-sans text-muted">
            <span className="w-2 h-2 rounded-full bg-occ" /> Ocupado
          </span>
          <span className="font-semibold text-ink">
            {occ}K ({formatPct(occ, safeTotal)}%)
          </span>
        </div>
        {showInternalFrag && (
          <div className="flex items-center justify-between gap-2">
            <span className="flex items-center gap-1.5 font-sans text-muted">
              <span className="w-2 h-2 rounded-full bg-fi" /> Frag. Int.
            </span>
            <span className="font-semibold text-fi">
              {fi}K ({formatPct(fi, safeTotal)}%)
            </span>
          </div>
        )}
        <div className="flex items-center justify-between gap-2">
          <span className="flex items-center gap-1.5 font-sans text-muted">
            <span className="w-2 h-2 rounded-full bg-free/60" /> Libre
          </span>
          <span className="font-semibold text-free">
            {free}K ({formatPct(free, safeTotal)}%)
          </span>
        </div>
      </div>
    </div>
  );
}
