import { useEffect, useMemo, useRef, useState } from 'react';
import { FIXED_PRESETS } from '../../../data/presets';
import { simulateFixedMemory } from '../../../engines/fixedMemory';
import { usePlayback } from '../../../hooks/usePlayback';
import type {
  FixedConfig,
  FixedFitAlgo,
  FixedSnapshot,
  MemSchedPolicy,
  MemoryJobInput,
} from '../../../types/simulation';
import { formatDeci, getProcessColor } from '../../../utils/colors';
import { downloadCsv, parseImportRows } from '../../../utils/csv';
import { EventNarrator } from '../../common/EventNarrator';
import { EvolutionChart } from '../../common/EvolutionChart';
import { ImportDialog } from '../../common/ImportDialog';
import { JobEditorList } from '../../common/JobEditorList';
import { MemoryDonut } from '../../common/MemoryDonut';
import { ResponsiveTable } from '../../common/ResponsiveTable';
import { TimelineBar } from '../../common/TimelineBar';
import { KpiStrip, type KpiCardData } from '../../layout/KpiStrip';
import { FixedCompareView } from './FixedCompareView';
import { FixedGantt } from './FixedGantt';
import { FixedMemoryMap } from './FixedMemoryMap';
import { FixedPartitionEditor } from './FixedPartitionEditor';

interface FixedModuleProps {
  active: boolean;
  presentationMode: boolean;
  onNotify: (msg: string) => void;
  registerExport: (fn: () => void) => void;
}

type FixedSubView = 'live' | 'table' | 'compare';

