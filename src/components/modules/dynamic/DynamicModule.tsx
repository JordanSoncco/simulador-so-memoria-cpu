import { useEffect, useMemo, useState } from 'react';
import { Minimize, Play, RotateCcw } from 'lucide-react';
import {
  DYNAMIC_PRESETS,
  TALLER2_INITIAL_ALLOCATED,
  TALLER2_INITIAL_PENDING,
} from '../../../data/presets';
import {
  allocate,
  coalesce,
  compact,
  fromAllocated,
  simulateDynamicTemporal,
} from '../../../engines/dynamicMemory';
import { usePlayback } from '../../../hooks/usePlayback';
import type {
  DynamicFitAlgo,
  DynamicTemporalConfig,
  MemSchedPolicy,
  MemoryBlock,
  MemoryJobInput,
  Taller2PendingItem,
} from '../../../types/simulation';
import { formatDeci, formatPct } from '../../../utils/colors';
import { downloadCsv, parseImportRows } from '../../../utils/csv';
import { ImportDialog } from '../../common/ImportDialog';
import { JobEditorList } from '../../common/JobEditorList';
import { DynamicTaller2View } from './DynamicTaller2View';
import { DynamicTemporalView } from './DynamicTemporalView';

interface DynamicModuleProps {
  active: boolean;
  presentationMode: boolean;
  onNotify: (msg: string) => void;
  registerExport: (fn: () => void) => void;
}

