import { useEffect, useMemo, useState } from 'react';
import { CPU_PRESETS } from '../../../data/presets';
import { simulateCpu } from '../../../engines/cpuScheduler';
import { usePlayback } from '../../../hooks/usePlayback';
import type { CpuAlgo, CpuProcessInput, PrioDirection } from '../../../types/simulation';
import { downloadCsv, parseImportRows } from '../../../utils/csv';
import { EventNarrator } from '../../common/EventNarrator';
import { ImportDialog } from '../../common/ImportDialog';
import { JobEditorList } from '../../common/JobEditorList';
import { ResponsiveTable } from '../../common/ResponsiveTable';
import { TimelineBar } from '../../common/TimelineBar';
import { KpiStrip, type KpiCardData } from '../../layout/KpiStrip';
import { CpuGantt } from './CpuGantt';

interface CpuModuleProps {
  active: boolean;
  presentationMode: boolean;
  onNotify: (msg: string) => void;
  registerExport: (fn: () => void) => void;
}

const COMPARE_ALGOS: Array<{ key: CpuAlgo; label: string }> = [
  { key: 'FCFS', label: 'FCFS' },
  { key: 'SJF', label: 'SJF' },
  { key: 'SRTF', label: 'SRTF' },
  { key: 'RR', label: 'Round Robin' },
  { key: 'PRIO_NP', label: 'Prioridad NP' },
  { key: 'PRIO_P', label: 'Prioridad Aprop.' },
  { key: 'HRRN', label: 'HRRN' },
];

