import type { MemoryBlock } from '../../../types/simulation';
import { getProcessColor } from '../../../utils/colors';

interface DynamicMemoryBarProps {
  blocks: MemoryBlock[];
  totalMem: number;
  nextFitPtr?: number;
  showNextFitPtr?: boolean;
  heightClass?: string;
  onFreeBlock?: (index: number) => void;
}

export function DynamicMemoryBar({
  blocks,
  totalMem,
  nextFitPtr,
  showNextFitPtr = false,
  heightClass = 'h-20',
  onFreeBlock,
}: DynamicMemoryBarProps) {
  const safeTotal = Math.max(1, totalMem);
  const pts = [0, ...blocks.map((b) => b.base + b.size)];
  const ptrLeftPct =
    nextFitPtr !== undefined ? Math.max(0, Math.min(100, (nextFitPtr / safeTotal) * 100)) : 0;

  return (
    <div className="space-y-1.5">
      <div className="relative">
        <div
          className={`w-full ${heightClass} rounded-xl border border-hairline overflow-hidden flex bg-subtle`}
          role="img"
          aria-label="Mapa físico horizontal de memoria dinámica"
        >
          {blocks.map((b, i) => {
            const w = (b.size / safeTotal) * 100;
            if (b.status === 'free') {
              return (
                <div
                  key={`free-${b.base}-${i}`}
                  style={{ width: `${w}%` }}
                  title={`Hueco libre: ${b.size}K (${b.base}K – ${b.base + b.size}K)`}
                  className="ram-bar-animate h-full hatch-free border-r border-hairline last:border-r-0 flex flex-col items-center justify-center overflow-hidden px-1"
                >
                  {w > 5 && (
                    <span className="text-[10px] font-mono font-semibold text-free">
                      {b.size}K
                    </span>
                  )}
                </div>
              );
            }

            const isClickable = Boolean(onFreeBlock && !b.isOS);
            const commonClass = `ram-bar-animate h-full border-r border-white/25 last:border-r-0 flex flex-col items-center justify-center overflow-hidden px-1 ${
              b.isOS ? 'hatch-so text-ink' : 'text-white'
            } ${b.isNew ? 'ring-2 ring-inset ring-white/85' : ''} ${
              isClickable ? 'cursor-pointer hover:brightness-110' : ''
            }`;

            const style = b.isOS
              ? { width: `${w}%` }
              : { width: `${w}%`, background: getProcessColor(b.colorIdx) };

            if (isClickable && onFreeBlock) {
              return (
                <button
                  key={`${b.name}-${b.base}-${i}`}
                  type="button"
                  onClick={() => onFreeBlock(i)}
                  style={style}
                  title={`${b.name}: ${b.size}K (${b.base}K – ${b.base + b.size}K) — Clic para liberar`}
                  className={commonClass}
                >
                  {w > 4.5 && (
                    <>
                      <span className="text-[11px] font-mono font-bold truncate">{b.name}</span>
                      <span className="text-[9px] font-mono opacity-85">{b.size}K</span>
                    </>
                  )}
                </button>
              );
            }

            return (
              <div
                key={`${b.name}-${b.base}-${i}`}
                style={style}
                title={`${b.name}: ${b.size}K (${b.base}K – ${b.base + b.size}K)`}
                className={commonClass}
              >
                {w > 4.5 && (
                  <>
                    <span className="text-[11px] font-mono font-bold truncate">{b.name}</span>
                    <span className="text-[9px] font-mono opacity-85">{b.size}K</span>
                  </>
                )}
              </div>
            );
          })}
        </div>

        {/* Puntero Next Fit visual */}
        {showNextFitPtr && nextFitPtr !== undefined && (
          <div
            style={{ left: `${ptrLeftPct}%` }}
            title={`Puntero Siguiente Ajuste: ${nextFitPtr}K`}
            className="absolute -top-2.5 -translate-x-1/2 pointer-events-none flex flex-col items-center"
          >
            <span className="px-1 rounded bg-accent text-white font-mono text-[9px] font-bold leading-tight shadow">
              Ptr:{nextFitPtr}K
            </span>
            <span className="w-0 h-0 border-x-4 border-x-transparent border-t-4 border-t-accent" />
          </div>
        )}
      </div>

      {/* Eje de direcciones Base–Límite */}
      <div className="relative h-4 text-[10px] font-mono text-muted select-none">
        {pts.map((pos, idx) => {
          const left = (pos / safeTotal) * 100;
          const transform =
            idx === 0 ? 'translateX(0)' : idx === pts.length - 1 ? 'translateX(-100%)' : 'translateX(-50%)';
          return (
            <span key={`${pos}-${idx}`} style={{ left: `${left}%`, transform }} className="absolute top-0">
              {pos}
            </span>
          );
        })}
      </div>
    </div>
  );
}
