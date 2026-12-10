import { useEffect, useId, useMemo, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Cpu,
  FastForward,
  Plus,
  RotateCcw,
} from 'lucide-react';
import { PAGING_MMU_PRESETS } from '../../../data/presets';
import { simulateMmuTrace } from '../../../engines/pagingEngine';
import type {
  AddressTranslationStep,
  DemandMode,
  PageTableRow,
  TlbPolicy,
} from '../../../types/simulation';
import { downloadCsv } from '../../../utils/csv';
import { ResponsiveTable } from '../../common/ResponsiveTable';
import { KpiStrip, type KpiCardData } from '../../layout/KpiStrip';

interface PagingMmuTlbViewProps {
  active: boolean;
  presentationMode: boolean;
  onNotify: (msg: string) => void;
  registerCsv: (fn: () => void) => void;
}

const PRESET_KEYS = ['act0', 'act4', 'taller1', 'taller2'] as const;

function parseAddressList(text: string): number[] {
  return text
    .split(/[\s,;]+/)
    .map((s) => s.trim())
    .filter(Boolean)
    .map((s) => Number(s))
    .filter((n) => Number.isFinite(n))
    .map((n) => Math.trunc(n));
}

function toBinaryPadded(value: number, bits: number): string {
  if (value < 0) return '—';
  const b = value.toString(2);
  return b.length >= bits ? b : '0'.repeat(bits - b.length) + b;
}