export function CpuModule({
  active,
  presentationMode,
  onNotify,
  registerExport,
}: CpuModuleProps) {
  const [presetKey, setPresetKey] = useState<'classic' | 'p15' | 'p25' | null>('classic');
  const [algo, setAlgo] = useState<CpuAlgo>('FCFS');
  const [quantum, setQuantum] = useState(2);
  const [prioDir, setPrioDir] = useState<PrioDirection>('low');
  const [procs, setProcs] = useState<CpuProcessInput[]>(() => CPU_PRESETS.classic());
  const [subView, setSubView] = useState<'gantt' | 'table' | 'cmp'>('gantt');
  const [importOpen, setImportOpen] = useState(false);

  const safeQ = Math.max(1, quantum);
  const sim = useMemo(
    () => simulateCpu(procs, algo, safeQ, prioDir),
    [procs, algo, safeQ, prioDir]
  );

  const playback = usePlayback({
    maxIndex: sim.totalTime,
    initialIndex: sim.totalTime,
    baseIntervalMs: 320,
    enableKeyboard: active,
  });

  // Cuando cambia el dataset o algoritmo, mostrar el Gantt completo listo para analizar
  useEffect(() => {
    playback.seek(sim.totalTime);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [algo, safeQ, prioDir, procs]);

  useEffect(() => {
    if (!active) playback.stop();
  }, [active, playback.stop]);

  useEffect(() => {
    if (!active) return;
    registerExport(() => {
      const rows = [
        'Proceso,Llegada,Rafaga,Inicio,Fin,Retorno,Espera,Respuesta',
        ...sim.results.map(
          (p) => `${p.id},${p.arrival},${p.burst},${p.start},${p.end},${p.tr},${p.te},${p.resp}`
        ),
      ];
      downloadCsv('planificacion_cpu.csv', rows);
      onNotify('CSV de Planificación CPU exportado');
    });
  }, [active, sim.results, registerExport, onNotify]);

  const loadPreset = (k: 'classic' | 'p15' | 'p25') => {
    playback.stop();
    setPresetKey(k);
    setProcs(CPU_PRESETS[k]());
    onNotify(`Carga CPU "${k === 'classic' ? '5P' : k === 'p15' ? '15P' : '25P'}" aplicada`);
  };

  const handleRandomizeProcs = () => {
    const count = 6 + Math.floor(Math.random() * 3);
    const generated: CpuProcessInput[] = Array.from({ length: count }, (_, i) => ({
      id: `P${i + 1}`,
      arrival: Math.floor(Math.random() * 7),
      burst: 2 + Math.floor(Math.random() * 8),
      priority: 1 + Math.floor(Math.random() * 4),
    }));
    setPresetKey(null);
    setProcs(generated);
    onNotify(`${count} procesos aleatorios generados`);
  };

  const handleClearProcs = () => {
    setPresetKey(null);
    setProcs([{ id: 'P1', arrival: 0, burst: 4, priority: 1 }]);
    onNotify('Lista reiniciada con 1 proceso');
  };

  const handleImportText = (raw: string) => {
    const rows = parseImportRows(raw);
    const parsed: CpuProcessInput[] = rows.map(({ cols }, i) => ({
      id: Number.isNaN(Number(cols[0])) ? cols[0] : `P${i + 1}`,
      arrival: Math.max(0, parseInt(cols[1] ?? '0', 10) || 0),
      burst: Math.max(1, parseInt(cols[2] ?? '3', 10) || 3),
      priority: Math.max(1, parseInt(cols[3] ?? '2', 10) || 2),
    }));
    if (parsed.length) {
      setPresetKey(null);
      setProcs(parsed);
      onNotify(`${parsed.length} procesos importados`);
    }
  };

  const currentTick = playback.index > 0 ? sim.ticks[playback.index - 1] : null;
  const tickEvents = currentTick
    ? currentTick.events
    : [{ kind: 'idle' as const, text: 'Inicio de simulación (t=0). Presiona Reproducir o › para avanzar.' }];

  const kpis: KpiCardData[] = [
    {
      id: 'cpu-tr',
      label: 'Retorno Medio',
      main: sim.avgTR.toFixed(2),
      sub: 'u.t.',
      accent: 'occ',
      formulaKey: 'ret',
    },
    {
      id: 'cpu-te',
      label: 'Espera Media',
      main: sim.avgTE.toFixed(2),
      sub: 'u.t.',
      accent: 'fe',
      formulaKey: 'wait',
    },
    {
      id: 'cpu-resp',
      label: 'Respuesta Media',
      main: sim.avgResp.toFixed(2),
      sub: 'u.t.',
      accent: 'neutral',
      formulaKey: 'resp',
    },
    {
      id: 'cpu-util',
      label: 'Uso de CPU',
      main: `${sim.cpuUtil.toFixed(1)}%`,
      sub: `${sim.totalTime} u.t.`,
      accent: 'free',
      progressPct: sim.cpuUtil,
      formulaKey: 'cpuUtil',
    },
    {
      id: 'cpu-ctx',
      label: 'Cambios Ctx',
      main: String(sim.switches),
      sub: algo,
      accent: 'neutral',
      formulaKey: 'switches',
    },
  ];

  const cmpRows = useMemo(() => {
    if (subView !== 'cmp') return [];
    return COMPARE_ALGOS.map((a) => ({
      ...a,
      label: a.key === 'RR' ? `Round Robin (Q=${safeQ})` : a.label,
      res: simulateCpu(procs, a.key, safeQ, prioDir),
    }));
  }, [subView, procs, safeQ, prioDir]);

  const bestTR = cmpRows.length ? Math.min(...cmpRows.map((x) => x.res.avgTR)) : 0;

  return (
    <section
      aria-label="Módulo de Planificación de CPU"
      className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start"
    >
      {!presentationMode && (
        <aside className="lg:col-span-4 xl:col-span-3 bg-surface border border-hairline rounded-2xl p-4 space-y-4 no-print">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wider text-muted">
              Cargas CPU
            </span>
            <div className="flex gap-1">
              {(
                [
                  ['classic', '5P'],
                  ['p15', '15P'],
                  ['p25', '25P'],
                ] as const
              ).map(([k, lbl]) => (
                <button
                  key={k}
                  type="button"
                  onClick={() => loadPreset(k)}
                  className={`px-2 py-1 rounded-md text-[11px] font-semibold transition-colors ${
                    presetKey === k
                      ? 'bg-accent text-white'
                      : 'border border-hairline text-ink hover:bg-subtle'
                  }`}
                >
                  {lbl}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-2.5">
            <label className="block">
              <span className="block text-[10px] font-semibold uppercase text-muted mb-1">
                Política de Planificación
              </span>
              <select
                value={algo}
                onChange={(e) => setAlgo(e.target.value as CpuAlgo)}
                className="w-full rounded-lg bg-subtle border border-hairline px-2.5 py-1.5 text-xs font-medium"
              >
                <option value="FCFS">FCFS (Orden de llegada)</option>
                <option value="SJF">SJF (No Apropiativo)</option>
                <option value="SRTF">SRTF (Apropiativo)</option>
                <option value="RR">Round Robin</option>
                <option value="PRIO_NP">Prioridad (No Apropiativo)</option>
                <option value="PRIO_P">Prioridad (Apropiativo)</option>
                <option value="HRRN">HRRN</option>
              </select>
            </label>

            {algo === 'RR' && (
              <label className="block">
                <span className="block text-[10px] font-semibold uppercase text-muted mb-1">
                  Quantum (u.t.)
                </span>
                <input
                  type="number"
                  min={1}
                  value={quantum}
                  onChange={(e) => setQuantum(Math.max(1, parseInt(e.target.value, 10) || 1))}
                  className="no-spinner w-full rounded-lg bg-subtle border border-hairline px-2.5 py-1.5 text-xs font-mono"
                />
              </label>
            )}

            {algo.startsWith('PRIO') && (
              <label className="block">
                <span className="block text-[10px] font-semibold uppercase text-muted mb-1">
                  Criterio de Prioridad
                </span>
                <select
                  value={prioDir}
                  onChange={(e) => setPrioDir(e.target.value as PrioDirection)}
                  className="w-full rounded-lg bg-subtle border border-hairline px-2 py-1.5 text-xs"
                >
                  <option value="low">Menor número = Mayor prioridad</option>
                  <option value="high">Mayor número = Mayor prioridad</option>
                </select>
              </label>
            )}
          </div>

          <JobEditorList
            mode="cpu"
            processes={procs}
            onUpdateProcess={(id, patch) => {
              setPresetKey(null);
              setProcs((prev) => prev.map((p) => (p.id === id ? { ...p, ...patch } : p)));
            }}
            onAddProcess={(proc) => {
              setPresetKey(null);
              setProcs((prev) => {
                const nextNum = prev.length + 1;
                const newId = `P${nextNum}`;
                onNotify(`Proceso ${newId} agregado`);
                return [...prev, { ...proc, id: newId }];
              });
            }}
            onRemoveProcess={(id) => {
              if (procs.length <= 1) return onNotify('Debe quedar al menos 1 proceso');
              setPresetKey(null);
              setProcs((prev) => prev.filter((p) => p.id !== id));
            }}
            onOpenImport={() => setImportOpen(true)}
            onRandomize={handleRandomizeProcs}
            onClear={handleClearProcs}
          />
        </aside>
      )}

      <div className={`${presentationMode ? 'lg:col-span-12' : 'lg:col-span-8 xl:col-span-9'} space-y-4`}>
        <KpiStrip items={kpis} columns={5} />

        <TimelineBar
          index={playback.index}
          maxIndex={sim.totalTime}
          currentLabel={`t=${playback.index} u.t.`}
          maxLabel={`${sim.totalTime} u.t.`}
          isPlaying={playback.isPlaying}
          speed={playback.speed}
          onStep={playback.step}
          onTogglePlay={playback.togglePlay}
          onSeek={playback.seek}
          onChangeSpeed={playback.setSpeed}
          subTabs={{
            ariaLabel: 'Vistas de planificación CPU',
            value: subView,
            onChange: setSubView,
            options: [
              { id: 'gantt', label: 'Gantt' },
              { id: 'table', label: 'Resultados' },
              { id: 'cmp', label: 'Comparar 7' },
            ],
          }}
        />

        <EventNarrator timeLabel={`t=${playback.index}`} events={tickEvents} />

        {subView === 'gantt' && (
          <div className="bg-surface border border-hairline rounded-2xl p-4">
            <CpuGantt
              segments={sim.segments}
              totalTime={sim.totalTime}
              currentTime={playback.index}
              activeProcId={currentTick?.id ?? null}
              readyQueue={currentTick?.ready ?? []}
              onSeekTime={playback.seek}
            />
          </div>
        )}

        {subView === 'table' && (
          <div className="bg-surface border border-hairline rounded-2xl p-4 space-y-3">
            <h3 className="text-xs font-bold uppercase tracking-wider text-muted">
              Tabla de Resultados por Proceso
            </h3>
            <ResponsiveTable caption="Métricas por proceso en planificación de CPU">
              <thead className="border-b border-hairline text-[10px] font-sans uppercase text-muted">
                <tr>
                  <th className="py-2 px-2">Proc</th>
                  <th className="py-2 px-2">TL</th>
                  <th className="py-2 px-2">TRf</th>
                  <th className="py-2 px-2">Inicio</th>
                  <th className="py-2 px-2">Fin</th>
                  <th className="py-2 px-2">Retorno (TR)</th>
                  <th className="py-2 px-2">Espera (TE)</th>
                  <th className="py-2 px-2">Resp</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-hairline">
                {sim.results.map((p) => (
                  <tr key={p.id}>
                    <th className="py-1.5 px-2 font-bold text-ink">{p.id}</th>
                    <td data-label="Llegada" className="py-1.5 px-2">
                      {p.arrival}
                    </td>
                    <td data-label="Ráfaga" className="py-1.5 px-2">
                      {p.burst}
                    </td>
                    <td data-label="Inicio" className="py-1.5 px-2">
                      {p.start ?? '—'}
                    </td>
                    <td data-label="Fin" className="py-1.5 px-2">
                      {p.end ?? '—'}
                    </td>
                    <td data-label="Retorno" className="py-1.5 px-2 font-bold text-ink">
                      {p.tr}
                    </td>
                    <td data-label="Espera" className="py-1.5 px-2">
                      {p.te}
                    </td>
                    <td data-label="Respuesta" className="py-1.5 px-2">
                      {p.resp}
                    </td>
                  </tr>
                ))}
              </tbody>
            </ResponsiveTable>
          </div>
        )}

        {subView === 'cmp' && (
          <div className="bg-surface border border-hairline rounded-2xl p-4 space-y-3">
            <h3 className="text-xs font-bold uppercase tracking-wider text-muted">
              Comparativa de 7 Algoritmos de Planificación
            </h3>
            <ResponsiveTable caption="Comparativa de los 7 algoritmos de CPU">
              <thead className="border-b border-hairline text-[10px] font-sans uppercase text-muted">
                <tr>
                  <th className="py-2.5 px-3">Política</th>
                  <th className="py-2.5 px-3">TR Medio</th>
                  <th className="py-2.5 px-3">TE Medio</th>
                  <th className="py-2.5 px-3">Uso CPU</th>
                  <th className="py-2.5 px-3">Cambios Contexto</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-hairline">
                {cmpRows.map(({ key, label, res }) => (
                  <tr
                    key={key}
                    className={key === algo ? 'bg-subtle/70 font-semibold' : ''}
                  >
                    <th className="py-2 px-3 font-sans text-ink">
                      {label}{' '}
                      {res.avgTR === bestTR && (
                        <span className="ml-1 text-[10px] px-1.5 py-0.5 rounded bg-free/15 text-free">
                          Óptimo TR
                        </span>
                      )}
                    </th>
                    <td data-label="TR Medio" className="py-2 px-3">
                      {res.avgTR.toFixed(2)}
                    </td>
                    <td data-label="TE Medio" className="py-2 px-3">
                      {res.avgTE.toFixed(2)}
                    </td>
                    <td data-label="Uso CPU" className="py-2 px-3">
                      {res.cpuUtil.toFixed(1)}%
                    </td>
                    <td data-label="Cambios Ctx" className="py-2 px-3">
                      {res.switches}
                    </td>
                  </tr>
                ))}
              </tbody>
            </ResponsiveTable>
          </div>
        )}
      </div>

      <ImportDialog
        open={importOpen}
        target="cpu"
        onClose={() => setImportOpen(false)}
        onConfirmText={handleImportText}
      />
    </section>
  );
}
