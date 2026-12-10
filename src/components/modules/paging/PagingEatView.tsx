import { useEffect, useMemo, useState } from 'react';
import { Activity, Gauge } from 'lucide-react';
import { PAGING_EAT_PRESETS } from '../../../data/presets';
import { calculateEat } from '../../../engines/pagingEngine';
import type { EatLevels, EatResult } from '../../../types/simulation';
import { downloadCsv } from '../../../utils/csv';
import { ResponsiveTable } from '../../common/ResponsiveTable';
import { KpiStrip, type KpiCardData } from '../../layout/KpiStrip';

interface PagingEatViewProps {
  active: boolean;
  presentationMode: boolean;
  onNotify: (msg: string) => void;
  registerCsv: (fn: () => void) => void;
}

function formatSci(val: number | null): string {
  if (val === null || !Number.isFinite(val)) return 'No factible';
  if (val === 0) return '0';
  if (val >= 0.01) return val.toFixed(4);
  return val.toExponential(2);
}

function formatNs(ns: number): string {
  if (!Number.isFinite(ns)) return '—';
  if (ns >= 1_000_000) return `${(ns / 1_000_000).toFixed(3)} ms`;
  if (ns >= 10_000) return `${ns.toFixed(0)} ns`;
  return `${ns.toFixed(2)} ns`;
}

