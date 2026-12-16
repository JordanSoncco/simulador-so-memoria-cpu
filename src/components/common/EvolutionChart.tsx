import { useState } from 'react';
import { formatDeci } from '../../utils/colors';

export interface EvolutionPoint {
  tDeci: number;
  label?: string;
  occ: number;
  occPct: number;
  freeMem: number;
  freePct: number;
  fi: number;
  fiPct: number;
  fe: number;
  fePct: number;
}

interface EvolutionChartProps {
  snapshots: EvolutionPoint[];
  totalMem: number;
  unit: 'pct' | 'kb';
  onChangeUnit: (u: 'pct' | 'kb') => void;
  activeIdx: number;
  revealedIdx?: number;
  onSelect: (idx: number) => void;
  showInternalFrag?: boolean;
  title?: string;
}

export function EvolutionChart({
  snapshots,
  totalMem,
  unit,
  onChangeUnit,
  activeIdx,
  revealedIdx,
  onSelect,
  showInternalFrag = true,
  title = 'Evolución en el Tiempo',
}: EvolutionChartProps) {
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);

  if (!snapshots.length) return null;

  const maxVal = unit === 'pct' ? 100 : Math.max(1, totalMem);
  const padL = 44;
  const padR = 14;
  const padT = 14;
  const padB = 28;
  const H = 205;
  const plotH = H - padT - padB;
  const stepW = Math.max(18, Math.min(44, Math.floor(620 / snapshots.length)));
  const W = padL + padR + snapshots.length * stepW;
  const yOf = (v: number) => padT + plotH - (Math.min(v, maxVal) / maxVal) * plotH;

  const effectiveRevealed =
    revealedIdx !== undefined ? Math.min(revealedIdx, snapshots.length - 1) : snapshots.length - 1;

  const fePts = snapshots.slice(0, effectiveRevealed + 1).map((s, i) => {
    const x = padL + i * stepW + stepW / 2;
    const vFE = unit === 'pct' ? s.fePct : s.fe;
    return `${x.toFixed(1)},${yOf(vFE).toFixed(1)}`;
  });

  const inspectedRaw = hoverIdx !== null ? snapshots[hoverIdx] : snapshots[activeIdx];
  const inspectedIdx = hoverIdx !== null ? hoverIdx : activeIdx;
  const inspectedRevealed = inspectedIdx <= effectiveRevealed;
  const inspected = inspectedRevealed ? inspectedRaw : undefined;
  const inspectedLabel = hoverIdx !== null ? 'Hover' : 'Actual';
  const pointText = (s: EvolutionPoint) => (s.label ? s.label : `t=${formatDeci(s.tDeci)}s`);

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="text-xs font-bold uppercase tracking-wider text-muted">{title}</h3>
          <p className="text-[11px] text-muted">
            Haz clic en cualquier columna para saltar a ese instante
          </p>
        </div>

        <div className="flex items-center gap-2">
          {inspected && (
            <div className="hidden sm:flex items-center gap-2 px-2.5 py-1 rounded-lg bg-subtle border border-hairline text-[11px] font-mono">
              <span className="font-bold text-ink">
                {inspectedLabel} {pointText(inspected)}:
              </span>
              <span className="text-occ">
                Oc:{inspected.occ}K ({inspected.occPct.toFixed(0)}%)
              </span>
              {showInternalFrag && (
                <span className="text-fi">FI:{inspected.fi}K</span>
              )}
              <span className="text-free">Lib:{inspected.freeMem}K</span>
              <span className="text-fe">FE:{inspected.fe}K</span>
            </div>
          )}

          <div
            role="group"
            aria-label="Unidad de gráfica"
            className="inline-flex rounded-lg bg-canvas p-0.5 border border-hairline text-[11px]"
          >
            <button
              type="button"
              onClick={() => onChangeUnit('pct')}
              aria-pressed={unit === 'pct'}
              className={`px-2.5 py-0.5 rounded-md font-semibold transition-colors ${
                unit === 'pct' ? 'bg-surface text-ink shadow-xs' : 'text-muted hover:text-ink'
              }`}
            >
              %
            </button>
            <button
              type="button"
              onClick={() => onChangeUnit('kb')}
              aria-pressed={unit === 'kb'}
              className={`px-2.5 py-0.5 rounded-md font-semibold transition-colors ${
                unit === 'kb' ? 'bg-surface text-ink shadow-xs' : 'text-muted hover:text-ink'
              }`}
            >
              K
            </button>
          </div>
        </div>
      </div>

      <div className="w-full overflow-x-auto studio-scroll">
        <svg
          width="100%"
          viewBox={`0 0 ${W} ${H}`}
          className="min-w-[440px] select-none"
          role="img"
          aria-label="Gráfica temporal de ocupación, fragmentación y espacio libre"
          onMouseLeave={() => setHoverIdx(null)}
        >
          {[0, 0.25, 0.5, 0.75, 1].map((r) => {
            const v = maxVal * r;
            const y = yOf(v);
            const lbl = unit === 'pct' ? `${Math.round(v)}%` : `${Math.round(v)}K`;
            return (
              <g key={r}>
                <line
                  x1={padL}
                  y1={y}
                  x2={W - padR}
                  y2={y}
                  stroke="currentColor"
                  strokeOpacity={0.12}
                  strokeDasharray="3,3"
                />
                <text
                  x={padL - 6}
                  y={y + 3}
                  textAnchor="end"
                  fontSize="10"
                  fill="currentColor"
                  fillOpacity={0.62}
                  fontFamily="var(--font-mono)"
                >
                  {lbl}
                </text>
              </g>
            );
          })}

          {snapshots.map((s, i) => {
            const x = padL + i * stepW;
            const bw = Math.max(9, stepW - 6);
            const bx = x + (stepW - bw) / 2;

            const vOcc = unit === 'pct' ? s.occPct : s.occ;
            const vFI = unit === 'pct' ? s.fiPct : s.fi;
            const vFree = unit === 'pct' ? s.freePct : s.freeMem;

            const yOcc = yOf(vOcc);
            const hOcc = yOf(0) - yOcc;
            const yFI = yOf(vOcc + vFI);
            const hFI = yOcc - yFI;
            const yFree = yOf(vOcc + vFI + vFree);
            const hFree = yFI - yFree;

            const isSel = i === activeIdx;
            const isHover = i === hoverIdx;
            const isRevealed = i <= effectiveRevealed;
            const tickStep = snapshots.length <= 18 ? 1 : Math.ceil(snapshots.length / 14);
            const minGapToLast = Math.max(2, Math.ceil(tickStep * 0.7));
            const showTick =
              i === 0 ||
              i === snapshots.length - 1 ||
              (i % tickStep === 0 && snapshots.length - 1 - i >= minGapToLast);

            return (
              <g
                key={s.label ? `${s.label}-${i}` : s.tDeci}
                className="cursor-pointer"
                onClick={() => onSelect(i)}
                onMouseEnter={() => setHoverIdx(i)}
              >
                {(isSel || isHover) && (
                  <rect
                    x={bx - 2}
                    y={padT - 3}
                    width={bw + 4}
                    height={plotH + 6}
                    rx={4}
                    fill="currentColor"
                    fillOpacity={isSel ? 0.09 : 0.05}
                    stroke="currentColor"
                    strokeOpacity={isSel ? 0.55 : 0.25}
                    strokeWidth={1}
                  />
                )}
                {isRevealed ? (
                  <>
                    <rect
                      x={bx}
                      y={yFree}
                      width={bw}
                      height={Math.max(0, hFree)}
                      fill="var(--free)"
                      fillOpacity={0.38}
                      rx={2}
                    />
                    {showInternalFrag && hFI > 0 && (
                      <rect
                        x={bx}
                        y={yFI}
                        width={bw}
                        height={Math.max(0, hFI)}
                        fill="var(--fi)"
                        fillOpacity={0.9}
                      />
                    )}
                    <rect
                      x={bx}
                      y={yOcc}
                      width={bw}
                      height={Math.max(0, hOcc)}
                      fill="var(--occ)"
                      fillOpacity={0.9}
                    />
                  </>
                ) : (
                  <rect
                    x={bx}
                    y={padT}
                    width={bw}
                    height={plotH}
                    rx={2}
                    fill="currentColor"
                    fillOpacity={0.04}
                  />
                )}
                <title>
                  {isRevealed
                    ? `${pointText(s)} | Ocupado: ${s.occ}K (${s.occPct.toFixed(1)}%) | Libre: ${s.freeMem}K (${s.freePct.toFixed(1)}%) | FI: ${s.fi}K (${s.fiPct.toFixed(1)}%) | FE: ${s.fe}K (${s.fePct.toFixed(1)}%)`
                    : `${pointText(s)} (pendiente — clic para avanzar aquí)`}
                </title>
                {showTick && (
                  <text
                    x={bx + bw / 2}
                    y={H - 8}
                    textAnchor="middle"
                    fontSize="9.5"
                    fill="currentColor"
                    fillOpacity={isSel ? 1 : isRevealed ? 0.6 : 0.35}
                    fontWeight={isSel ? 700 : 400}
                    fontFamily="var(--font-mono)"
                  >
                    {s.label ?? formatDeci(s.tDeci)}
                  </text>
                )}
              </g>
            );
          })}

          {fePts.length >= 2 && (
            <polyline
              fill="none"
              stroke="var(--fe)"
              strokeWidth={2.2}
              strokeDasharray="4,2"
              points={fePts.join(' ')}
              pointerEvents="none"
            />
          )}
        </svg>
      </div>

      {/* Leyenda */}
      <div className="flex flex-wrap items-center gap-4 text-[11px] text-muted">
        <span className="inline-flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-xs bg-occ" /> Ocupado
        </span>
        {showInternalFrag && (
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-xs bg-fi" /> Frag. Interna
          </span>
        )}
        <span className="inline-flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-xs bg-free/45 border border-free/60" /> Libre
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="w-3.5 h-0.5 bg-fe border-t border-dashed border-fe" /> Frag. Externa
        </span>
      </div>
    </div>
  );
}
