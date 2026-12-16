import { useEffect, useMemo, useRef, useState } from 'react';
import { DYNAMIC_PRESETS } from '../../../data/presets';
import { simulateDynamicTemporal } from '../../../engines/dynamicMemory';
import { usePlayback } from '../../../hooks/usePlayback';
import type {
  DynamicFitAlgo,
  DynamicTemporalConfig,
  MemSchedPolicy,
  MemoryJobInput,
} from '../../../types/simulation';
import { formatDeci } from '../../../utils/colors';
import { downloadCsv, parseImportRows } from '../../../utils/csv';
import { ImportDialog } from '../../common/ImportDialog';
import { JobEditorList } from '../../common/JobEditorList';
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
    maxIndex: tempSim.snapshots.length,
    enableKeyboard: active,
  });

  const seekRef = useRef(playback.seek);
  seekRef.current = playback.seek;

  useEffect(() => {
    seekRef.current(0);
  }, [tempConfig, jobs]);

  useEffect(() => {
    if (!active) playback.stop();
  }, [active, playback.stop]);

  useEffect(() => {
    if (!active) return;
    registerExport(() => {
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
    });
  }, [active, tempSim.snapshots, registerExport, onNotify]);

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
    }));
    if (parsed.length) {
      setTempPreset(null);
      setJobs(parsed);
      playback.seek(0);
      onNotify(`${parsed.length} procesos dinámicos importados`);
    }
  };

  const handleRandomizeJobs = () => {
    const userRam = Math.max(8, totalMem - osSize);
    const count = 6 + Math.floor(Math.random() * 3);
    const generated: MemoryJobInput[] = Array.from({ length: count }, (_, i) => ({
      id: i + 1,
      size: Math.max(1, Math.round(userRam * (0.1 + Math.random() * 0.25))),
      durDeci: 2 + Math.floor(Math.random() * 7),
      arrDeci: Math.floor(Math.random() * 7),
    }));
    setTempPreset(null);
    setJobs(generated);
    playback.seek(0);
    onNotify(`${count} procesos aleatorios generados`);
  };

  const handleClearJobs = () => {
    setTempPreset(null);
    setJobs([{ id: 1, size: 8, durDeci: 4, arrDeci: 0 }]);
    playback.seek(0);
    onNotify('Lista reiniciada con 1 proceso');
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
                  <option value="SRTF">SRTF</option>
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
        </aside>
      )}

      <div className={presentationMode ? 'lg:col-span-12' : 'lg:col-span-8 xl:col-span-9'}>
        <DynamicTemporalView
          config={tempConfig}
          jobs={jobs}
          sim={tempSim}
          playback={playback}
        />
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