function EatCurvesSvg({
  res,
  hitRatePct,
  faultRate,
  targetEatNs,
  levels,
}: {
  res: EatResult;
  hitRatePct: number;
  faultRate: number;
  targetEatNs: number;
  levels: EatLevels;
}) {
  // Chart 1: EAT_RAM vs h%
  const w = 360;
  const h = 190;
  const padL = 42;
  const padR = 16;
  const padT = 18;
  const padB = 30;
  const plotW = w - padL - padR;
  const plotH = h - padT - padB;

  const maxEatHit = Math.max(res.level2.missTimeNs, targetEatNs, 100) * 1.08;
  const minEatHit = Math.max(0, res.level1.hitTimeNs * 0.75);
  const yHit = (val: number) =>
    padT + plotH - ((val - minEatHit) / Math.max(1, maxEatHit - minEatHit)) * plotH;
  const xHit = (hp: number) => padL + (hp / 100) * plotW;

  const line1Hit = res.hitCurve
    .map((pt, i) => `${i === 0 ? 'M' : 'L'} ${xHit(pt.hPct).toFixed(1)} ${yHit(pt.eat1).toFixed(1)}`)
    .join(' ');
  const line2Hit = res.hitCurve
    .map((pt, i) => `${i === 0 ? 'M' : 'L'} ${xHit(pt.hPct).toFixed(1)} ${yHit(pt.eat2).toFixed(1)}`)
    .join(' ');

  // Chart 2: EAT_total vs log10(p) from -8 to -3
  const maxLogY = Math.log10(Math.max(100, res.faultCurve[res.faultCurve.length - 1]?.eat2 ?? 10000));
  const minLogY = Math.log10(Math.max(10, res.level1.hitTimeNs));
  const xFault = (exp: number) => padL + ((exp - -8) / 5) * plotW;
  const yFault = (eatVal: number) => {
    const lv = Math.log10(Math.max(1, eatVal));
    return padT + plotH - ((lv - minLogY) / Math.max(0.5, maxLogY - minLogY)) * plotH;
  };

  const line1Fault = res.faultCurve
    .map((pt, i) => `${i === 0 ? 'M' : 'L'} ${xFault(pt.exp).toFixed(1)} ${yFault(pt.eat1).toFixed(1)}`)
    .join(' ');
  const line2Fault = res.faultCurve
    .map((pt, i) => `${i === 0 ? 'M' : 'L'} ${xFault(pt.exp).toFixed(1)} ${yFault(pt.eat2).toFixed(1)}`)
    .join(' ');

  const clampedExp = faultRate > 0 ? Math.max(-8, Math.min(-3, Math.log10(faultRate))) : null;

  return (
    <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
      {/* Gráfica 1 */}
      <div className="bg-subtle/50 border border-hairline rounded-xl p-3 space-y-2">
        <div className="flex items-center justify-between text-xs">
          <span className="font-bold text-ink">EAT RAM (ns) vs Tasa de Aciertos TLB (h%)</span>
          <span className="text-[11px] font-mono text-muted">1 Nivel vs 2 Niveles</span>
        </div>

        <svg viewBox={`0 0 ${w} ${h}`} className="w-full h-auto" role="img" aria-label="Gráfica EAT RAM frente a aciertos TLB">
          {[0, 25, 50, 75, 100].map((tick) => (
            <g key={tick}>
              <line
                x1={xHit(tick)}
                y1={padT}
                x2={xHit(tick)}
                y2={padT + plotH}
                stroke="var(--hairline)"
                strokeWidth="1"
              />
              <text x={xHit(tick)} y={h - 10} textAnchor="middle" fill="var(--muted)" fontSize="9.5" fontFamily="monospace">
                {tick}%
              </text>
            </g>
          ))}

          {/* Objetivo */}
          {targetEatNs >= minEatHit && targetEatNs <= maxEatHit && (
            <>
              <line
                x1={padL}
                y1={yHit(targetEatNs)}
                x2={padL + plotW}
                y2={yHit(targetEatNs)}
                stroke="var(--fe)"
                strokeDasharray="4 3"
                strokeWidth="1.4"
              />
              <text x={padL + 4} y={yHit(targetEatNs) - 4} fill="var(--fe)" fontSize="9.5" fontFamily="monospace">
                Obj: {targetEatNs} ns
              </text>
            </>
          )}

          {/* Ejes */}
          <line x1={padL} y1={padT} x2={padL} y2={padT + plotH} stroke="var(--muted)" strokeWidth="1.2" />
          <line x1={padL} y1={padT + plotH} x2={padL + plotW} y2={padT + plotH} stroke="var(--muted)" strokeWidth="1.2" />

          {/* Etiquetas Y */}
          <text x={padL - 5} y={padT + 6} textAnchor="end" fill="var(--muted)" fontSize="9" fontFamily="monospace">
            {Math.round(maxEatHit)}
          </text>
          <text x={padL - 5} y={padT + plotH} textAnchor="end" fill="var(--muted)" fontSize="9" fontFamily="monospace">
            {Math.round(minEatHit)}
          </text>

          {/* Curvas */}
          <path d={line1Hit} fill="none" stroke="var(--occ)" strokeWidth={levels === 1 ? 2.6 : 1.6} />
          <path d={line2Hit} fill="none" stroke="var(--fi)" strokeWidth={levels === 2 ? 2.6 : 1.6} />

          {/* Punto actual */}
          <circle
            cx={xHit(hitRatePct)}
            cy={yHit(res.active.eatRamNs)}
            r="4.5"
            fill={levels === 1 ? 'var(--occ)' : 'var(--fi)'}
            stroke="var(--surface)"
            strokeWidth="1.5"
          />
        </svg>

        <div className="flex items-center gap-4 text-[11px] font-mono text-muted">
          <span className="inline-flex items-center gap-1.5">
            <span className="w-3 h-0.5 bg-occ inline-block" /> 1 Nivel
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-3 h-0.5 bg-fi inline-block" /> 2 Niveles
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-3 h-0.5 border-b border-dashed border-fe inline-block" /> Objetivo
          </span>
        </div>
      </div>

      {/* Gráfica 2 */}
      <div className="bg-subtle/50 border border-hairline rounded-xl p-3 space-y-2">
        <div className="flex items-center justify-between text-xs">
          <span className="font-bold text-ink">Impacto de Fallos de Página (EAT vs p)</span>
          <span className="text-[11px] font-mono text-muted">Escala logarítmica</span>
        </div>

        <svg viewBox={`0 0 ${w} ${h}`} className="w-full h-auto" role="img" aria-label="Gráfica logarítmica de EAT frente a tasa de fallos p">
          {[-8, -7, -6, -5, -4, -3].map((exp) => (
            <g key={exp}>
              <line
                x1={xFault(exp)}
                y1={padT}
                x2={xFault(exp)}
                y2={padT + plotH}
                stroke="var(--hairline)"
                strokeWidth="1"
              />
              <text x={xFault(exp)} y={h - 10} textAnchor="middle" fill="var(--muted)" fontSize="9.5" fontFamily="monospace">
                10^{exp}
              </text>
            </g>
          ))}

          <line x1={padL} y1={padT} x2={padL} y2={padT + plotH} stroke="var(--muted)" strokeWidth="1.2" />
          <line x1={padL} y1={padT + plotH} x2={padL + plotW} y2={padT + plotH} stroke="var(--muted)" strokeWidth="1.2" />

          <text x={padL - 5} y={padT + 6} textAnchor="end" fill="var(--muted)" fontSize="9" fontFamily="monospace">
            10^{Math.round(maxLogY)}
          </text>
          <text x={padL - 5} y={padT + plotH} textAnchor="end" fill="var(--muted)" fontSize="9" fontFamily="monospace">
            10^{Math.round(minLogY)}
          </text>

          <path d={line1Fault} fill="none" stroke="var(--occ)" strokeWidth={levels === 1 ? 2.5 : 1.6} />
          <path d={line2Fault} fill="none" stroke="var(--fi)" strokeWidth={levels === 2 ? 2.5 : 1.6} strokeDasharray="3 2" />

          {clampedExp !== null && (
            <circle
              cx={xFault(clampedExp)}
              cy={yFault(res.active.eatTotalNs)}
              r="4.5"
              fill="var(--accent)"
              stroke="var(--surface)"
              strokeWidth="1.5"
            />
          )}
        </svg>

        <div className="text-[11px] text-muted">
          Incluso tasas diminutas (<span className="font-mono">p = 10⁻⁵</span>) multiplican el tiempo efectivo por la latencia en milisegundos del disco.
        </div>
      </div>
    </div>
  );
}