function MmuCircuitSvg({
  step,
  tlbEnabled,
}: {
  step: AddressTranslationStep | null;
  tlbEnabled: boolean;
}) {
  const isOk = step?.status === 'ok';
  const isHit = Boolean(step?.tlbHit && isOk);
  const isMissOk = Boolean(!step?.tlbHit && isOk);
  const isFault = step?.status === 'page_fault' || step?.status === 'no_free_frame';
  const isOor = step?.status === 'out_of_range';

  const hitColor = 'var(--free)';
  const missColor = 'var(--accent)';
  const faultColor = 'var(--fi)';
  const idleStroke = 'var(--hairline)';

  return (
    <div className="bg-subtle/50 border border-hairline rounded-xl p-3 overflow-x-auto studio-scroll">
      <svg
        viewBox="0 0 760 225"
        className="w-full min-w-[560px] h-auto select-none"
        role="img"
        aria-label="Diagrama del circuito MMU y TLB para traducción de dirección lógica a física"
      >
        <defs>
          <marker
            id="arrow-neutral"
            viewBox="0 0 10 10"
            refX="8"
            refY="5"
            markerWidth="6"
            markerHeight="6"
            orient="auto-start-reverse"
          >
            <path d="M 0 1 L 10 5 L 0 9 z" fill="var(--muted)" />
          </marker>
          <marker
            id="arrow-active"
            viewBox="0 0 10 10"
            refX="8"
            refY="5"
            markerWidth="6"
            markerHeight="6"
            orient="auto-start-reverse"
          >
            <path d="M 0 1 L 10 5 L 0 9 z" fill={isHit ? hitColor : isFault || isOor ? faultColor : missColor} />
          </marker>
        </defs>

        {/* CPU */}
        <rect
          x="14"
          y="36"
          width="76"
          height="46"
          rx="10"
          fill="var(--surface)"
          stroke={step ? (isOor ? faultColor : missColor) : idleStroke}
          strokeWidth={step ? 2.2 : 1.4}
        />
        <text x="52" y="56" textAnchor="middle" fill="var(--ink)" fontSize="12" fontWeight="700">
          CPU
        </text>
        <text x="52" y="72" textAnchor="middle" fill="var(--muted)" fontSize="10" fontFamily="monospace">
          {step ? `L=${step.rawLogical}` : 'Lógica'}
        </text>

        {/* Línea CPU -> (p, d) */}
        <line
          x1="90"
          y1="59"
          x2="124"
          y2="59"
          stroke={step ? (isOor ? faultColor : missColor) : 'var(--muted)'}
          strokeWidth={step ? 2.2 : 1.4}
          markerEnd={step ? 'url(#arrow-active)' : 'url(#arrow-neutral)'}
        />

        {/* Dirección Lógica (p | d) */}
        <rect
          x="128"
          y="36"
          width="66"
          height="46"
          rx="8"
          fill="var(--surface)"
          stroke={step ? (isOor ? faultColor : missColor) : idleStroke}
          strokeWidth={step ? 2 : 1.4}
        />
        <text x="161" y="54" textAnchor="middle" fill="var(--muted)" fontSize="10">
          Página (p)
        </text>
        <text x="161" y="72" textAnchor="middle" fill="var(--ink)" fontSize="12" fontWeight="700" fontFamily="monospace">
          {step ? `p = ${step.page}` : 'p'}
        </text>

        <rect
          x="194"
          y="36"
          width="74"
          height="46"
          rx="8"
          fill="var(--surface)"
          stroke={step ? (isOor ? faultColor : missColor) : idleStroke}
          strokeWidth={step ? 2 : 1.4}
        />
        <text x="231" y="54" textAnchor="middle" fill="var(--muted)" fontSize="10">
          Despl. (d)
        </text>
        <text x="231" y="72" textAnchor="middle" fill="var(--ink)" fontSize="12" fontWeight="700" fontFamily="monospace">
          {step ? `d = ${step.offset}` : 'd'}
        </text>

        {/* Ruta p -> TLB */}
        <path
          d="M 161 82 L 161 112 L 306 112"
          fill="none"
          stroke={step && !isOor ? (isHit ? hitColor : missColor) : 'var(--muted)'}
          strokeWidth={step && !isOor ? 2.2 : 1.3}
          markerEnd={step && !isOor ? 'url(#arrow-active)' : 'url(#arrow-neutral)'}
        />

        {/* Caja TLB */}
        <rect
          x="310"
          y="82"
          width="148"
          height="56"
          rx="10"
          fill="var(--surface)"
          stroke={
            !tlbEnabled
              ? idleStroke
              : isHit
                ? hitColor
                : isMissOk || isFault
                  ? missColor
                  : idleStroke
          }
          strokeWidth={isHit || isMissOk || isFault ? 2.4 : 1.4}
        />
        <text x="384" y="103" textAnchor="middle" fill="var(--ink)" fontSize="11.5" fontWeight="700">
          Caché TLB {tlbEnabled ? '' : '(Desact.)'}
        </text>
        <text
          x="384"
          y="123"
          textAnchor="middle"
          fill={isHit ? hitColor : isMissOk || isFault ? missColor : 'var(--muted)'}
          fontSize="11"
          fontWeight="700"
          fontFamily="monospace"
        >
          {!step || isOor
            ? '¿p en TLB?'
            : isHit
              ? `HIT → Marco ${step.assignedFrame}`
              : 'MISS → Ir a Tabla'}
        </text>

        {/* Rama TLB HIT -> Dirección física */}
        <path
          d="M 458 106 L 542 106"
          fill="none"
          stroke={isHit ? hitColor : idleStroke}
          strokeWidth={isHit ? 2.8 : 1.2}
          strokeDasharray={isHit ? undefined : '4 4'}
          markerEnd={isHit ? 'url(#arrow-active)' : 'url(#arrow-neutral)'}
        />
        <text x="500" y="98" textAnchor="middle" fill={isHit ? hitColor : 'var(--muted)'} fontSize="10" fontWeight="700">
          TLB Hit
        </text>

        {/* Rama TLB MISS -> Tabla de Páginas */}
        <path
          d="M 384 138 L 384 156"
          fill="none"
          stroke={isMissOk || isFault ? (isFault ? faultColor : missColor) : idleStroke}
          strokeWidth={isMissOk || isFault ? 2.4 : 1.2}
          markerEnd={isMissOk || isFault ? 'url(#arrow-active)' : 'url(#arrow-neutral)'}
        />

        {/* Caja Tabla de Páginas */}
        <rect
          x="292"
          y="160"
          width="184"
          height="52"
          rx="10"
          fill="var(--surface)"
          stroke={isFault ? faultColor : isMissOk ? missColor : idleStroke}
          strokeWidth={isFault || isMissOk ? 2.4 : 1.4}
        />
        <text x="384" y="180" textAnchor="middle" fill="var(--ink)" fontSize="11.5" fontWeight="700">
          Tabla de Páginas (RAM)
        </text>
        <text
          x="384"
          y="198"
          textAnchor="middle"
          fill={isFault ? faultColor : isMissOk ? missColor : 'var(--muted)'}
          fontSize="10.5"
          fontWeight="700"
          fontFamily="monospace"
        >
          {isFault
            ? `V=0 · Fallo de Página (P${step?.page})`
            : isMissOk
              ? step?.resolvedByDemand
                ? `Demanda → M${step.assignedFrame} (V=1)`
                : `V=1 → Marco ${step?.assignedFrame}`
              : 'Entrada (Marco, Bit V)'}
        </text>

        {/* Tabla -> Dirección física */}
        <path
          d="M 476 186 L 605 186 L 605 138"
          fill="none"
          stroke={isMissOk ? missColor : idleStroke}
          strokeWidth={isMissOk ? 2.4 : 1.2}
          strokeDasharray={isMissOk ? undefined : '4 4'}
          markerEnd={isMissOk ? 'url(#arrow-active)' : 'url(#arrow-neutral)'}
        />

        {/* Desplazamiento d directo a Dirección Física */}
        <path
          d="M 231 36 L 231 18 L 690 18 L 690 80"
          fill="none"
          stroke={isOk ? (isHit ? hitColor : missColor) : 'var(--muted)'}
          strokeWidth={isOk ? 2 : 1.2}
          strokeDasharray={isOk ? undefined : '4 4'}
          markerEnd={isOk ? 'url(#arrow-active)' : 'url(#arrow-neutral)'}
        />
        <text x="465" y="13" textAnchor="middle" fill="var(--muted)" fontSize="10">
          Desplazamiento d se concatena sin cambios
        </text>

        {/* Dirección Física (Marco | d) */}
        <rect
          x="546"
          y="84"
          width="96"
          height="50"
          rx="8"
          fill="var(--surface)"
          stroke={isFault || isOor ? faultColor : isOk ? (isHit ? hitColor : missColor) : idleStroke}
          strokeWidth={step ? 2.4 : 1.4}
        />
        <text x="594" y="102" textAnchor="middle" fill="var(--muted)" fontSize="10">
          Marco (f)
        </text>
        <text x="594" y="121" textAnchor="middle" fill={isFault || isOor ? faultColor : 'var(--ink)'} fontSize="12" fontWeight="700" fontFamily="monospace">
          {isOk ? `F = ${step?.assignedFrame}` : isFault ? 'TRAP V=0' : isOor ? 'ERROR' : 'F'}
        </text>

        <rect
          x="642"
          y="84"
          width="96"
          height="50"
          rx="8"
          fill="var(--surface)"
          stroke={isFault || isOor ? faultColor : isOk ? (isHit ? hitColor : missColor) : idleStroke}
          strokeWidth={step ? 2.4 : 1.4}
        />
        <text x="690" y="102" textAnchor="middle" fill="var(--muted)" fontSize="10">
          Dir. Física
        </text>
        <text x="690" y="121" textAnchor="middle" fill={isOk ? 'var(--accent)' : 'var(--muted)'} fontSize="12" fontWeight="800" fontFamily="monospace">
          {isOk ? `${step?.physicalAddress}` : '—'}
        </text>
      </svg>
    </div>
  );
}