export function FixedModule({
  active,
  presentationMode,
  onNotify,
  registerExport,
}: FixedModuleProps) {
  const initial = FIXED_PRESETS.taller1;
  const [activePreset, setActivePreset] = useState<'taller1' | 'fixedRR' | 'fixed15' | null>('taller1');
  const [osSize, setOsSize] = useState(initial.osSize);
  const [partSizes, setPartSizes] = useState<number[]>(() => [...initial.partSizes]);
  const [fitAlgo, setFitAlgo] = useState<FixedFitAlgo>(initial.fitAlgo);
  const [schedPolicy, setSchedPolicy] = useState<MemSchedPolicy>(initial.schedPolicy);
  const [quantumText, setQuantumText] = useState((initial.quantumDeci / 10).toFixed(1));
  const [jobs, setJobs] = useState<MemoryJobInput[]>(() => initial.jobs.map((j) => ({ ...j })));

  const [subView, setSubView] = useState<FixedSubView>('live');
  const [unit, setUnit] = useState<'pct' | 'kb'>('pct');
  const [tableMode, setTableMode] = useState<'events' | 'ticks'>('events');
  const [importOpen, setImportOpen] = useState(false);

  const config: FixedConfig = useMemo(() => {
    return {
      osSize: Math.max(0, osSize),
      partSizes: partSizes.length ? partSizes : [4, 10, 16],
      fitAlgo,
      schedPolicy,
      quantumDeci: Math.max(1, Math.round((parseFloat(quantumText) || 0.3) * 10)),
    };
  }, [osSize, partSizes, fitAlgo, schedPolicy, quantumText]);

  const sim = useMemo(
    () => simulateFixedMemory({ ...config, jobsInput: jobs }),
    [config, jobs]
  );

  const playback = usePlayback({
    maxIndex: sim.snapshots.length,
    enableKeyboard: active,
  });

  const seekRef = useRef(playback.seek);
  seekRef.current = playback.seek;

  useEffect(() => {
    seekRef.current(0);
  }, [config, jobs]);

  useEffect(() => {
    if (!active) playback.stop();
  }, [active, playback.stop]);

  useEffect(() => {
    if (!active) return;
    registerExport(() => {
      const lines = [
        't_s,Ocupado_K,Ocupado_Pct,Libre_K,Libre_Pct,FragInt_K,FragInt_Pct,FragExt_K,FragExt_Pct',
        ...sim.snapshots.map((s) =>
          [
            formatDeci(s.tDeci),
            s.occ,
            s.occPct.toFixed(1),
            s.freeMem,
            s.freePct.toFixed(1),
            s.fi,
            s.fiPct.toFixed(1),
            s.fe,
            s.fePct.toFixed(1),
          ].join(',')
        ),
      ];
      downloadCsv('memoria_particiones_fijas.csv', lines);
      onNotify('CSV de Particiones Fijas exportado');
    });
  }, [active, sim.snapshots, registerExport, onNotify]);

  const loadPreset = (key: 'taller1' | 'fixedRR' | 'fixed15') => {
    playback.stop();
    const p = FIXED_PRESETS[key];
    setActivePreset(key);
    setOsSize(p.osSize);
    setPartSizes([...p.partSizes]);
    setFitAlgo(p.fitAlgo);
    setSchedPolicy(p.schedPolicy);
    setQuantumText((p.quantumDeci / 10).toFixed(1));
    setJobs(p.jobs.map((j) => ({ ...j })));
    playback.seek(0);
    onNotify(`Preset "${p.label}" cargado`);
  };

  const handleUpdateJob = (id: number, patch: Partial<MemoryJobInput>) => {
    setActivePreset(null);
    setJobs((prev) => prev.map((j) => (j.id === id ? { ...j, ...patch } : j)));
  };

  const handleAddJob = (job: Omit<MemoryJobInput, 'id'>) => {
    setActivePreset(null);
    setJobs((prev) => {
      const nextId = prev.reduce((m, x) => Math.max(m, x.id), 0) + 1;
      onNotify(`Trabajo T${nextId} (${job.size}K) agregado`);
      return [...prev, { ...job, id: nextId }];
    });
  };

  const handleRemoveJob = (id: number) => {
    if (jobs.length <= 1) {
      onNotify('Debe quedar al menos 1 trabajo');
      return;
    }
    setActivePreset(null);
    setJobs((prev) => prev.filter((j) => j.id !== id));
  };

  const handleRandomizeJobs = () => {
    const maxPart = Math.max(2, ...partSizes);
    const count = 6 + Math.floor(Math.random() * 3);
    const generated: MemoryJobInput[] = Array.from({ length: count }, (_, i) => ({
      id: i + 1,
      size: 2 + Math.floor(Math.random() * (maxPart - 1)),
      durDeci: 2 + Math.floor(Math.random() * 7),
      arrDeci: Math.floor(Math.random() * 7),
    }));
    setActivePreset(null);
    setJobs(generated);
    playback.seek(0);
    onNotify(`${count} trabajos aleatorios generados`);
  };

  const handleClearJobs = () => {
    setActivePreset(null);
    setJobs([{ id: 1, size: 4, durDeci: 3, arrDeci: 0 }]);
    playback.seek(0);
    onNotify('Lista reiniciada con 1 trabajo');
  };

  const handleImportText = (raw: string) => {
    const rows = parseImportRows(raw);
    const parsed: MemoryJobInput[] = rows.map(({ cols }, i) => ({
      id: i + 1,
      size: Math.max(1, parseInt(cols[1] ?? cols[0], 10) || 4),
      durDeci: Math.max(1, Math.round((parseFloat(cols[2] ?? '0.3') || 0.3) * 10)),
      arrDeci: Math.max(0, Math.round((parseFloat(cols[3] ?? '0') || 0) * 10)),
    }));
    if (parsed.length) {
      setActivePreset(null);
      setJobs(parsed);
      playback.seek(0);
      onNotify(`${parsed.length} trabajos importados`);
    }
  };

  const initialSnap: FixedSnapshot = useMemo(() => {
    const freeMem = Math.max(0, sim.totalMem - sim.osSize);
    return {
      tDeci: -1,
      partStates: sim.parts.map((p) => ({
        name: p.name,
        size: p.size,
        base: p.base,
        jobId: null,
        jobSize: 0,
        colorIdx: -1,
        fi: 0,
      })),
      singleQ: [],
      waitCnt: 0,
      occ: sim.osSize,
      occPct: sim.totalMem > 0 ? (sim.osSize / sim.totalMem) * 100 : 0,
      freeMem,
      freePct: sim.totalMem > 0 ? (freeMem / sim.totalMem) * 100 : 0,
      fi: 0,
      fiPct: 0,
      fe: 0,
      fePct: 0,
      events: [
        {
          kind: 'idle',
          text: `Estado inicial: solo el S.O. (${sim.osSize}K) reside en RAM. Presiona Reproducir o › para iniciar.`,
        },
      ],
    };
  }, [sim.osSize, sim.totalMem, sim.parts]);

  const isInitial = playback.index === 0;
  const isComplete = sim.snapshots.length > 0 && playback.index >= sim.snapshots.length;
  const snap = isInitial ? initialSnap : (sim.snapshots[playback.index - 1] ?? initialSnap);
  const timeLabel = isInitial ? 'Inicio (S.O.)' : `t=${formatDeci(snap.tDeci)}s`;

  const rejectedIds = useMemo(
    () => new Set(sim.jobs.filter((j) => j.rejected).map((j) => j.id)),
    [sim.jobs]
  );

  const partialReturn = useMemo(() => {
    if (isInitial) return { main: '—', sub: 'Sin iniciar' };
    if (isComplete) {
      return {
        main: `${sim.avgReturn.toFixed(4)}s`,
        sub: `TE ${sim.avgWait.toFixed(2)}s`,
      };
    }
    const valid = sim.jobs.filter((j) => !j.rejected);
    const done = valid.filter((j) => j.endDeci !== null && j.endDeci <= snap.tDeci);
    if (!done.length) {
      return { main: '—', sub: `0/${valid.length} fin.` };
    }
    const avg =
      done.reduce((s, j) => s + (j.endDeci! - j.arrDeci), 0) / done.length / 10;
    return { main: `${avg.toFixed(4)}s`, sub: `${done.length}/${valid.length} fin.` };
  }, [isInitial, isComplete, sim.avgReturn, sim.avgWait, sim.jobs, snap.tDeci]);

  const kpis: KpiCardData[] = [
    {
      id: 'fx-occ',
      label: 'Ocupado',
      main: `${snap.occ}K`,
      sub: `${snap.occPct.toFixed(1)}%`,
      accent: 'occ',
      progressPct: snap.occPct,
      formulaKey: 'occ',
    },
    {
      id: 'fx-free',
      label: 'Libre',
      main: `${snap.freeMem}K`,
      sub: `${snap.freePct.toFixed(1)}%`,
      accent: 'free',
      progressPct: snap.freePct,
      formulaKey: 'free',
    },
    {
      id: 'fx-fi',
      label: 'Frag. Interna',
      main: `${snap.fi}K`,
      sub: `${snap.fiPct.toFixed(1)}%`,
      accent: 'fi',
      progressPct: snap.fiPct,
      formulaKey: 'fi',
    },
    {
      id: 'fx-fe',
      label: 'Frag. Externa',
      main: `${snap.fe}K`,
      sub: `${snap.fePct.toFixed(1)}%`,
      accent: 'fe',
      progressPct: snap.fePct,
      formulaKey: 'fe',
    },
    {
      id: 'fx-ret',
      label: 'Retorno Medio',
      main: partialReturn.main,
      sub: partialReturn.sub,
      accent: 'neutral',
      formulaKey: 'ret',
    },
  ];

  const chartPoints = useMemo(
    () => [{ ...initialSnap, label: 'S.O.' }, ...sim.snapshots],
    [initialSnap, sim.snapshots]
  );

  const ganttRevealedDeci = isInitial
    ? 0
    : isComplete
      ? sim.maxDeci
      : Math.min(sim.maxDeci, snap.tDeci + 1);

  const timeRows =
    tableMode === 'events'
      ? sim.transitions.map((tr) => ({
          lbl: `${formatDeci(tr.startDeci)}–${formatDeci(tr.endDeci)}`,
          s: tr.snap,
        }))
      : sim.snapshots.map((s) => ({ lbl: formatDeci(s.tDeci), s }));

  return (
    <section
      aria-label="Módulo de Particiones Fijas"
      className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start"
    >
      {/* Rail de configuración */}
      {!presentationMode && (
        <aside className="lg:col-span-4 xl:col-span-3 bg-surface border border-hairline rounded-2xl p-4 space-y-4 no-print">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-bold uppercase tracking-wider text-muted">
              Escenario Fijo
            </span>
            <div className="flex gap-1">
              {(['taller1', 'fixedRR', 'fixed15'] as const).map((k) => (
                <button
                  key={k}
                  type="button"
                  onClick={() => loadPreset(k)}
                  className={`px-2 py-1 rounded-md text-[11px] font-semibold transition-colors ${
                    activePreset === k
                      ? 'bg-accent text-white'
                      : 'border border-hairline text-ink hover:bg-subtle'
                  }`}
                >
                  {FIXED_PRESETS[k].label}
                </button>
              ))}
            </div>
          </div>

          <label className="block">
            <span className="block text-[10px] font-semibold uppercase text-muted mb-1">
              S.O. (K)
            </span>
            <input
              type="number"
              inputMode="numeric"
              min={0}
              value={osSize}
              onChange={(e) => {
                setActivePreset(null);
                setOsSize(Math.max(0, parseInt(e.target.value, 10) || 0));
              }}
              className="no-spinner w-full rounded-lg bg-subtle border border-hairline px-2.5 py-1.5 text-xs font-mono"
            />
          </label>

          <FixedPartitionEditor
            osSize={osSize}
            partSizes={partSizes}
            onChange={(next) => {
              setActivePreset(null);
              setPartSizes(next);
            }}
            onNotify={onNotify}
          />

          <div className="grid grid-cols-2 gap-2">
            <label className="block">
              <span className="block text-[10px] font-semibold uppercase text-muted mb-1">
                Ajuste Memoria
              </span>
              <select
                value={fitAlgo}
                onChange={(e) => setFitAlgo(e.target.value as FixedFitAlgo)}
                className="w-full rounded-lg bg-subtle border border-hairline px-2 py-1.5 text-xs font-medium"
              >
                <option value="best">Mejor Ajuste</option>
                <option value="first">Primer Ajuste</option>
                <option value="worst">Peor Ajuste</option>
              </select>
            </label>
            <label className="block">
              <span className="block text-[10px] font-semibold uppercase text-muted mb-1">
                Planificación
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

          {schedPolicy === 'RR' && (
            <label className="block">
              <span className="block text-[10px] font-semibold uppercase text-muted mb-1">
                Quantum (s)
              </span>
              <input
                type="number"
                step="0.1"
                min={0.1}
                value={quantumText}
                onChange={(e) => setQuantumText(e.target.value)}
                className="no-spinner w-full rounded-lg bg-subtle border border-hairline px-2 py-1.5 text-xs font-mono"
              />
            </label>
          )}

          <JobEditorList
            mode="memory"
            jobs={jobs}
            rejectedIds={rejectedIds}
            onUpdateJob={handleUpdateJob}
            onAddJob={handleAddJob}
            onRemoveJob={handleRemoveJob}
            onOpenImport={() => setImportOpen(true)}
            onRandomize={handleRandomizeJobs}
            onClear={handleClearJobs}
          />
        </aside>
      )}

      {/* Escenario Principal */}
      <div className={`${presentationMode ? 'lg:col-span-12' : 'lg:col-span-8 xl:col-span-9'} space-y-4`}>
        <KpiStrip items={kpis} columns={5} />

        <TimelineBar
          index={playback.index}
          maxIndex={sim.snapshots.length}
          currentLabel={timeLabel}
          maxLabel={`${formatDeci(sim.maxDeci)}s`}
          isPlaying={playback.isPlaying}
          speed={playback.speed}
          onStep={playback.step}
          onTogglePlay={playback.togglePlay}
          onSeek={playback.seek}
          onChangeSpeed={playback.setSpeed}
          subTabs={{
            ariaLabel: 'Vistas de particiones fijas',
            value: subView,
            onChange: setSubView,
            options: [
              { id: 'live', label: 'En Vivo' },
              { id: 'table', label: 'Tablas' },
              { id: 'compare', label: 'Comparar 3' },
            ],
          }}
        />

        <EventNarrator timeLabel={timeLabel} events={snap.events} />

        {subView === 'live' && (
          <div className="grid grid-cols-1 xl:grid-cols-12 gap-4">
            <div className="xl:col-span-5 bg-surface border border-hairline rounded-2xl p-4 space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-bold uppercase tracking-wider text-muted">
                  Mapa Físico de Memoria
                </h3>
                <span className="font-mono text-[11px] font-semibold text-muted">
                  {sim.totalMem}K Total
                </span>
              </div>

              <FixedMemoryMap
                osSize={sim.osSize}
                totalMem={sim.totalMem}
                snapshot={snap}
              />

              <MemoryDonut
                total={sim.totalMem}
                occ={snap.occ}
                fi={snap.fi}
                free={snap.freeMem}
              />
            </div>

            <div className="xl:col-span-7 bg-surface border border-hairline rounded-2xl p-4 space-y-4">
              <EvolutionChart
                snapshots={chartPoints}
                totalMem={sim.totalMem}
                unit={unit}
                onChangeUnit={setUnit}
                activeIdx={playback.index}
                revealedIdx={playback.index}
                onSelect={playback.seek}
              />

              <FixedGantt
                parts={sim.parts}
                maxDeci={sim.maxDeci}
                currentDeci={isInitial ? 0 : snap.tDeci}
                revealedDeci={ganttRevealedDeci}
                timeLabel={timeLabel}
                onSelectDeci={(d) => {
                  const idx = sim.snapshots.findIndex((x) => x.tDeci === d);
                  if (idx >= 0) playback.seek(idx + 1);
                }}
              />
            </div>
          </div>
        )}

        {subView === 'table' && (
          <div className="space-y-4">
            <div className="bg-surface border border-hairline rounded-2xl p-4 space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-bold uppercase tracking-wider text-muted">
                  Secuencia de Estados de Memoria
                </h3>
                <span className="text-[11px] text-muted">
                  Haz clic en una tarjeta para inspeccionar en vivo
                </span>
              </div>
              <div className="flex gap-2.5 overflow-x-auto studio-scroll pb-1">
                {sim.transitions.map((tr) => {
                  const s = tr.snap;
                  const idx = sim.snapshots.findIndex((x) => x.tDeci === s.tDeci);
                  return (
                    <button
                      key={`${tr.startDeci}-${tr.endDeci}`}
                      type="button"
                      onClick={() => {
                        playback.seek(idx >= 0 ? idx + 1 : 0);
                        setSubView('live');
                      }}
                      className="min-w-[140px] text-left rounded-xl border border-hairline bg-subtle p-2.5 hover:border-accent transition-colors shrink-0"
                    >
                      <div className="font-mono text-[11px] font-bold text-ink mb-1.5">
                        t={formatDeci(tr.startDeci)}–{formatDeci(tr.endDeci)}s
                      </div>
                      <div className="space-y-1 text-[10px] font-mono">
                        {s.partStates.map((p) => (
                          <div
                            key={p.name}
                            className="flex justify-between px-1.5 py-0.5 rounded text-white"
                            style={{
                              background: p.jobId !== null ? getProcessColor(p.colorIdx) : '#64748b',
                            }}
                          >
                            <span>{p.jobId !== null ? `T${p.jobId}` : 'Libre'}</span>
                            <span>{p.jobId !== null ? `${p.jobSize}K` : `${p.size}K`}</span>
                          </div>
                        ))}
                      </div>
                      <div className="mt-1.5 text-[10px] font-mono text-muted flex justify-between">
                        <span>FI:{s.fi}K</span>
                        <span>{s.occPct.toFixed(0)}%</span>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="grid grid-cols-1 xl:grid-cols-12 gap-4">
              <div className="xl:col-span-7 bg-surface border border-hairline rounded-2xl p-4 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-muted">
                    Indicadores por Instante (K y %)
                  </h3>
                  <div className="inline-flex rounded-lg bg-canvas p-0.5 border border-hairline text-[11px]">
                    <button
                      type="button"
                      onClick={() => setTableMode('events')}
                      className={`px-2.5 py-0.5 rounded font-semibold ${
                        tableMode === 'events' ? 'bg-surface text-ink shadow-xs' : 'text-muted'
                      }`}
                    >
                      Cambios
                    </button>
                    <button
                      type="button"
                      onClick={() => setTableMode('ticks')}
                      className={`px-2.5 py-0.5 rounded font-semibold ${
                        tableMode === 'ticks' ? 'bg-surface text-ink shadow-xs' : 'text-muted'
                      }`}
                    >
                      0.1s
                    </button>
                  </div>
                </div>

                <ResponsiveTable caption="Indicadores cuantitativos y porcentuales por instante">
                  <thead className="border-b border-hairline text-[10px] font-sans uppercase text-muted">
                    <tr>
                      <th className="py-2 px-2">t (s)</th>
                      <th className="py-2 px-2">Ocupado</th>
                      <th className="py-2 px-2">Libre</th>
                      <th className="py-2 px-2 text-fi">Frag. Int</th>
                      <th className="py-2 px-2 text-fe">Frag. Ext</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-hairline">
                    {timeRows.map(({ lbl, s }) => (
                      <tr key={lbl}>
                        <th className="py-1.5 px-2 font-semibold text-ink">{lbl}</th>
                        <td data-label="Ocupado" className="py-1.5 px-2">
                          {s.occ}K <span className="text-muted">({s.occPct.toFixed(1)}%)</span>
                        </td>
                        <td data-label="Libre" className="py-1.5 px-2">
                          {s.freeMem}K <span className="text-muted">({s.freePct.toFixed(1)}%)</span>
                        </td>
                        <td data-label="Frag. Int" className="py-1.5 px-2 text-fi">
                          {s.fi}K ({s.fiPct.toFixed(1)}%)
                        </td>
                        <td data-label="Frag. Ext" className="py-1.5 px-2 text-fe">
                          {s.fe}K ({s.fePct.toFixed(1)}%)
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </ResponsiveTable>
              </div>

              <div className="xl:col-span-5 bg-surface border border-hairline rounded-2xl p-4 space-y-3">
                <h3 className="text-xs font-bold uppercase tracking-wider text-muted">
                  Retorno y Espera por Trabajo
                </h3>
                <ResponsiveTable caption="Resultados por trabajo en particiones fijas">
                  <thead className="border-b border-hairline text-[10px] font-sans uppercase text-muted">
                    <tr>
                      <th className="py-2 px-2">ID</th>
                      <th className="py-2 px-2">Part.</th>
                      <th className="py-2 px-2">Intervalo</th>
                      <th className="py-2 px-2">Retorno</th>
                      <th className="py-2 px-2 text-fi">FI</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-hairline">
                    {sim.jobs.map((j) => {
                      if (j.rejected) {
                        return (
                          <tr key={j.id} className="text-fi">
                            <th className="py-1.5 px-2 font-bold">T{j.id}</th>
                            <td colSpan={4} className="py-1.5 px-2">
                              Excede partición máxima
                            </td>
                          </tr>
                        );
                      }
                      const p = j.assignedPart !== null ? sim.parts[j.assignedPart] : undefined;
                      const ret = ((j.endDeci ?? 0) - j.arrDeci) / 10;
                      return (
                        <tr key={j.id}>
                          <th className="py-1.5 px-2 font-bold text-ink">
                            T{j.id} <span className="text-muted font-normal">{j.size}K</span>
                          </th>
                          <td data-label="Partición" className="py-1.5 px-2">
                            {p ? p.name : '—'}
                          </td>
                          <td data-label="Intervalo" className="py-1.5 px-2 text-muted">
                            {j.firstStartDeci !== null && j.endDeci !== null
                              ? `${formatDeci(j.firstStartDeci)}–${formatDeci(j.endDeci)}s`
                              : '—'}
                          </td>
                          <td data-label="Retorno" className="py-1.5 px-2 font-bold text-ink">
                            {ret.toFixed(1)}s
                          </td>
                          <td data-label="FI" className="py-1.5 px-2 text-fi">
                            {p ? p.size - j.size : 0}K
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </ResponsiveTable>
              </div>
            </div>
          </div>
        )}

        {subView === 'compare' && (
          <FixedCompareView
            config={config}
            jobs={jobs}
            playbackIndex={playback.index}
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