export function PagingEatView({
  active,
  presentationMode,
  onNotify,
  registerCsv,
}: PagingEatViewProps) {
  const initial = PAGING_EAT_PRESETS.taller3;
  const [activePreset, setActivePreset] = useState<'taller3' | 'taller4' | null>('taller3');
  const [levels, setLevels] = useState<EatLevels>(initial.levels);
  const [memNs, setMemNs] = useState(initial.memNs);
  const [tlbNs, setTlbNs] = useState(initial.tlbNs);
  const [hitRatePct, setHitRatePct] = useState(initial.hitRatePct);
  const [faultMs, setFaultMs] = useState(initial.faultMs);
  const [faultRate, setFaultRate] = useState(initial.faultRate);
  const [targetEatNs, setTargetEatNs] = useState(initial.targetEatNs);
  const [targetDemandEatNs, setTargetDemandEatNs] = useState(initial.targetDemandEatNs);

  const res = useMemo(
    () =>
      calculateEat({
        levels,
        memNs,
        tlbNs,
        hitRatePct,
        faultMs,
        faultRate,
        targetEatNs,
        targetDemandEatNs,
      }),
    [levels, memNs, tlbNs, hitRatePct, faultMs, faultRate, targetEatNs, targetDemandEatNs]
  );

  useEffect(() => {
    if (!active) return;
    registerCsv(() => {
      const lines = [
        'Niveles,t_mem_ns,t_TLB_ns,h_pct,t_hit_ns,t_miss_ns,EAT_RAM_ns,t_fallo_ms,p,EAT_total_ns,h_min_pct,p_max',
        ...[res.level1, res.level2].map((r) =>
          [
            r.levels,
            memNs,
            tlbNs,
            hitRatePct,
            r.hitTimeNs.toFixed(2),
            r.missTimeNs.toFixed(2),
            r.eatRamNs.toFixed(4),
            faultMs,
            faultRate,
            r.eatTotalNs.toFixed(4),
            r.minHitRatePct !== null ? r.minHitRatePct.toFixed(3) : 'N/A',
            r.maxFaultRate !== null ? r.maxFaultRate.toExponential(4) : 'N/A',
          ].join(',')
        ),
      ];
      downloadCsv('paginacion_eat_rendimiento.csv', lines);
      onNotify('Análisis de rendimiento EAT exportado a CSV');
    });
  }, [active, registerCsv, res, memNs, tlbNs, hitRatePct, faultMs, faultRate, onNotify]);

  const applyPreset = (key: 'taller3' | 'taller4') => {
    const p = PAGING_EAT_PRESETS[key];
    setActivePreset(key);
    setLevels(p.levels);
    setMemNs(p.memNs);
    setTlbNs(p.tlbNs);
    setHitRatePct(p.hitRatePct);
    setFaultMs(p.faultMs);
    setFaultRate(p.faultRate);
    setTargetEatNs(p.targetEatNs);
    setTargetDemandEatNs(p.targetDemandEatNs);
    onNotify(`Escenario "${p.label}" cargado`);
  };

  const kpis: KpiCardData[] = [
    {
      id: 'eat-ram',
      label: 'EAT Sin Fallos',
      main: `${res.active.eatRamNs.toFixed(2)} ns`,
      sub: `Hit ${res.active.hitTimeNs} ns · Miss ${res.active.missTimeNs} ns`,
      accent: 'occ',
      formulaKey: 'eat',
    },
    {
      id: 'eat-total',
      label: 'EAT Con Demanda',
      main: formatNs(res.active.eatTotalNs),
      sub: `${res.active.slowdownFactor.toFixed(2)}× vs RAM (${memNs} ns)`,
      accent: res.active.eatTotalNs > targetDemandEatNs ? 'fi' : 'free',
      formulaKey: 'eat',
    },
    {
      id: 'eat-hmin',
      label: `h mín (EAT < ${targetEatNs} ns)`,
      main:
        res.active.minHitFeasible && res.active.minHitRatePct !== null
          ? `${res.active.minHitRatePct.toFixed(2)}%`
          : 'Imposible',
      sub:
        res.active.minHitFeasible && res.active.minHitRatePct !== null
          ? `Para ${levels} nivel${levels > 1 ? 'es' : ''} sin fallos`
          : `t_hit (${res.active.hitTimeNs} ns) ≥ objetivo`,
      accent: 'neutral',
    },
    {
      id: 'eat-pmax',
      label: `p máx (< ${targetDemandEatNs} ns)`,
      main: formatSci(res.active.maxFaultRate),
      sub:
        res.active.maxFaultFeasible && res.active.maxFaultOneIn !== null
          ? `1 / ${Math.round(res.active.maxFaultOneIn).toLocaleString()}`
          : 'EAT_RAM ≥ obj.',
      accent: 'fe',
    },
  ];

  const oneInN = faultRate > 0 ? Math.round(1 / faultRate) : 0;

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
        {!presentationMode && (
          <aside className="lg:col-span-4 xl:col-span-3 space-y-4">
            <section className="bg-surface border border-hairline rounded-2xl p-4 space-y-3.5 shadow-[0_1px_2px_rgb(0_0_0/0.03)]">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-bold uppercase tracking-wider text-muted">
                  Talleres EAT (Págs. 19–20)
                </span>
              </div>

              <div className="grid grid-cols-2 gap-1.5">
                {(['taller3', 'taller4'] as const).map((key) => {
                  const p = PAGING_EAT_PRESETS[key];
                  return (
                    <button
                      key={key}
                      type="button"
                      onClick={() => applyPreset(key)}
                      className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold border transition-colors ${
                        activePreset === key
                          ? 'bg-accent text-white border-accent'
                          : 'bg-subtle text-ink border-hairline hover:border-accent/50'
                      }`}
                    >
                      {p.label}
                    </button>
                  );
                })}
              </div>

              {activePreset && (
                <p className="text-[11px] text-muted leading-relaxed bg-subtle/70 border border-hairline rounded-xl px-2.5 py-2">
                  {PAGING_EAT_PRESETS[activePreset].description}
                </p>
              )}

              {/* Selector de niveles */}
              <div className="space-y-1">
                <span className="text-[11px] font-semibold text-muted block">
                  Niveles de Tabla de Páginas (N)
                </span>
                <div className="grid grid-cols-2 gap-1.5">
                  {([1, 2] as const).map((lv) => (
                    <button
                      key={lv}
                      type="button"
                      onClick={() => {
                        setActivePreset(null);
                        setLevels(lv);
                      }}
                      className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold border transition-colors ${
                        levels === lv
                          ? 'bg-accent text-white border-accent'
                          : 'bg-canvas text-ink border-hairline hover:bg-subtle'
                      }`}
                    >
                      {lv} Nivel{lv > 1 ? 'es' : ''}
                    </button>
                  ))}
                </div>
              </div>

              {/* Parámetros numéricos */}
              <div className="grid grid-cols-2 gap-2.5">
                <label className="space-y-1 text-xs">
                  <span className="text-[11px] font-semibold text-muted block">Acceso RAM (ns)</span>
                  <input
                    type="number"
                    min={1}
                    max={1000}
                    value={memNs}
                    onChange={(e) => {
                      setActivePreset(null);
                      setMemNs(Math.max(1, Number(e.target.value) || 1));
                    }}
                    className="no-spinner w-full px-2.5 py-1.5 rounded-lg bg-canvas border border-hairline font-mono text-xs text-ink"
                  />
                </label>

                <label className="space-y-1 text-xs">
                  <span className="text-[11px] font-semibold text-muted block">Acceso TLB (ns)</span>
                  <input
                    type="number"
                    min={0}
                    max={200}
                    value={tlbNs}
                    onChange={(e) => {
                      setActivePreset(null);
                      setTlbNs(Math.max(0, Number(e.target.value) || 0));
                    }}
                    className="no-spinner w-full px-2.5 py-1.5 rounded-lg bg-canvas border border-hairline font-mono text-xs text-ink"
                  />
                </label>
              </div>

              {/* Slider Tasa de aciertos TLB h */}
              <div className="space-y-1">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-[11px] font-semibold text-muted">Aciertos TLB (h)</span>
                  <span className="font-mono font-bold text-accent">{hitRatePct.toFixed(1)}%</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={100}
                  step={0.5}
                  value={hitRatePct}
                  aria-label="Porcentaje de aciertos TLB"
                  style={{ '--control-value': hitRatePct } as React.CSSProperties}
                  onChange={(e) => {
                    setActivePreset(null);
                    setHitRatePct(Number(e.target.value));
                  }}
                  className="studio-range"
                />
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <label className="space-y-1 text-xs">
                  <span className="text-[11px] font-semibold text-muted block">Disco / Fallo (ms)</span>
                  <input
                    type="number"
                    min={0.1}
                    max={200}
                    step={0.5}
                    value={faultMs}
                    onChange={(e) => {
                      setActivePreset(null);
                      setFaultMs(Math.max(0.1, Number(e.target.value) || 0.1));
                    }}
                    className="no-spinner w-full px-2.5 py-1.5 rounded-lg bg-canvas border border-hairline font-mono text-xs text-ink"
                  />
                </label>

                <label className="space-y-1 text-xs">
                  <span className="text-[11px] font-semibold text-muted block">Tasa fallos (p)</span>
                  <input
                    type="number"
                    min={0}
                    max={1}
                    step={0.0000001}
                    value={faultRate}
                    onChange={(e) => {
                      setActivePreset(null);
                      setFaultRate(Math.max(0, Math.min(1, Number(e.target.value) || 0)));
                    }}
                    className="no-spinner w-full px-2.5 py-1.5 rounded-lg bg-canvas border border-hairline font-mono text-xs text-ink"
                  />
                </label>
              </div>

              <div className="space-y-1">
                <div className="flex items-center justify-between text-[11px] text-muted">
                  <span>Atajos tasa p:</span>
                  <span className="font-mono">
                    {faultRate === 0 ? 'Sin fallos' : `≈ 1 en ${oneInN.toLocaleString()}`}
                  </span>
                </div>
                <div className="flex flex-wrap gap-1">
                  {[
                    { label: '0', v: 0 },
                    { label: '10⁻⁷', v: 1e-7 },
                    { label: '10⁻⁶', v: 1e-6 },
                    { label: '10⁻⁵', v: 1e-5 },
                    { label: '10⁻⁴', v: 1e-4 },
                  ].map((item) => (
                    <button
                      key={item.label}
                      type="button"
                      onClick={() => {
                        setActivePreset(null);
                        setFaultRate(item.v);
                      }}
                      className={`px-2 py-1 rounded-md font-mono text-[11px] border ${
                        Math.abs(faultRate - item.v) < 1e-9
                          ? 'bg-accent text-white border-accent'
                          : 'bg-canvas text-ink border-hairline hover:bg-subtle'
                      }`}
                    >
                      {item.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Objetivos para despejes inversos */}
              <div className="grid grid-cols-2 gap-2.5 pt-1 border-t border-hairline">
                <label className="space-y-1 text-xs">
                  <span className="text-[11px] font-semibold text-muted block">Obj. sin fallos (ns)</span>
                  <input
                    type="number"
                    min={1}
                    max={1000}
                    value={targetEatNs}
                    onChange={(e) => setTargetEatNs(Math.max(1, Number(e.target.value) || 100))}
                    className="no-spinner w-full px-2.5 py-1.5 rounded-lg bg-canvas border border-hairline font-mono text-xs text-ink"
                  />
                </label>
                <label className="space-y-1 text-xs">
                  <span className="text-[11px] font-semibold text-muted block">Obj. demanda (ns)</span>
                  <input
                    type="number"
                    min={1}
                    max={5000}
                    value={targetDemandEatNs}
                    onChange={(e) =>
                      setTargetDemandEatNs(Math.max(1, Number(e.target.value) || 100))
                    }
                    className="no-spinner w-full px-2.5 py-1.5 rounded-lg bg-canvas border border-hairline font-mono text-xs text-ink"
                  />
                </label>
              </div>
            </section>
          </aside>
        )}

        <div
          className={
            presentationMode ? 'lg:col-span-12 space-y-4' : 'lg:col-span-8 xl:col-span-9 space-y-4'
          }
        >
          <KpiStrip items={kpis} columns={4} />

          {/* Fórmulas Paso a Paso */}
          <section className="bg-surface border border-hairline rounded-2xl p-4 space-y-3">
            <h2 className="text-sm font-bold text-ink flex items-center gap-1.5">
              <Gauge className="w-4 h-4 text-accent" aria-hidden="true" />
              Desarrollo Matemático Paso a Paso ({levels} Nivel{levels > 1 ? 'es' : ''})
            </h2>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs font-mono">
              <div className="p-3 rounded-xl bg-subtle border border-hairline space-y-1">
                <div className="font-sans text-[11px] font-bold uppercase tracking-wider text-muted">
                  1. Tiempos base TLB Hit / Miss
                </div>
                <div className="text-ink">
                  t_hit = {tlbNs} + {memNs} = <strong>{res.active.hitTimeNs} ns</strong>
                </div>
                <div className="text-ink">
                  t_miss ({levels} niv.) = {tlbNs} + ({levels} + 1)×{memNs} ={' '}
                  <strong>{res.active.missTimeNs} ns</strong>
                </div>
              </div>

              <div className="p-3 rounded-xl bg-subtle border border-hairline space-y-1">
                <div className="font-sans text-[11px] font-bold uppercase tracking-wider text-muted">
                  2. EAT sin fallos de página (EAT_RAM)
                </div>
                <div className="text-ink">
                  ({(hitRatePct / 100).toFixed(3)})×{res.active.hitTimeNs} + (
                  {(1 - hitRatePct / 100).toFixed(3)})×{res.active.missTimeNs}
                </div>
                <div className="text-accent font-bold">
                  EAT_RAM = {res.active.eatRamNs.toFixed(2)} ns
                </div>
              </div>

              <div className="p-3 rounded-xl bg-subtle border border-hairline space-y-1">
                <div className="font-sans text-[11px] font-bold uppercase tracking-wider text-muted">
                  3. EAT con paginación por demanda (p = {formatSci(faultRate)})
                </div>
                <div className="text-ink">
                  (1 − p)×{res.active.eatRamNs.toFixed(2)} + p×{(faultMs * 1_000_000).toLocaleString()} ns
                </div>
                <div className="text-accent font-bold">
                  EAT_total = {res.active.eatTotalNs.toFixed(2)} ns ({formatNs(res.active.eatTotalNs)})
                </div>
              </div>

              <div className="p-3 rounded-xl bg-subtle border border-hairline space-y-1">
                <div className="font-sans text-[11px] font-bold uppercase tracking-wider text-muted">
                  4. Despejes inversos automáticos
                </div>
                <div className="text-ink">
                  Para EAT_RAM &lt; {targetEatNs} ns: h &gt;{' '}
                  <strong className="text-free">
                    {res.active.minHitRatePct !== null
                      ? `${res.active.minHitRatePct.toFixed(2)}%`
                      : 'Imposible'}
                  </strong>
                </div>
                <div className="text-ink">
                  Para EAT_total &lt; {targetDemandEatNs} ns: p &lt;{' '}
                  <strong className="text-fe">{formatSci(res.active.maxFaultRate)}</strong>
                </div>
              </div>
            </div>
          </section>

          {/* Gráficas SVG */}
          <section className="bg-surface border border-hairline rounded-2xl p-4 space-y-3">
            <h3 className="text-xs font-bold uppercase tracking-wider text-muted flex items-center gap-1.5">
              <Activity className="w-3.5 h-3.5 text-accent" aria-hidden="true" />
              Curvas de Sensibilidad (1 Nivel vs 2 Niveles)
            </h3>
            <EatCurvesSvg
              res={res}
              hitRatePct={hitRatePct}
              faultRate={faultRate}
              targetEatNs={targetEatNs}
              levels={levels}
            />
          </section>

          {/* Comparativa 1 nivel vs 2 niveles */}
          <section className="bg-surface border border-hairline rounded-2xl p-4 space-y-3">
            <h3 className="text-xs font-bold uppercase tracking-wider text-muted">
              Comparativa Directa: 1 Nivel vs 2 Niveles (mismos tiempos)
            </h3>
            <ResponsiveTable caption="Comparación de tiempos y umbrales entre 1 y 2 niveles de paginación">
              <thead>
                <tr className="text-[11px] text-muted border-b border-hairline">
                  <th className="py-2 pr-3">Esquema</th>
                  <th className="py-2 px-3">t_hit</th>
                  <th className="py-2 px-3">t_miss</th>
                  <th className="py-2 px-3">EAT_RAM</th>
                  <th className="py-2 px-3">EAT_total</th>
                  <th className="py-2 px-3">h mín (&lt;{targetEatNs} ns)</th>
                  <th className="py-2 pl-3">p máx (&lt;{targetDemandEatNs} ns)</th>
                </tr>
              </thead>
              <tbody>
                {[res.level1, res.level2].map((row) => (
                  <tr
                    key={row.levels}
                    className={`border-b border-hairline/60 ${
                      row.levels === levels ? 'bg-subtle/80 font-bold' : ''
                    }`}
                  >
                    <th scope="row" className="py-2 pr-3 text-ink">
                      {row.levels} Nivel{row.levels > 1 ? 'es' : ''}{' '}
                      {row.levels === levels ? '(Activo)' : ''}
                    </th>
                    <td data-label="t_hit" className="py-2 px-3">
                      {row.hitTimeNs} ns
                    </td>
                    <td data-label="t_miss" className="py-2 px-3">
                      {row.missTimeNs} ns
                    </td>
                    <td data-label="EAT_RAM" className="py-2 px-3 text-occ">
                      {row.eatRamNs.toFixed(2)} ns
                    </td>
                    <td data-label="EAT_total" className="py-2 px-3 text-accent">
                      {row.eatTotalNs.toFixed(2)} ns
                    </td>
                    <td data-label="h mín" className="py-2 px-3 text-free">
                      {row.minHitRatePct !== null ? `${row.minHitRatePct.toFixed(2)}%` : 'No factible'}
                    </td>
                    <td data-label="p máx" className="py-2 pl-3 text-fe">
                      {formatSci(row.maxFaultRate)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </ResponsiveTable>
          </section>
        </div>
      </div>
    </div>
  );
}