export function PagingMmuTlbView({
  active,
  presentationMode,
  onNotify,
  registerCsv,
}: PagingMmuTlbViewProps) {
  const initial = PAGING_MMU_PRESETS.taller2;
  const switchId = useId();
  const [activePreset, setActivePreset] = useState<(typeof PRESET_KEYS)[number] | null>('taller2');
  const [totalFrames, setTotalFrames] = useState(initial.totalFrames);
  const [pageSizeBytes, setPageSizeBytes] = useState(initial.pageSizeBytes);
  const [tlbSize, setTlbSize] = useState(initial.tlbSize);
  const [tlbPolicy, setTlbPolicy] = useState<TlbPolicy>(initial.tlbPolicy);
  const [demandMode, setDemandMode] = useState<DemandMode>(initial.demandMode);
  const [pageTable, setPageTable] = useState<PageTableRow[]>(() =>
    initial.pageTable.map((r) => ({ ...r }))
  );
  const [batchText, setBatchText] = useState(initial.addresses.join(', '));
  const [singleAddrInput, setSingleAddrInput] = useState('1000');
  const [cursorIndex, setCursorIndex] = useState(initial.addresses.length - 1);

  const addresses = useMemo(() => parseAddressList(batchText), [batchText]);

  const trace = useMemo(
    () =>
      simulateMmuTrace({
        totalFrames,
        pageSizeBytes,
        pageTable,
        addresses,
        tlbSize,
        tlbPolicy,
        demandMode,
      }),
    [totalFrames, pageSizeBytes, pageTable, addresses, tlbSize, tlbPolicy, demandMode]
  );

  // Clamp cursor to valid range whenever address batch shrinks/grows
  const activeStepIndex =
    trace.steps.length === 0
      ? -1
      : Math.max(-1, Math.min(cursorIndex, trace.steps.length - 1));

  const currentStep = activeStepIndex >= 0 ? trace.steps[activeStepIndex] : null;
  const displayedTlb = currentStep ? currentStep.tlbSnapshot : [];
  const displayedTable = currentStep ? currentStep.tableSnapshot : pageTable;

  // Compute cumulative counters up to activeStepIndex
  const statsUpToCursor = useMemo(() => {
    const slice = activeStepIndex >= 0 ? trace.steps.slice(0, activeStepIndex + 1) : [];
    let hits = 0;
    let misses = 0;
    let faults = 0;
    let oor = 0;
    slice.forEach((s) => {
      if (s.status === 'out_of_range') {
        oor++;
        return;
      }
      if (s.tlbHit) hits++;
      else misses++;
      if (s.status === 'page_fault' || s.status === 'no_free_frame' || s.resolvedByDemand) {
        faults++;
      }
    });
    const lookups = hits + misses;
    return {
      hits,
      misses,
      lookups,
      hitRatio: lookups > 0 ? (hits / lookups) * 100 : 0,
      faults,
      oor,
    };
  }, [trace.steps, activeStepIndex]);

  useEffect(() => {
    if (!active) return;
    registerCsv(() => {
      const lines = [
        'Paso,DirLogica,Pagina,Desplazamiento,TLB,Estado,Marco,DirFisica,Formula',
        ...trace.steps.map((s) =>
          [
            s.stepIndex + 1,
            s.rawLogical,
            s.page,
            s.offset,
            s.status === 'out_of_range' ? 'N/A' : s.tlbHit ? 'HIT' : 'MISS',
            s.status,
            s.assignedFrame ?? '',
            s.physicalAddress ?? '',
            `"${s.formula}"`,
          ].join(',')
        ),
      ];
      downloadCsv('paginacion_mmu_tlb.csv', lines);
      onNotify('Traza MMU / TLB exportada a CSV');
    });
  }, [active, registerCsv, trace.steps, onNotify]);

  const applyPreset = (key: (typeof PRESET_KEYS)[number]) => {
    const p = PAGING_MMU_PRESETS[key];
    setActivePreset(key);
    setTotalFrames(p.totalFrames);
    setPageSizeBytes(p.pageSizeBytes);
    setTlbSize(p.tlbSize);
    setTlbPolicy(p.tlbPolicy);
    setDemandMode(p.demandMode);
    setPageTable(p.pageTable.map((r) => ({ ...r })));
    setBatchText(p.addresses.join(', '));
    setCursorIndex(p.addresses.length - 1);
    onNotify(`Escenario "${p.label}" cargado`);
  };

  const handleToggleValid = (pageIdx: number) => {
    setActivePreset(null);
    setPageTable((prev) =>
      prev.map((row) =>
        row.page === pageIdx ? { ...row, valid: row.valid === 1 ? 0 : 1 } : row
      )
    );
  };

  const handleFrameChange = (pageIdx: number, frame: number) => {
    setActivePreset(null);
    setPageTable((prev) =>
      prev.map((row) =>
        row.page === pageIdx
          ? { ...row, frame: Math.max(0, Math.min(totalFrames - 1, frame)) }
          : row
      )
    );
  };

  const handleAppendAddress = (e: React.FormEvent) => {
    e.preventDefault();
    const n = Math.trunc(Number(singleAddrInput));
    if (!Number.isFinite(n)) return;
    setActivePreset(null);
    const updated = batchText.trim() ? `${batchText.trim()}, ${n}` : String(n);
    setBatchText(updated);
    setCursorIndex(parseAddressList(updated).length - 1);
  };

  const kpis: KpiCardData[] = [
    {
      id: 'mmu-hit',
      label: 'Aciertos TLB',
      main: `${statsUpToCursor.hitRatio.toFixed(1)}%`,
      sub: `${statsUpToCursor.hits}/${statsUpToCursor.lookups} hits`,
      accent: 'free',
      progressPct: statsUpToCursor.hitRatio,
      formulaKey: 'tlbHit',
    },
    {
      id: 'mmu-miss',
      label: 'TLB Misses',
      main: String(statsUpToCursor.misses),
      sub: `Política ${tlbPolicy} (${tlbSize} ent.)`,
      accent: 'occ',
    },
    {
      id: 'mmu-faults',
      label: 'Fallos de Página',
      main: String(statsUpToCursor.faults),
      sub: demandMode === 'active_demand' ? 'Demanda activa (V→1)' : 'Tabla fija (reporta fallo)',
      accent: 'fi',
      formulaKey: 'pageFaults',
    },
    {
      id: 'mmu-oor',
      label: 'Fuera de Rango',
      main: String(statsUpToCursor.oor),
      sub: `Espacio lógico: 0–${Math.max(0, trace.logicalLimitBytes - 1)} B`,
      accent: 'fe',
    },
  ];

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
        {!presentationMode && (
          <aside className="lg:col-span-4 xl:col-span-3 space-y-4">
            <section className="bg-surface border border-hairline rounded-2xl p-4 space-y-3.5 shadow-[0_1px_2px_rgb(0_0_0/0.03)]">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-bold uppercase tracking-wider text-muted">
                  Escenarios MMU y Talleres
                </span>
                <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-subtle text-muted border border-hairline whitespace-nowrap shrink-0">
                  Págs. 11–18
                </span>
              </div>

              <div className="flex flex-wrap gap-1.5">
                {PRESET_KEYS.map((key) => {
                  const p = PAGING_MMU_PRESETS[key];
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
                  {PAGING_MMU_PRESETS[activePreset].description}
                </p>
              )}

              <div className="grid grid-cols-2 gap-2.5">
                <label className="space-y-1 text-xs">
                  <span className="text-[11px] font-semibold text-muted block">Tamaño Pág. (B)</span>
                  <select
                    value={pageSizeBytes}
                    onChange={(e) => {
                      setActivePreset(null);
                      setPageSizeBytes(Number(e.target.value));
                    }}
                    className="w-full px-2 py-1.5 rounded-lg bg-canvas border border-hairline font-mono text-xs text-ink"
                  >
                    {[512, 1024, 2048, 4096, 8192].map((b) => (
                      <option key={b} value={b}>
                        {b} B ({b / 1024}K)
                      </option>
                    ))}
                  </select>
                </label>

                <label className="space-y-1 text-xs">
                  <span className="text-[11px] font-semibold text-muted block">Marcos Físicos</span>
                  <input
                    type="number"
                    min={2}
                    max={64}
                    value={totalFrames}
                    onChange={(e) => {
                      setActivePreset(null);
                      setTotalFrames(Math.max(2, Number(e.target.value) || 2));
                    }}
                    className="no-spinner w-full px-2.5 py-1.5 rounded-lg bg-canvas border border-hairline font-mono text-xs text-ink"
                  />
                </label>

                <label className="space-y-1 text-xs">
                  <span className="text-[11px] font-semibold text-muted block">Capacidad TLB</span>
                  <select
                    value={tlbSize}
                    onChange={(e) => setTlbSize(Number(e.target.value))}
                    className="w-full px-2 py-1.5 rounded-lg bg-canvas border border-hairline font-mono text-xs text-ink"
                  >
                    {[0, 2, 3, 4, 6, 8].map((sz) => (
                      <option key={sz} value={sz}>
                        {sz === 0 ? 'Sin TLB (0)' : `${sz} entradas`}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="space-y-1 text-xs">
                  <span className="text-[11px] font-semibold text-muted block">Reemplazo TLB</span>
                  <select
                    value={tlbPolicy}
                    onChange={(e) => setTlbPolicy(e.target.value as TlbPolicy)}
                    className="w-full px-2 py-1.5 rounded-lg bg-canvas border border-hairline font-mono text-xs text-ink"
                  >
                    <option value="LRU">LRU</option>
                    <option value="FIFO">FIFO</option>
                  </select>
                </label>
              </div>

              {/* Switch Demanda Activa vs Tabla Fija */}
              <div className="p-2.5 rounded-xl bg-subtle border border-hairline">
                <label
                  htmlFor={switchId}
                  className="flex items-center justify-between gap-2 cursor-pointer text-xs font-semibold text-ink"
                >
                  <div>
                    <div>Paginación por demanda activa</div>
                    <div className="text-[10px] font-normal text-muted">
                      {demandMode === 'active_demand'
                        ? 'Carga página V=0 en marco libre y pone V=1'
                        : 'Tabla fija (reporta Fallo de Página como Taller 2)'}
                    </div>
                  </div>
                  <input
                    id={switchId}
                    type="checkbox"
                    {...({ switch: '' } as Record<string, string>)}
                    checked={demandMode === 'active_demand'}
                    onChange={(e) =>
                      setDemandMode(e.target.checked ? 'active_demand' : 'fixed_table')
                    }
                    className="studio-switch shrink-0"
                  />
                </label>
              </div>
            </section>

            {/* Lote de direcciones */}
            <section className="bg-surface border border-hairline rounded-2xl p-4 space-y-3 shadow-[0_1px_2px_rgb(0_0_0/0.03)]">
              <span className="text-[11px] font-bold uppercase tracking-wider text-muted block">
                Direcciones Lógicas (Base 10)
              </span>

              <label className="block space-y-1 text-xs">
                <span className="text-[11px] text-muted">Secuencia de accesos (separados por coma)</span>
                <textarea
                  rows={3}
                  value={batchText}
                  onChange={(e) => {
                    setActivePreset(null);
                    setBatchText(e.target.value);
                  }}
                  className="w-full px-2.5 py-2 rounded-xl bg-canvas border border-hairline font-mono text-xs text-ink resize-y"
                />
              </label>

              <form onSubmit={handleAppendAddress} className="flex items-center gap-2">
                <input
                  type="number"
                  value={singleAddrInput}
                  onChange={(e) => setSingleAddrInput(e.target.value)}
                  aria-label="Nueva dirección lógica decimal"
                  placeholder="Ej: 8000"
                  className="no-spinner flex-1 px-2.5 py-1.5 rounded-lg bg-canvas border border-hairline font-mono text-xs text-ink"
                />
                <button
                  type="submit"
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-accent text-white text-xs font-semibold"
                >
                  <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                  Añadir
                </button>
              </form>
            </section>
          </aside>
        )}

        {/* Área principal */}
        <div
          className={
            presentationMode ? 'lg:col-span-12 space-y-4' : 'lg:col-span-8 xl:col-span-9 space-y-4'
          }
        >
          <KpiStrip items={kpis} columns={4} />

          {/* Barra de navegación paso a paso */}
          <div className="bg-surface border border-hairline rounded-2xl px-4 py-2.5 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setCursorIndex(-1)}
                title="Reiniciar traza (TLB vacía)"
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-hairline text-xs font-semibold text-ink hover:bg-subtle"
              >
                <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                Reiniciar
              </button>
              <button
                type="button"
                disabled={activeStepIndex <= -1}
                onClick={() => setCursorIndex((c) => Math.max(-1, c - 1))}
                aria-label="Paso anterior"
                className="p-1.5 rounded-lg border border-hairline text-ink hover:bg-subtle disabled:opacity-40"
              >
                <ChevronLeft className="w-4 h-4" aria-hidden="true" />
              </button>
              <button
                type="button"
                disabled={activeStepIndex >= trace.steps.length - 1}
                onClick={() => setCursorIndex((c) => Math.min(trace.steps.length - 1, c + 1))}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-accent text-white text-xs font-semibold disabled:opacity-40"
              >
                Siguiente
                <ChevronRight className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
              <button
                type="button"
                disabled={trace.steps.length === 0 || activeStepIndex >= trace.steps.length - 1}
                onClick={() => setCursorIndex(trace.steps.length - 1)}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-hairline text-xs font-semibold text-ink hover:bg-subtle disabled:opacity-40"
              >
                <FastForward className="w-3.5 h-3.5" aria-hidden="true" />
                Ejecutar todo
              </button>
            </div>

            <div className="font-mono text-xs text-muted">
              Paso{' '}
              <strong className="text-ink">
                {activeStepIndex + 1} / {trace.steps.length}
              </strong>{' '}
              · Bits dir. lógica: <strong className="text-ink">{trace.logicalAddrBits}b</strong> (
              {trace.pageBits}p + {trace.offsetBits}d)
            </div>
          </div>

          {/* Circuito SVG MMU + TLB */}
          <section className="bg-surface border border-hairline rounded-2xl p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-sm font-bold text-ink flex items-center gap-1.5">
                <Cpu className="w-4 h-4 text-accent" aria-hidden="true" />
                Circuito Interactivo MMU + TLB y Traducción Paso a Paso
              </h2>
              {currentStep && (
                <span
                  className={`text-[11px] font-mono font-bold px-2.5 py-0.5 rounded-full border ${
                    currentStep.status === 'ok'
                      ? currentStep.tlbHit
                        ? 'event-chip-finish'
                        : 'event-chip-alloc'
                      : 'event-chip-block'
                  }`}
                >
                  {currentStep.status === 'ok'
                    ? currentStep.tlbHit
                      ? 'TLB HIT'
                      : currentStep.resolvedByDemand
                        ? 'DEMANDA V=0→1'
                        : 'TLB MISS → OK'
                    : currentStep.status === 'page_fault'
                      ? 'FALLO DE PÁGINA (V=0)'
                      : currentStep.status === 'out_of_range'
                        ? 'FUERA DE RANGO'
                        : 'SIN MARCOS LIBRES'}
                </span>
              )}
            </div>

            <MmuCircuitSvg step={currentStep} tlbEnabled={tlbSize > 0} />

            {currentStep && (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
                <div className="p-3 rounded-xl bg-subtle border border-hairline space-y-1 font-mono">
                  <div className="font-sans text-[11px] font-bold uppercase tracking-wider text-muted">
                    Desglose aritmético y binario
                  </div>
                  <div className="text-ink">
                    p = ⌊{currentStep.rawLogical} / {trace.pageSizeBytes}⌋ ={' '}
                    <strong>{currentStep.page}</strong>{' '}
                    <span className="text-muted">({toBinaryPadded(currentStep.page, trace.pageBits)}₂)</span>
                  </div>
                  <div className="text-ink">
                    d = {currentStep.rawLogical} mod {trace.pageSizeBytes} ={' '}
                    <strong>{currentStep.offset}</strong>{' '}
                    <span className="text-muted">({toBinaryPadded(currentStep.offset, trace.offsetBits)}₂)</span>
                  </div>
                  <div className="text-accent font-bold pt-0.5">{currentStep.formula}</div>
                </div>

                <div className="p-3 rounded-xl bg-subtle border border-hairline flex items-center text-ink leading-relaxed">
                  {currentStep.note}
                </div>
              </div>
            )}
          </section>

          {/* Panel dual: TLB en vivo + Tabla de Páginas editable */}
          <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 items-start">
            <section className="xl:col-span-5 bg-surface border border-hairline rounded-2xl p-4 space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-bold uppercase tracking-wider text-muted">
                  Caché TLB en vivo ({displayedTlb.length}/{tlbSize})
                </h3>
                <span className="text-[11px] font-mono text-muted">Política {tlbPolicy}</span>
              </div>

              {tlbSize === 0 ? (
                <p className="text-xs text-muted py-4 text-center bg-subtle rounded-xl border border-hairline">
                  TLB desactivada (capacidad = 0). Todas las traducciones consultan la RAM.
                </p>
              ) : displayedTlb.length === 0 ? (
                <p className="text-xs text-muted py-4 text-center bg-subtle rounded-xl border border-hairline">
                  TLB vacía en el instante actual. Avanza un paso para poblarla.
                </p>
              ) : (
                <div className="space-y-1.5">
                  {displayedTlb.map((entry) => {
                    const isCurrent =
                      currentStep && currentStep.status === 'ok' && currentStep.page === entry.page;
                    return (
                      <div
                        key={entry.page}
                        className={`flex items-center justify-between px-3 py-2 rounded-xl border font-mono text-xs ${
                          isCurrent
                            ? 'bg-accent/10 border-accent text-ink font-bold'
                            : 'bg-subtle border-hairline text-ink'
                        }`}
                      >
                        <span>Página P{entry.page}</span>
                        <span>→ Marco {entry.frame}</span>
                        <span className="text-[10px] text-muted">
                          t_uso={entry.lastUsedAt + 1}
                        </span>
                      </div>
                    );
                  })}
                </div>
              )}
            </section>

            <section className="xl:col-span-7 bg-surface border border-hairline rounded-2xl p-4 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-xs font-bold uppercase tracking-wider text-muted">
                  Tabla de Páginas ({displayedTable.length} entradas · clic en V para alternar 1/0)
                </h3>
              </div>

              <ResponsiveTable caption="Tabla de páginas con número de página, marco asignado y bit de validez">
                <thead>
                  <tr className="text-[11px] text-muted border-b border-hairline">
                    <th className="py-1.5 pr-3">Página</th>
                    <th className="py-1.5 px-3">Marco</th>
                    <th className="py-1.5 px-3">Bit Validez (V)</th>
                    <th className="py-1.5 pl-3">Rango lógico (B)</th>
                  </tr>
                </thead>
                <tbody>
                  {displayedTable.map((row) => {
                    const isActiveRow = currentStep?.page === row.page;
                    const baseRow = pageTable[row.page];
                    return (
                      <tr
                        key={row.page}
                        className={`border-b border-hairline/60 ${
                          isActiveRow ? 'bg-accent/12' : ''
                        }`}
                      >
                        <th scope="row" className="py-1.5 pr-3 font-bold text-ink">
                          P{row.page}
                        </th>
                        <td data-label="Marco" className="py-1.5 px-3">
                          <input
                            type="number"
                            min={0}
                            max={totalFrames - 1}
                            aria-label={`Marco para página ${row.page}`}
                            value={baseRow?.frame ?? row.frame}
                            onChange={(e) => handleFrameChange(row.page, Number(e.target.value) || 0)}
                            className="no-spinner w-14 px-2 py-0.5 rounded bg-canvas border border-hairline font-mono text-xs text-ink"
                          />
                        </td>
                        <td data-label="Bit Validez" className="py-1.5 px-3">
                          <button
                            type="button"
                            onClick={() => handleToggleValid(row.page)}
                            className={`px-2.5 py-0.5 rounded-full text-[11px] font-mono font-bold border transition-colors ${
                              row.valid === 1
                                ? 'bg-free/15 text-free border-free/40'
                                : 'bg-fi/15 text-fi border-fi/40'
                            }`}
                          >
                            V = {row.valid}
                          </button>
                        </td>
                        <td data-label="Rango lógico" className="py-1.5 pl-3 text-muted">
                          {(row.page * trace.pageSizeBytes).toLocaleString()}–
                          {((row.page + 1) * trace.pageSizeBytes - 1).toLocaleString()}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </ResponsiveTable>
            </section>
          </div>

          {/* Tabla completa del lote */}
          <section className="bg-surface border border-hairline rounded-2xl p-4 space-y-3">
            <h3 className="text-xs font-bold uppercase tracking-wider text-muted">
              Registro de Traducciones del Lote (clic en una fila para inspeccionar ese paso)
            </h3>

            <ResponsiveTable caption="Historial de traducciones lógicas a físicas">
              <thead>
                <tr className="text-[11px] text-muted border-b border-hairline">
                  <th className="py-2 pr-3">#</th>
                  <th className="py-2 px-3">Dir. Lógica</th>
                  <th className="py-2 px-3">p</th>
                  <th className="py-2 px-3">d</th>
                  <th className="py-2 px-3">TLB</th>
                  <th className="py-2 px-3">Resultado</th>
                  <th className="py-2 pl-3">Dir. Física</th>
                </tr>
              </thead>
              <tbody>
                {trace.steps.map((s) => (
                  <tr
                    key={s.stepIndex}
                    onClick={() => setCursorIndex(s.stepIndex)}
                    className={`border-b border-hairline/60 cursor-pointer hover:bg-subtle/60 ${
                      s.stepIndex === activeStepIndex ? 'bg-subtle' : ''
                    }`}
                  >
                    <th scope="row" className="py-2 pr-3 text-muted">
                      {s.stepIndex + 1}
                    </th>
                    <td data-label="Dir. Lógica" className="py-2 px-3 font-bold text-ink">
                      {s.rawLogical.toLocaleString()}
                    </td>
                    <td data-label="p" className="py-2 px-3">
                      {s.page}
                    </td>
                    <td data-label="d" className="py-2 px-3">
                      {s.offset}
                    </td>
                    <td data-label="TLB" className="py-2 px-3">
                      {s.status === 'out_of_range' ? (
                        <span className="text-muted">—</span>
                      ) : s.tlbHit ? (
                        <span className="font-bold text-free">HIT</span>
                      ) : (
                        <span className="font-semibold text-accent">MISS</span>
                      )}
                    </td>
                    <td data-label="Resultado" className="py-2 px-3">
                      {s.status === 'ok'
                        ? s.resolvedByDemand
                          ? `Cargada M${s.assignedFrame} (V=1)`
                          : `Marco ${s.assignedFrame}`
                        : s.status === 'page_fault'
                          ? 'Fallo de página (V=0)'
                          : s.status === 'out_of_range'
                            ? 'Fuera de espacio lógico'
                            : 'Sin marcos libres'}
                    </td>
                    <td data-label="Dir. Física" className="py-2 pl-3 font-bold text-accent">
                      {s.physicalAddress !== null ? s.physicalAddress.toLocaleString() : '—'}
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
