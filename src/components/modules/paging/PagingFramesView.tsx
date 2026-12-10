import { useEffect, useMemo, useState } from 'react';
import { Layers, Plus, Shuffle, Trash2 } from 'lucide-react';
import { PAGING_MEMORY_PRESETS } from '../../../data/presets';
import { simulatePagingMemory } from '../../../engines/pagingEngine';
import type {
  PagingAllocMode,
  PagingProcessInput,
} from '../../../types/simulation';
import { formatPct, getProcessColor } from '../../../utils/colors';
import { downloadCsv } from '../../../utils/csv';
import { MemoryDonut } from '../../common/MemoryDonut';
import { ResponsiveTable } from '../../common/ResponsiveTable';
import { KpiStrip, type KpiCardData } from '../../layout/KpiStrip';

interface PagingFramesViewProps {
  active: boolean;
  presentationMode: boolean;
  onNotify: (msg: string) => void;
  registerCsv: (fn: () => void) => void;
}

const PRESET_KEYS = ['intro', 'act1', 'act2', 'act3', 'act4'] as const;
const COMMON_PAGE_SIZES = [1, 2, 4, 8, 16, 32];

export function PagingFramesView({
  active,
  presentationMode,
  onNotify,
  registerCsv,
}: PagingFramesViewProps) {
  const initial = PAGING_MEMORY_PRESETS.act1;
  const [activePreset, setActivePreset] = useState<(typeof PRESET_KEYS)[number] | null>('act1');
  const [totalRamKB, setTotalRamKB] = useState(initial.totalRamKB);
  const [pageSizeKB, setPageSizeKB] = useState(initial.pageSizeKB);
  const [allocMode, setAllocMode] = useState<PagingAllocMode>(initial.allocMode);
  const [scatterSeed, setScatterSeed] = useState(initial.scatterSeed);
  const [processes, setProcesses] = useState<PagingProcessInput[]>(() =>
    initial.processes.map((p) => ({
      ...p,
      manualFrames: p.manualFrames ? [...p.manualFrames] : undefined,
    }))
  );

  const [newProcSize, setNewProcSize] = useState('12');
  const [selectedProcId, setSelectedProcId] = useState<string>(initial.processes[0]?.id ?? 'P1');
  const [hoverTarget, setHoverTarget] = useState<{ procId: string; page: number } | null>(null);

  const sim = useMemo(
    () =>
      simulatePagingMemory({
        totalRamKB,
        pageSizeKB,
        allocMode,
        scatterSeed,
        processes,
      }),
    [totalRamKB, pageSizeKB, allocMode, scatterSeed, processes]
  );

  useEffect(() => {
    if (!active) return;
    registerCsv(() => {
      const lines = [
        'Proceso,Tamano_KB,Pagina_KB,Paginas,Asignado_KB,Ultima_Pag_B,Frag_Int_KB,Frag_Int_B,Bits_Logicos',
        ...sim.processes.map((p) =>
          [
            p.id,
            p.sizeKB,
            sim.pageSizeKB,
            p.pagesNeeded,
            p.assignedKB,
            p.lastPageUsedBytes,
            p.internalFragKB,
            p.internalFragBytes,
            p.logicalAddrBits,
          ].join(',')
        ),
      ];
      downloadCsv('paginacion_marcos_tabla.csv', lines);
      onNotify('Tabla de paginación exportada a CSV');
    });
  }, [active, registerCsv, sim, onNotify]);

  const activeProcess = useMemo(
    () => sim.processes.find((p) => p.id === selectedProcId) ?? sim.processes[0] ?? null,
    [sim.processes, selectedProcId]
  );

  const applyPreset = (key: (typeof PRESET_KEYS)[number]) => {
    const p = PAGING_MEMORY_PRESETS[key];
    setActivePreset(key);
    setTotalRamKB(p.totalRamKB);
    setPageSizeKB(p.pageSizeKB);
    setAllocMode(p.allocMode);
    setScatterSeed(p.scatterSeed);
    setProcesses(
      p.processes.map((proc) => ({
        ...proc,
        manualFrames: proc.manualFrames ? [...proc.manualFrames] : undefined,
      }))
    );
    setSelectedProcId(p.processes[0]?.id ?? 'P1');
    onNotify(`Escenario "${p.label}" cargado`);
  };

  const handleAddProcess = (e: React.FormEvent) => {
    e.preventDefault();
    const size = parseFloat(newProcSize);
    if (!Number.isFinite(size) || size <= 0) {
      onNotify('Ingresa un tamaño válido mayor a 0 KB');
      return;
    }
    const maxNum = processes.reduce((acc, p) => {
      const m = /^P(\d+)$/i.exec(p.id);
      return m ? Math.max(acc, Number(m[1])) : acc;
    }, processes.length);
    const id = `P${maxNum + 1}`;
    setActivePreset(null);
    setProcesses((prev) => [...prev, { id, sizeKB: size, colorIdx: prev.length }]);
    setSelectedProcId(id);
  };

  const handleUpdateProcessSize = (id: string, raw: string) => {
    const size = parseFloat(raw);
    if (!Number.isFinite(size) || size <= 0) return;
    setActivePreset(null);
    setProcesses((prev) => prev.map((p) => (p.id === id ? { ...p, sizeKB: size } : p)));
  };

  const handleDeleteProcess = (id: string) => {
    if (processes.length <= 1) {
      onNotify('Debe existir al menos 1 proceso');
      return;
    }
    setActivePreset(null);
    setProcesses((prev) => {
      const next = prev.filter((p) => p.id !== id);
      if (selectedProcId === id && next[0]) setSelectedProcId(next[0].id);
      return next;
    });
  };

  const handleManualFrameChange = (procId: string, pageIdx: number, newFrame: number) => {
    setActivePreset(null);
    setAllocMode('manual');
    setProcesses((prev) =>
      prev.map((p, idx) => {
        if (p.id !== procId) return p;
        const simProc = sim.processes[idx];
        const baseFrames = p.manualFrames
          ? [...p.manualFrames]
          : simProc
            ? simProc.pageTable.map((e, i) => e.frame ?? i)
            : [];
        baseFrames[pageIdx] = Math.max(0, Math.min(sim.totalFrames - 1, newFrame));
        return { ...p, manualFrames: baseFrames };
      })
    );
  };

  const kpis: KpiCardData[] = [
    {
      id: 'pg-occ',
      label: 'Ocupado Real',
      main: `${sim.occKB}K`,
      sub: `${sim.occPct.toFixed(1)}%`,
      accent: 'occ',
      progressPct: sim.occPct,
      formulaKey: 'occ',
    },
    {
      id: 'pg-free',
      label: 'Libre',
      main: `${sim.freeKB}K`,
      sub: `${sim.freePct.toFixed(1)}%`,
      accent: 'free',
      progressPct: sim.freePct,
      formulaKey: 'free',
    },
    {
      id: 'pg-fi',
      label: 'Frag. Interna',
      main: `${sim.fiKB}K`,
      sub: `${sim.fiBytes.toLocaleString()} B (${sim.fiPct.toFixed(1)}%)`,
      accent: 'fi',
      progressPct: sim.fiPct,
      formulaKey: 'pagingFI',
    },
    {
      id: 'pg-fe',
      label: 'Frag. Externa',
      main: '0K',
      sub: '0.0% (Eliminada)',
      accent: 'fe',
      progressPct: 0,
      formulaKey: 'pagingFE',
    },
    {
      id: 'pg-frames',
      label: 'Marcos RAM',
      main: `${sim.usedFrames}/${sim.totalFrames}`,
      sub: `${sim.freeFrames} libres · ${sim.pageSizeKB}K/marco`,
      accent: 'neutral',
      progressPct: (sim.usedFrames / Math.max(1, sim.totalFrames)) * 100,
      formulaKey: 'pagingFrames',
    },
  ];

  const usableRamKB = sim.totalFrames * sim.pageSizeKB;

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
        {!presentationMode && (
          <aside className="lg:col-span-4 xl:col-span-3 space-y-4">
            <section className="bg-surface border border-hairline rounded-2xl p-4 space-y-3.5 shadow-[0_1px_2px_rgb(0_0_0/0.03)]">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-bold uppercase tracking-wider text-muted">
                  Escenarios del PDF
                </span>
                <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-subtle text-muted border border-hairline">
                  Sesión 06
                </span>
              </div>

              <div className="flex flex-wrap gap-1.5">
                {PRESET_KEYS.map((key) => {
                  const preset = PAGING_MEMORY_PRESETS[key];
                  const active = activePreset === key;
                  return (
                    <button
                      key={key}
                      type="button"
                      onClick={() => applyPreset(key)}
                      className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold border transition-colors ${
                        active
                          ? 'bg-accent text-white border-accent'
                          : 'bg-subtle text-ink border-hairline hover:border-accent/50'
                      }`}
                    >
                      {preset.label}
                    </button>
                  );
                })}
              </div>

              {activePreset && (
                <p className="text-[11px] text-muted leading-relaxed bg-subtle/70 border border-hairline rounded-xl px-2.5 py-2">
                  {PAGING_MEMORY_PRESETS[activePreset].description}
                </p>
              )}

              <div className="grid grid-cols-2 gap-2.5 pt-1">
                <label className="space-y-1 text-xs">
                  <span className="text-[11px] font-semibold text-muted block">RAM Física (KB)</span>
                  <input
                    type="number"
                    min={1}
                    max={512}
                    step={1}
                    value={totalRamKB}
                    onChange={(e) => {
                      setActivePreset(null);
                      setTotalRamKB(Math.max(1, Number(e.target.value) || 1));
                    }}
                    className="no-spinner w-full px-2.5 py-1.5 rounded-lg bg-canvas border border-hairline text-ink font-mono text-xs"
                  />
                </label>

                <label className="space-y-1 text-xs">
                  <span className="text-[11px] font-semibold text-muted block">Tamaño Página (KB)</span>
                  <select
                    value={COMMON_PAGE_SIZES.includes(pageSizeKB) ? String(pageSizeKB) : 'custom'}
                    onChange={(e) => {
                      if (e.target.value === 'custom') return;
                      setActivePreset(null);
                      setPageSizeKB(Number(e.target.value));
                    }}
                    className="w-full px-2 py-1.5 rounded-lg bg-canvas border border-hairline text-ink font-mono text-xs"
                  >
                    {COMMON_PAGE_SIZES.map((sz) => (
                      <option key={sz} value={sz}>
                        {sz} KB ({sz * 1024} B)
                      </option>
                    ))}
                  </select>
                </label>
              </div>

              <div className="space-y-1.5">
                <span className="text-[11px] font-semibold text-muted block">
                  Asignación de Marcos
                </span>
                <div className="grid grid-cols-3 gap-1.5">
                  {(
                    [
                      { id: 'scattered', label: 'No contigua' },
                      { id: 'sequential', label: 'Secuencial' },
                      { id: 'manual', label: 'Manual' },
                    ] as const
                  ).map((mode) => (
                    <button
                      key={mode.id}
                      type="button"
                      onClick={() => {
                        setActivePreset(null);
                        setAllocMode(mode.id);
                      }}
                      className={`px-2 py-1.5 rounded-lg text-[11px] font-semibold border transition-colors ${
                        allocMode === mode.id
                          ? 'bg-accent text-white border-accent'
                          : 'bg-canvas text-ink border-hairline hover:bg-subtle'
                      }`}
                    >
                      {mode.label}
                    </button>
                  ))}
                </div>
                {allocMode === 'scattered' && (
                  <button
                    type="button"
                    onClick={() => setScatterSeed((s) => s + 1)}
                    className="w-full inline-flex items-center justify-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-semibold bg-subtle border border-hairline text-ink hover:border-accent/50 transition-colors"
                  >
                    <Shuffle className="w-3.5 h-3.5" aria-hidden="true" />
                    Reasignar marcos al azar
                  </button>
                )}
              </div>
            </section>

            {/* Editor de procesos */}
            <section className="bg-surface border border-hairline rounded-2xl p-4 space-y-3 shadow-[0_1px_2px_rgb(0_0_0/0.03)]">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-bold uppercase tracking-wider text-muted">
                  Procesos ({processes.length})
                </span>
                <span className="text-[11px] font-mono text-muted">
                  {sim.totalFrames} marcos disp.
                </span>
              </div>

              <div className="space-y-2 max-h-60 overflow-y-auto studio-scroll pr-1">
                {processes.map((proc, idx) => {
                  const color = getProcessColor(proc.colorIdx ?? idx);
                  const metrics = sim.processes[idx];
                  const selected = proc.id === activeProcess?.id;
                  return (
                    <div
                      key={proc.id}
                      onClick={() => setSelectedProcId(proc.id)}
                      className={`flex items-center gap-2 p-2 rounded-xl border cursor-pointer transition-colors ${
                        selected
                          ? 'bg-subtle border-accent/70'
                          : 'bg-canvas border-hairline hover:bg-subtle/70'
                      }`}
                    >
                      <span
                        className="w-2.5 h-2.5 rounded-full shrink-0"
                        style={{ backgroundColor: color }}
                      />
                      <span className="font-mono text-xs font-bold text-ink w-8 shrink-0">
                        {proc.id}
                      </span>
                      <input
                        type="number"
                        min={1}
                        max={256}
                        step={1}
                        aria-label={`Tamaño de ${proc.id} en KB`}
                        value={proc.sizeKB}
                        onClick={(e) => e.stopPropagation()}
                        onChange={(e) => handleUpdateProcessSize(proc.id, e.target.value)}
                        className="no-spinner w-16 px-2 py-1 rounded-md bg-surface border border-hairline font-mono text-xs text-ink"
                      />
                      <span className="text-[11px] text-muted font-mono shrink-0">KB</span>
                      <span className="ml-auto text-[11px] font-mono text-muted">
                        {metrics?.pagesNeeded ?? 1}p
                        {metrics?.unallocated ? ' ⚠' : ''}
                      </span>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleDeleteProcess(proc.id);
                        }}
                        aria-label={`Eliminar ${proc.id}`}
                        className="p-1 text-muted hover:text-fi rounded-md"
                      >
                        <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                      </button>
                    </div>
                  );
                })}
              </div>

              <form onSubmit={handleAddProcess} className="flex items-center gap-2 pt-1">
                <input
                  type="number"
                  min={1}
                  max={256}
                  step={1}
                  value={newProcSize}
                  onChange={(e) => setNewProcSize(e.target.value)}
                  placeholder="KB"
                  aria-label="Tamaño del nuevo proceso en KB"
                  className="no-spinner flex-1 px-2.5 py-1.5 rounded-lg bg-canvas border border-hairline font-mono text-xs text-ink"
                />
                <button
                  type="submit"
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-accent text-white text-xs font-semibold hover:opacity-95"
                >
                  <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                  Agregar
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
          <KpiStrip items={kpis} columns={5} />

          {/* Diagrama interactivo de 3 columnas: Memoria Lógica -> Tabla de Páginas -> Marcos RAM */}
          <section className="bg-surface border border-hairline rounded-2xl p-4 space-y-4 shadow-[0_1px_2px_rgb(0_0_0/0.03)]">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-sm font-bold text-ink flex items-center gap-1.5">
                  <Layers className="w-4 h-4 text-accent" aria-hidden="true" />
                  Memoria Lógica, Tabla de Páginas y Marcos Físicos
                </h2>
                <p className="text-xs text-muted">
                  Pasa el cursor sobre cualquier página para rastrear su marco en RAM. Las franjas rojas muestran la fragmentación interna en la última página.
                </p>
              </div>

              {sim.processes.length > 1 && (
                <div className="flex items-center gap-1 flex-wrap">
                  {sim.processes.map((p) => (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => setSelectedProcId(p.id)}
                      className={`px-2.5 py-1 rounded-lg text-xs font-mono font-semibold border transition-colors ${
                        activeProcess?.id === p.id
                          ? 'bg-accent text-white border-accent'
                          : 'bg-subtle text-ink border-hairline'
                      }`}
                    >
                      {p.id} ({p.sizeKB}K)
                    </button>
                  ))}
                </div>
              )}
            </div>

            {activeProcess && (
              <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 items-start">
                {/* Columna 1: Memoria Lógica */}
                <div className="xl:col-span-4 bg-subtle/60 border border-hairline rounded-xl p-3 space-y-2">
                  <div className="flex items-center justify-between text-[11px] font-bold uppercase tracking-wider text-muted">
                    <span>Memoria Lógica ({activeProcess.id})</span>
                    <span className="font-mono">{activeProcess.pagesNeeded} páginas</span>
                  </div>

                  <div className="space-y-1.5 max-h-72 overflow-y-auto studio-scroll pr-1">
                    {activeProcess.pageTable.map((entry) => {
                      const isHover =
                        hoverTarget?.procId === activeProcess.id && hoverTarget.page === entry.page;
                      const usedPct = (entry.usedKB / sim.pageSizeKB) * 100;
                      const color = getProcessColor(activeProcess.colorIdx);
                      return (
                        <div
                          key={entry.page}
                          onMouseEnter={() =>
                            setHoverTarget({ procId: activeProcess.id, page: entry.page })
                          }
                          onMouseLeave={() => setHoverTarget(null)}
                          className={`rounded-lg border overflow-hidden transition-all ${
                            isHover
                              ? 'border-accent ring-2 ring-accent/30 scale-[1.01]'
                              : 'border-hairline'
                          }`}
                        >
                          <div className="relative h-9 bg-surface flex items-center">
                            <div
                              className="h-full flex items-center px-2.5 text-white font-mono text-xs font-bold"
                              style={{
                                width: `${usedPct}%`,
                                backgroundColor: color,
                              }}
                            >
                              Pág {entry.page} ({entry.usedKB}K)
                            </div>
                            {entry.fiKB > 0 && (
                              <div
                                className="h-full flex-1 hatch-fi flex items-center justify-end px-2 font-mono text-[10px] font-bold text-fi"
                                title={`Fragmentación interna: ${entry.fiKB} KB`}
                              >
                                FI {entry.fiKB}K
                              </div>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* Columna 2: Tabla de Páginas */}
                <div className="xl:col-span-3 bg-subtle/60 border border-hairline rounded-xl p-3 space-y-2">
                  <div className="flex items-center justify-between text-[11px] font-bold uppercase tracking-wider text-muted">
                    <span>Tabla de Páginas</span>
                    <span className="font-mono">{allocMode === 'manual' ? 'Editable' : 'P → F'}</span>
                  </div>

                  <div className="max-h-72 overflow-y-auto studio-scroll">
                    <table className="w-full text-xs font-mono border-collapse">
                      <thead>
                        <tr className="text-[11px] text-muted border-b border-hairline">
                          <th className="py-1.5 text-left">Pág (p)</th>
                          <th className="py-1.5 text-right">Marco (f)</th>
                        </tr>
                      </thead>
                      <tbody>
                        {activeProcess.pageTable.map((entry) => {
                          const isHover =
                            hoverTarget?.procId === activeProcess.id &&
                            hoverTarget.page === entry.page;
                          return (
                            <tr
                              key={entry.page}
                              onMouseEnter={() =>
                                setHoverTarget({ procId: activeProcess.id, page: entry.page })
                              }
                              onMouseLeave={() => setHoverTarget(null)}
                              className={`border-b border-hairline/60 transition-colors ${
                                isHover ? 'bg-accent/15' : ''
                              }`}
                            >
                              <td className="py-1.5 font-bold text-ink">P{entry.page}</td>
                              <td className="py-1.5 text-right">
                                {allocMode === 'manual' ? (
                                  <select
                                    aria-label={`Marco asignado para página ${entry.page}`}
                                    value={entry.frame ?? 0}
                                    onChange={(e) =>
                                      handleManualFrameChange(
                                        activeProcess.id,
                                        entry.page,
                                        Number(e.target.value)
                                      )
                                    }
                                    className="px-1.5 py-0.5 rounded bg-surface border border-hairline text-xs font-mono text-ink"
                                  >
                                    {Array.from({ length: sim.totalFrames }, (_, f) => (
                                      <option key={f} value={f}>
                                        Marco {f}
                                      </option>
                                    ))}
                                  </select>
                                ) : (
                                  <span className="px-2 py-0.5 rounded bg-surface border border-hairline font-bold text-ink">
                                    {entry.frame !== null ? `M${entry.frame}` : 'Sin marco'}
                                  </span>
                                )}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </div>

                {/* Columna 3: Memoria Física (Marcos) */}
                <div className="xl:col-span-5 bg-subtle/60 border border-hairline rounded-xl p-3 space-y-2">
                  <div className="flex items-center justify-between text-[11px] font-bold uppercase tracking-wider text-muted">
                    <span>Memoria Física (RAM)</span>
                    <span className="font-mono">
                      {sim.totalFrames} marcos × {sim.pageSizeKB}K = {usableRamKB}K
                    </span>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 max-h-72 overflow-y-auto studio-scroll pr-1">
                    {sim.frames.map((cell) => {
                      const isHighlighted =
                        hoverTarget &&
                        cell.processId === hoverTarget.procId &&
                        cell.pageNum === hoverTarget.page;
                      const isSelectedProc = cell.processId === activeProcess.id;
                      const color = cell.processId ? getProcessColor(cell.colorIdx) : '';

                      return (
                        <div
                          key={cell.frame}
                          onMouseEnter={() => {
                            if (cell.processId !== null && cell.pageNum !== null) {
                              setHoverTarget({ procId: cell.processId, page: cell.pageNum });
                            }
                          }}
                          onMouseLeave={() => setHoverTarget(null)}
                          className={`rounded-lg border p-1.5 transition-all ${
                            isHighlighted
                              ? 'border-accent ring-2 ring-accent/40 bg-accent/10'
                              : isSelectedProc
                                ? 'border-accent/40 bg-surface'
                                : 'border-hairline bg-surface'
                          }`}
                        >
                          <div className="flex items-center justify-between text-[10px] font-mono text-muted mb-1">
                            <span className="font-bold text-ink">Marco {cell.frame}</span>
                            <span>
                              {cell.frame * sim.pageSizeKB}–{(cell.frame + 1) * sim.pageSizeKB}K
                            </span>
                          </div>

                          {cell.processId ? (
                            <div className="h-6 rounded overflow-hidden flex border border-hairline/70">
                              <div
                                className="h-full flex items-center px-1.5 text-white font-mono text-[10px] font-bold truncate"
                                style={{
                                  width: `${(cell.usedKB / sim.pageSizeKB) * 100}%`,
                                  backgroundColor: color,
                                }}
                              >
                                {cell.processId}:P{cell.pageNum} ({cell.usedKB}K)
                              </div>
                              {cell.fiKB > 0 && (
                                <div
                                  className="h-full flex-1 hatch-fi flex items-center justify-center font-mono text-[9px] font-bold text-fi"
                                  title={`FI: ${cell.fiKB} KB`}
                                >
                                  {cell.fiKB}K
                                </div>
                              )}
                            </div>
                          ) : (
                            <div className="h-6 rounded hatch-free border border-free/30 flex items-center justify-center font-mono text-[10px] font-semibold text-free">
                              Libre ({sim.pageSizeKB}K)
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>
            )}
          </section>

          {/* Fila inferior: Donas + Fórmulas Paso a Paso */}
          <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 items-start">
            <div className="xl:col-span-5 space-y-4">
              <div className="bg-surface border border-hairline rounded-2xl p-4 space-y-3">
                <h3 className="text-xs font-bold uppercase tracking-wider text-muted">
                  Distribución Cuantitativa de RAM
                </h3>
                <MemoryDonut
                  total={usableRamKB}
                  occ={sim.occKB}
                  fi={sim.fiKB}
                  free={sim.freeKB}
                  showInternalFrag
                />
                <div className="grid grid-cols-2 gap-2 text-xs font-mono">
                  <div className="p-2.5 rounded-xl bg-subtle border border-hairline">
                    <div className="text-[10px] font-sans text-muted uppercase">Bits Marco (f)</div>
                    <div className="font-bold text-ink">
                      {sim.frameBits} bits (2^{sim.frameBits} ≥ {sim.totalFrames})
                    </div>
                  </div>
                  <div className="p-2.5 rounded-xl bg-subtle border border-hairline">
                    <div className="text-[10px] font-sans text-muted uppercase">Bits Desplazamiento (d)</div>
                    <div className="font-bold text-ink">
                      {sim.offsetBits} bits ({sim.pageSizeBytes} B)
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {activeProcess && (
              <div className="xl:col-span-7 bg-surface border border-hairline rounded-2xl p-4 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-muted">
                    Fórmulas y Desglose Paso a Paso — {activeProcess.id} ({activeProcess.sizeKB} KB)
                  </h3>
                  {activeProcess.unallocated && (
                    <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-fi/15 text-fi">
                      Faltan marcos libres
                    </span>
                  )}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs font-mono">
                  <div className="p-3 rounded-xl bg-subtle border border-hairline space-y-1">
                    <div className="font-sans text-[11px] font-semibold text-muted">
                      1. Páginas y Marcos necesarios
                    </div>
                    <div className="text-ink">
                      ⌈{activeProcess.sizeKB} / {sim.pageSizeKB}⌉ ={' '}
                      <strong className="text-accent">{activeProcess.pagesNeeded} páginas / marcos</strong>
                    </div>
                  </div>

                  <div className="p-3 rounded-xl bg-subtle border border-hairline space-y-1">
                    <div className="font-sans text-[11px] font-semibold text-muted">
                      2. Uso real en la última página
                    </div>
                    <div className="text-ink">
                      {activeProcess.lastPageUsedKB} KB ={' '}
                      <strong className="text-occ">
                        {activeProcess.lastPageUsedBytes.toLocaleString()} bytes
                      </strong>
                    </div>
                  </div>

                  <div className="p-3 rounded-xl bg-subtle border border-hairline space-y-1">
                    <div className="font-sans text-[11px] font-semibold text-muted">
                      3. Fragmentación Interna ({activeProcess.id})
                    </div>
                    <div className="text-ink">
                      ({activeProcess.assignedKB} − {activeProcess.sizeKB}) KB ={' '}
                      <strong className="text-fi">
                        {activeProcess.internalFragKB} KB ({activeProcess.internalFragBytes.toLocaleString()} B)
                      </strong>
                    </div>
                  </div>

                  <div className="p-3 rounded-xl bg-subtle border border-hairline space-y-1">
                    <div className="font-sans text-[11px] font-semibold text-muted">
                      4. Rango lógico y Dirección Lógica
                    </div>
                    <div className="text-ink">
                      0 a {activeProcess.logicalRangeEnd.toLocaleString()} B ·{' '}
                      <strong className="text-ink">
                        {activeProcess.logicalAddrBits} bits
                      </strong>{' '}
                      ({activeProcess.pageBits}p + {activeProcess.offsetBits}d)
                    </div>
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Tabla resumen multiprogramación (Actividad 3) */}
          <section className="bg-surface border border-hairline rounded-2xl p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-xs font-bold uppercase tracking-wider text-muted">
                Resumen por Proceso (Actividad 3 y Análisis Cuantitativo)
              </h3>
              <span className="font-mono text-xs font-bold text-fi">
                FI Total = {sim.fiKB} KB ({sim.fiBytes.toLocaleString()} B · {formatPct(sim.fiKB, usableRamKB)}%)
              </span>
            </div>

            <ResponsiveTable caption="Resumen de páginas, memoria asignada, fragmentación interna y bits por proceso">
              <thead>
                <tr className="text-[11px] text-muted border-b border-hairline">
                  <th className="py-2 pr-3">Proceso</th>
                  <th className="py-2 px-3">Tamaño</th>
                  <th className="py-2 px-3">Página</th>
                  <th className="py-2 px-3">N° Págs</th>
                  <th className="py-2 px-3">Asignado</th>
                  <th className="py-2 px-3">Últ. Pág.</th>
                  <th className="py-2 px-3">Frag. Int.</th>
                  <th className="py-2 pl-3">Rango Lógico / Bits</th>
                </tr>
              </thead>
              <tbody>
                {sim.processes.map((p) => (
                  <tr
                    key={p.id}
                    onClick={() => setSelectedProcId(p.id)}
                    className={`border-b border-hairline/60 cursor-pointer hover:bg-subtle/60 ${
                      p.id === activeProcess?.id ? 'bg-subtle/80' : ''
                    }`}
                  >
                    <th scope="row" className="py-2 pr-3 font-bold text-ink">
                      <span className="inline-flex items-center gap-1.5">
                        <span
                          className="w-2 h-2 rounded-full"
                          style={{ backgroundColor: getProcessColor(p.colorIdx) }}
                        />
                        {p.id}
                      </span>
                    </th>
                    <td data-label="Tamaño" className="py-2 px-3">
                      {p.sizeKB} KB
                    </td>
                    <td data-label="Página" className="py-2 px-3">
                      {sim.pageSizeKB} KB
                    </td>
                    <td data-label="N° Págs" className="py-2 px-3 font-bold text-accent">
                      {p.pagesNeeded}
                    </td>
                    <td data-label="Asignado" className="py-2 px-3">
                      {p.assignedKB} KB
                    </td>
                    <td data-label="Últ. Pág." className="py-2 px-3">
                      {p.lastPageUsedBytes.toLocaleString()} B
                    </td>
                    <td data-label="Frag. Int." className="py-2 px-3 font-bold text-fi">
                      {p.internalFragKB} KB ({p.internalFragBytes.toLocaleString()} B)
                    </td>
                    <td data-label="Rango / Bits" className="py-2 pl-3 text-muted">
                      0–{p.logicalRangeEnd.toLocaleString()} ({p.logicalAddrBits}b: {p.pageBits}p+{p.offsetBits}d)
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