export function DynamicModule({
  active,
  presentationMode,
  onNotify,
  registerExport,
}: DynamicModuleProps) {
  const [mode, setMode] = useState<'temporal' | 'taller2'>('temporal');

  // --- Estado Modo Temporal ---
  const initTemp = DYNAMIC_PRESETS.classic;
  const [tempPreset, setTempPreset] = useState<'classic' | 'frag' | null>('classic');
  const [totalMem, setTotalMem] = useState(initTemp.totalMem);
  const [osSize, setOsSize] = useState(initTemp.osSize);
  const [fitAlgo, setFitAlgo] = useState<DynamicFitAlgo>(initTemp.fitAlgo);
  const [schedPolicy, setSchedPolicy] = useState<MemSchedPolicy>(initTemp.schedPolicy);
  const [autoCompact, setAutoCompact] = useState(initTemp.autoCompact);
  const [quantumText, setQuantumText] = useState((initTemp.quantumDeci / 10).toFixed(1));
  const [jobs, setJobs] = useState<MemoryJobInput[]>(() => initTemp.jobs.map((j) => ({ ...j })));
  const [importOpen, setImportOpen] = useState(false);

  // --- Estado Modo Taller 2 (170K) ---
  const [t2Algo, setT2Algo] = useState<DynamicFitAlgo>('first');
  const [t2Blocks, setT2Blocks] = useState<MemoryBlock[]>(() =>
    fromAllocated(170, TALLER2_INITIAL_ALLOCATED)
  );
  const [t2Ptr, setT2Ptr] = useState(0);
  const [t2Pending, setT2Pending] = useState<Taller2PendingItem[]>(() => [
    ...TALLER2_INITIAL_PENDING,
  ]);
  const [t2Logs, setT2Logs] = useState<string[]>([
    'Estado inicial Taller 2: 170K · Huecos libres en 40K(16K), 86K(14K), 112K(5K), 147K(23K).',
  ]);
  const [t2Name, setT2Name] = useState('P3');
  const [t2Size, setT2Size] = useState('8');

  const tempConfig: DynamicTemporalConfig = useMemo(
    () => ({
      totalMem: Math.max(16, totalMem),
      osSize: Math.max(0, osSize),
      fitAlgo,
      schedPolicy,
      autoCompact,
      quantumDeci: Math.max(1, Math.round((parseFloat(quantumText) || 0.4) * 10)),
    }),
    [totalMem, osSize, fitAlgo, schedPolicy, autoCompact, quantumText]
  );

  const tempSim = useMemo(
    () => simulateDynamicTemporal({ ...tempConfig, jobsInput: jobs }),
    [tempConfig, jobs]
  );

  const playback = usePlayback({
    maxIndex: Math.max(0, tempSim.snapshots.length - 1),
    enableKeyboard: active && mode === 'temporal',
  });

  useEffect(() => {
    if (!active || mode !== 'temporal') playback.stop();
  }, [active, mode, playback.stop]);

  useEffect(() => {
    if (!active) return;
    registerExport(() => {
      if (mode === 'taller2') {
        const rows = [
          'Bloque,Base,Limite,Tamano_K,Porcentaje,Estado',
          ...t2Blocks.map(
            (b) =>
              `${b.name},${b.base},${b.base + b.size},${b.size},${formatPct(b.size, 170)},${b.status}`
          ),
        ];
        downloadCsv('memoria_dinamica_taller2.csv', rows);
        onNotify('CSV de Taller 2 (170K) exportado');
      } else {
        const rows = [
          't_s,Ocupado_K,Ocupado_Pct,Libre_K,Libre_Pct,FragExt_K,FragExt_Pct,Huecos',
          ...tempSim.snapshots.map((s) =>
            [
              formatDeci(s.tDeci),
              s.occ,
              s.occPct.toFixed(1),
              s.freeMem,
              s.freePct.toFixed(1),
              s.fe,
              s.fePct.toFixed(1),
              s.holeCount,
            ].join(',')
          ),
        ];
        downloadCsv('memoria_dinamica_temporal.csv', rows);
        onNotify('CSV de Particiones Dinámicas exportado');
      }
    });
  }, [active, mode, t2Blocks, tempSim.snapshots, registerExport, onNotify]);

  const loadTempPreset = (key: 'classic' | 'frag') => {
    playback.stop();
    const p = DYNAMIC_PRESETS[key];
    setTempPreset(key);
    setTotalMem(p.totalMem);
    setOsSize(p.osSize);
    setFitAlgo(p.fitAlgo);
    setSchedPolicy(p.schedPolicy);
    setAutoCompact(p.autoCompact);
    setQuantumText((p.quantumDeci / 10).toFixed(1));
    setJobs(p.jobs.map((j) => ({ ...j })));
    playback.seek(0);
    onNotify(`Preset "${p.label}" cargado`);
  };

  const handleImportText = (raw: string) => {
    const rows = parseImportRows(raw);
    const parsed: MemoryJobInput[] = rows.map(({ cols }, i) => ({
      id: i + 1,
      size: Math.max(1, parseInt(cols[1] ?? cols[0], 10) || 8),
      durDeci: Math.max(1, Math.round((parseFloat(cols[2] ?? '0.4') || 0.4) * 10)),
      arrDeci: Math.max(0, Math.round((parseFloat(cols[3] ?? '0') || 0) * 10)),
      priority: Math.max(1, parseInt(cols[4] ?? '2', 10) || 2),
    }));
    if (parsed.length) {
      setTempPreset(null);
      setJobs(parsed);
      playback.seek(0);
      onNotify(`${parsed.length} procesos dinámicos importados`);
    }
  };

  // Acciones Taller 2
  const handleRandomizeJobs = () => {
    const userRam = Math.max(8, totalMem - osSize);
    const count = 6 + Math.floor(Math.random() * 3);
    const generated: MemoryJobInput[] = Array.from({ length: count }, (_, i) => ({
      id: i + 1,
      size: Math.max(1, Math.round(userRam * (0.1 + Math.random() * 0.25))),
      durDeci: 2 + Math.floor(Math.random() * 7),
      arrDeci: Math.floor(Math.random() * 7),
      priority: 1 + Math.floor(Math.random() * 3),
    }));
    setTempPreset(null);
    setJobs(generated);
    playback.seek(0);
    onNotify(`${count} procesos aleatorios generados`);
  };

  const handleClearJobs = () => {
    setTempPreset(null);
    setJobs([{ id: 1, size: 8, durDeci: 4, arrDeci: 0, priority: 1 }]);
    playback.seek(0);
    onNotify('Lista reiniciada con 1 proceso');
  };
  const resetT2 = () => {
    setT2Blocks(fromAllocated(170, TALLER2_INITIAL_ALLOCATED));
    setT2Ptr(0);
    setT2Pending([...TALLER2_INITIAL_PENDING]);
    setT2Logs([
      'Estado inicial Taller 2: 170K · Huecos libres en 40K(16K), 86K(14K), 112K(5K), 147K(23K).',
    ]);
  };

  const allocT2 = (
    name: string,
    size: number,
    colorIdx: number,
    pendingIdx = -1,
    currentBlocks = t2Blocks,
    currentPtr = t2Ptr
  ) => {
    const res = allocate(currentBlocks, 170, currentPtr, t2Algo, name, size, colorIdx);
    if (!res.ok) {
      setT2Logs((prev) => [
        `✗ ${name} (${size}K): sin hueco contiguo disponible (prueba Compactar).`,
        ...prev,
      ]);
      onNotify('Sin hueco contiguo suficiente');
      return { blocks: currentBlocks, ptr: currentPtr };
    }
    setT2Blocks(res.blocks);
    setT2Ptr(res.ptr);
    setT2Logs((prev) => [
      `✓ [${t2Algo.toUpperCase()}] ${name} (${size}K) → Base ${res.placedBase}K (sobrante ${res.rem}K).`,
      ...prev,
    ]);
    if (pendingIdx >= 0) {
      setT2Pending((prev) => prev.filter((_, idx) => idx !== pendingIdx));
    }
    return { blocks: res.blocks, ptr: res.ptr };
  };

  const runT2Sequence = () => {
    let curBlocks = fromAllocated(170, TALLER2_INITIAL_ALLOCATED);
    let curPtr = 0;
    const logs: string[] = [];
    TALLER2_INITIAL_PENDING.forEach((item) => {
      const res = allocate(curBlocks, 170, curPtr, t2Algo, item.name, item.size, item.colorIdx);
      if (res.ok) {
        curBlocks = res.blocks;
        curPtr = res.ptr;
        logs.unshift(
          `✓ [${t2Algo.toUpperCase()}] ${item.name} (${item.size}K) → Base ${res.placedBase}K (sobrante ${res.rem}K).`
        );
      } else {
        logs.unshift(`✗ ${item.name} (${item.size}K): sin hueco contiguo disponible.`);
      }
    });
    setT2Blocks(curBlocks);
    setT2Ptr(curPtr);
    setT2Pending([]);
    setT2Logs([
      ...logs,
      'Estado inicial Taller 2: 170K · Huecos libres en 40K(16K), 86K(14K), 112K(5K), 147K(23K).',
    ]);
  };

  const freeT2Block = (idx: number) => {
    const b = t2Blocks[idx];
    if (!b || b.status !== 'allocated') return;
    const next = coalesce(
      t2Blocks.map((item, i) =>
        i === idx
          ? { name: 'Libre', base: item.base, size: item.size, status: 'free', colorIdx: -1 }
          : item
      )
    );
    setT2Blocks(next);
    setT2Logs((prev) => [
      `↺ Liberado ${b.name} (${b.size}K en ${b.base}K) + fusión de huecos.`,
      ...prev,
    ]);
  };

  const compactT2 = () => {
    const c = compact(t2Blocks, 170);
    setT2Blocks(c.blocks);
    setT2Ptr(c.ptr);
    setT2Logs((prev) => ['Compactación ejecutada: huecos consolidados al final.', ...prev]);
    onNotify('Memoria compactada');
  };

  const rejectedIds = useMemo(
    () => new Set(tempSim.jobs.filter((j) => j.rejected).map((j) => j.id)),
    [tempSim.jobs]
  );

  return (
    <section
      aria-label="Módulo de Particiones Dinámicas"
      className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start"
    >
      {!presentationMode && (
        <aside className="lg:col-span-4 xl:col-span-3 bg-surface border border-hairline rounded-2xl p-4 space-y-4 no-print">
          {/* Selector Temporal vs Taller 2 */}
          <div className="grid grid-cols-2 bg-canvas p-1 rounded-xl border border-hairline text-xs">
            <button
              type="button"
              onClick={() => setMode('temporal')}
              className={`py-1.5 rounded-lg font-semibold transition-colors ${
                mode === 'temporal' ? 'bg-surface text-ink shadow-xs' : 'text-muted hover:text-ink'
              }`}
            >
              Temporal
            </button>
            <button
              type="button"
              onClick={() => setMode('taller2')}
              className={`py-1.5 rounded-lg font-semibold transition-colors ${
                mode === 'taller2' ? 'bg-surface text-ink shadow-xs' : 'text-muted hover:text-ink'
              }`}
            >
              Taller 2 (170K)
            </button>
          </div>

          {mode === 'temporal' ? (
            <div className="space-y-3.5">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-bold uppercase tracking-wider text-muted">
                  Presets
                </span>
                <div className="flex gap-1">
                  {(['classic', 'frag'] as const).map((k) => (
                    <button
                      key={k}
                      type="button"
                      onClick={() => loadTempPreset(k)}
                      className={`px-2 py-1 rounded-md text-[11px] font-semibold transition-colors ${
                        tempPreset === k
                          ? 'bg-accent text-white'
                          : 'border border-hairline text-ink hover:bg-subtle'
                      }`}
                    >
                      {DYNAMIC_PRESETS[k].label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <label className="block">
                  <span className="block text-[10px] font-semibold uppercase text-muted mb-1">
                    RAM Total (K)
                  </span>
                  <input
                    type="number"
                    min={16}
                    value={totalMem}
                    onChange={(e) => {
                      setTempPreset(null);
                      setTotalMem(Math.max(16, parseInt(e.target.value, 10) || 64));
                    }}
                    className="no-spinner w-full rounded-lg bg-subtle border border-hairline px-2.5 py-1.5 text-xs font-mono"
                  />
                </label>
                <label className="block">
                  <span className="block text-[10px] font-semibold uppercase text-muted mb-1">
                    S.O. (K)
                  </span>
                  <input
                    type="number"
                    min={0}
                    value={osSize}
                    onChange={(e) => {
                      setTempPreset(null);
                      setOsSize(Math.max(0, parseInt(e.target.value, 10) || 0));
                    }}
                    className="no-spinner w-full rounded-lg bg-subtle border border-hairline px-2.5 py-1.5 text-xs font-mono"
                  />
                </label>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <label className="block">
                  <span className="block text-[10px] font-semibold uppercase text-muted mb-1">
                    Ajuste
                  </span>
                  <select
                    value={fitAlgo}
                    onChange={(e) => setFitAlgo(e.target.value as DynamicFitAlgo)}
                    className="w-full rounded-lg bg-subtle border border-hairline px-2 py-1.5 text-xs font-medium"
                  >
                    <option value="first">Primer Ajuste</option>
                    <option value="best">Mejor Ajuste</option>
                    <option value="worst">Peor Ajuste</option>
                    <option value="next">Siguiente Ajuste</option>
                  </select>
                </label>
                <label className="block">
                  <span className="block text-[10px] font-semibold uppercase text-muted mb-1">
                    Planificador
                  </span>
                  <select
                    value={schedPolicy}
                    onChange={(e) => setSchedPolicy(e.target.value as MemSchedPolicy)}
                    className="w-full rounded-lg bg-subtle border border-hairline px-2 py-1.5 text-xs font-medium"
                  >
                    <option value="FCFS">FCFS</option>
                    <option value="SJF">SJF</option>
                    <option value="PRIO">Prioridad</option>
                    <option value="RR">Round Robin</option>
                  </select>
                </label>
              </div>

              <div className="flex items-center justify-between gap-2 text-xs">
                <label className="inline-flex items-center gap-2 cursor-pointer select-none text-ink font-medium">
                  <input
                    type="checkbox"
                    checked={autoCompact}
                    onChange={(e) => setAutoCompact(e.target.checked)}
                    className="rounded"
                  />
                  Auto-compactar
                </label>

                {schedPolicy === 'RR' && (
                  <label className="flex items-center gap-1">
                    <span className="text-[10px] font-semibold text-muted">Q:</span>
                    <input
                      type="number"
                      step="0.1"
                      min={0.1}
                      value={quantumText}
                      onChange={(e) => setQuantumText(e.target.value)}
                      className="no-spinner w-14 rounded bg-subtle border border-hairline px-1.5 py-0.5 text-xs font-mono"
                    />
                  </label>
                )}
              </div>

              <JobEditorList
                mode="memory"
                jobs={jobs}
                rejectedIds={rejectedIds}
                onUpdateJob={(id, patch) => {
                  setTempPreset(null);
                  setJobs((prev) => prev.map((j) => (j.id === id ? { ...j, ...patch } : j)));
                }}
                onAddJob={(job) => {
                  setTempPreset(null);
                  setJobs((prev) => {
                    const nextId = prev.reduce((m, x) => Math.max(m, x.id), 0) + 1;
                    onNotify(`Proceso T${nextId} (${job.size}K) agregado`);
                    return [...prev, { ...job, id: nextId }];
                  });
                }}
                onRemoveJob={(id) => {
                  if (jobs.length <= 1) return onNotify('Deja al menos 1 proceso');
                  setTempPreset(null);
                  setJobs((prev) => prev.filter((j) => j.id !== id));
                }}
                onOpenImport={() => setImportOpen(true)}
                onRandomize={handleRandomizeJobs}
                onClear={handleClearJobs}
              />
            </div>
          ) : (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-bold uppercase tracking-wider text-muted">
                  Taller 2 · 170K
                </span>
                <button
                  type="button"
                  onClick={resetT2}
                  className="inline-flex items-center gap-1 px-2 py-1 rounded-md text-[11px] font-semibold border border-hairline hover:bg-subtle"
                >
                  <RotateCcw className="w-3 h-3" aria-hidden="true" /> Reset
                </button>
              </div>

              <label className="block">
                <span className="block text-[10px] font-semibold uppercase text-muted mb-1">
                  Algoritmo de Ubicación
                </span>
                <select
                  value={t2Algo}
                  onChange={(e) => setT2Algo(e.target.value as DynamicFitAlgo)}
                  className="w-full rounded-lg bg-subtle border border-hairline px-2.5 py-2 text-xs font-medium"
                >
                  <option value="first">Primer Ajuste (First Fit)</option>
                  <option value="best">Mejor Ajuste (Best Fit)</option>
                  <option value="worst">Peor Ajuste (Worst Fit)</option>
                  <option value="next">Siguiente Ajuste (Next Fit)</option>
                </select>
              </label>

              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={runT2Sequence}
                  className="inline-flex items-center justify-center gap-1.5 py-2 rounded-lg bg-accent text-white text-xs font-semibold hover:opacity-95"
                >
                  <Play className="w-3.5 h-3.5" aria-hidden="true" /> Ubicar P1+P2
                </button>
                <button
                  type="button"
                  onClick={compactT2}
                  className="inline-flex items-center justify-center gap-1.5 py-2 rounded-lg border border-hairline text-xs font-semibold hover:bg-subtle"
                >
                  <Minimize className="w-3.5 h-3.5" aria-hidden="true" /> Compactar
                </button>
              </div>

              <div className="space-y-1.5 pt-2 border-t border-hairline">
                <div className="flex justify-between text-[11px] text-muted">
                  <span className="font-semibold uppercase">Cola Taller 2</span>
                  <span className="font-mono font-semibold text-ink">Ptr: {t2Ptr}K</span>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {t2Pending.length ? (
                    t2Pending.map((p, i) => (
                      <button
                        key={p.name}
                        type="button"
                        onClick={() => allocT2(p.name, p.size, p.colorIdx, i)}
                        className="px-2.5 py-1 rounded-lg bg-subtle border border-hairline text-xs font-mono font-semibold hover:border-accent"
                      >
                        + {p.name} ({p.size}K)
                      </button>
                    ))
                  ) : (
                    <span className="text-xs text-free font-semibold">P1 y P2 ubicados ✓</span>
                  )}
                </div>
              </div>

              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  const sz = Math.max(1, parseInt(t2Size, 10) || 5);
                  allocT2(t2Name.trim() || 'Px', sz, t2Blocks.length + 2);
                }}
                className="space-y-1.5 pt-2 border-t border-hairline"
              >
                <span className="text-[11px] font-semibold uppercase text-muted">
                  Nuevo Programa
                </span>
                <div className="grid grid-cols-12 gap-1.5">
                  <input
                    type="text"
                    value={t2Name}
                    onChange={(e) => setT2Name(e.target.value)}
                    aria-label="Nombre de programa"
                    className="col-span-4 rounded-lg bg-subtle border border-hairline px-2 py-1.5 text-xs font-mono"
                  />
                  <input
                    type="number"
                    min={1}
                    value={t2Size}
                    onChange={(e) => setT2Size(e.target.value)}
                    aria-label="Tamaño en K"
                    className="no-spinner col-span-4 rounded-lg bg-subtle border border-hairline px-2 py-1.5 text-xs font-mono"
                   />
                  <button
                    type="submit"
                    className="col-span-4 rounded-lg bg-accent text-white text-xs font-bold"
                  >
                    Ubicar
                  </button>
                </div>
              </form>
            </div>
          )}
        </aside>
      )}

      <div className={presentationMode ? 'lg:col-span-12' : 'lg:col-span-8 xl:col-span-9'}>
        {mode === 'temporal' ? (
          <DynamicTemporalView
            config={tempConfig}
            jobs={jobs}
            sim={tempSim}
            playback={playback}
          />
        ) : (
          <DynamicTaller2View
            total={170}
            blocks={t2Blocks}
            ptr={t2Ptr}
            algo={t2Algo}
            logs={t2Logs}
            onFreeBlock={freeT2Block}
          />
        )}
      </div>

      <ImportDialog
        open={importOpen}
        target="memory"
        onClose={() => setImportOpen(false)}
        onConfirmText={handleImportText}
      />
    </section>
  );
}
