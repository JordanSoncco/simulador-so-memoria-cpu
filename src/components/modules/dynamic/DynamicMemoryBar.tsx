import type { MemoryBlock } from '../../../types/simulation';
import { getProcessColor } from '../../../utils/colors';

interface DynamicMemoryBarProps {
  blocks: MemoryBlock[];
  totalMem: number;
  heightClass?: string;
  onFreeBlock?: (index: number) => void;
}

export function DynamicMemoryBar({
  blocks,
  totalMem,
  heightClass = 'h-20',
  onFreeBlock,
}: DynamicMemoryBarProps) {
  const safeTotal = Math.max(1, totalMem);
  const pts = [0, ...blocks.map((b) => b.base + b.size)];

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
              const tight = w <= 6;
              return (
                <div
                  key={`free-${b.base}-${i}`}
                  style={{ width: `${w}%` }}
                  title={`Hueco libre: ${b.size}K (${b.base}K – ${b.base + b.size}K)`}
                  className="ram-bar-animate h-full hatch-free border-r border-hairline last:border-r-0 flex flex-col items-center justify-center overflow-hidden px-0.5"
                >
                  <span
                    className={`font-mono font-bold text-free whitespace-nowrap leading-none ${
                      tight ? 'text-[9px]' : 'text-[10px]'
                    }`}
                  >
                    {b.size}K
                  </span>
                </div>
              );
            }

            const isClickable = Boolean(onFreeBlock && !b.isOS);
            const tight = w <= 6;
            const ultraTight = w < 3;
            const commonClass = `ram-bar-animate h-full border-r border-white/25 last:border-r-0 flex flex-col items-center justify-center overflow-hidden px-0.5 ${
              b.isOS ? 'hatch-so text-ink' : 'text-white'
            } ${b.isNew ? 'ring-2 ring-inset ring-white/85' : ''} ${
              isClickable ? 'cursor-pointer hover:brightness-110' : ''
            }`;

            const style = b.isOS
              ? { width: `${w}%` }
              : { width: `${w}%`, background: getProcessColor(b.colorIdx) };

            const labelContent = (
              <>
                <span
                  className={`font-mono font-bold leading-tight whitespace-nowrap ${
                    tight ? 'text-[9px]' : 'text-[11px]'
                  }`}
                >
                  {b.name}
                </span>
                {!ultraTight && (
                  <span
                    className={`font-mono opacity-90 leading-none whitespace-nowrap ${
                      tight ? 'text-[8px]' : 'text-[9px]'
                    }`}
                  >
                    {b.size}K
                  </span>
                )}
              </>
            );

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
                  {labelContent}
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
                {labelContent}
              </div>
            );
          })}
        </div>
      </div>

      {/* Eje de direcciones Base–Límite (escalonado si hay marcas muy juntas) */}
      {(() => {
        let lastTopPct = -10;
        let hasStagger = false;
        const placed = pts.map((pos, idx) => {
          const left = (pos / safeTotal) * 100;
          const isStaggered = idx > 0 && idx < pts.length - 1 && left - lastTopPct < 3.8;
          if (!isStaggered) lastTopPct = left;
          else hasStagger = true;
          return { pos, left, isStaggered };
        });

        return (
          <div className={`relative ${hasStagger ? 'h-6' : 'h-4'} text-[10px] font-mono text-muted select-none`}>
            {placed.map(({ pos, left, isStaggered }, idx) => {
              const transform =
                idx === 0
                  ? 'translateX(0)'
                  : idx === pts.length - 1
                    ? 'translateX(-100%)'
                    : 'translateX(-50%)';
              return (
                <span
                  key={`${pos}-${idx}`}
                  style={{ left: `${left}%`, transform }}
                  className={`absolute ${isStaggered ? 'top-2.5 text-[9px] opacity-85' : 'top-0'}`}
                >
                  {pos}
                </span>
              );
            })}
          </div>
        );
      })()}
    </div>
  );
}
