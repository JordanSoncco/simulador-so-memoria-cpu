import { useEffect, useMemo, useState } from 'react';
import { BarChart3 } from 'lucide-react';
import { CPU_PRESETS } from '../../../data/presets';
import { CPU_POLICIES, simulateCpu } from '../../../engines/cpuScheduler';
import { usePlayback } from '../../../hooks/usePlayback';
import type { CpuAlgo, CpuProcessInput } from '../../../types/simulation';
import { downloadCsv, parseImportRows } from '../../../utils/csv';
import { EventNarrator } from '../../common/EventNarrator';
import { ImportDialog } from '../../common/ImportDialog';
import { JobEditorList } from '../../common/JobEditorList';
import { TimelineBar } from '../../common/TimelineBar';
import { KpiStrip, type KpiCardData } from '../../layout/KpiStrip';
import { CpuCompareDialog } from './CpuCompareDialog';
import { CpuGantt2D } from './CpuGantt2D';
import { CpuMetricsAndFormulas } from './CpuMetricsAndFormulas';

interface CpuModuleProps {
  active: boolean;
  presentationMode: boolean;
  onNotify: (msg: string) => void;
  registerExport: (fn: () => void) => void;
}

export function CpuModule({
  active,
  presentationMode,
  onNotify,
  registerExport,
}: CpuModuleProps) {
  const [presetKey, setPresetKey] = useState<'classic' | 'p15' | 'p25' | null>('classic');
  const [algo, setAlgo] = useState<CpuAlgo>('FCFS');
  const [quantum, setQuantum] = useState(2);
  const [procs, setProcs] = useState<CpuProcessInput[]>(() => CPU_PRESETS.classic());
  const [importOpen, setImportOpen] = useState(false);
  const [compareOpen, setCompareOpen] = useState(false);

  const safeQ = Math.max(1, quantum);
  const sim = useMemo(() => simulateCpu(procs, algo, safeQ), [procs, algo, safeQ]);

  const playback = usePlayback({
    maxIndex: sim.totalTime,
    initialIndex: 0,
    baseIntervalMs: 320,
    enableKeyboard: active,
  });

  // Al cambiar política, quantum o procesos, reiniciar a t=0 para iniciar desde 0%
  useEffect(() => {
    playback.seek(0);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [algo, safeQ, procs]);

  useEffect(() => {
    if (!active) playback.stop();
  }, [active, playback.stop]);

  useEffect(() => {
    if (!active) return;
    registerExport(() => {
      const rows = [
        'Proceso,T.LL,T.S.,T.F.,T.R.,T.E.',
        ...sim.results.map(
          (p) => `${p.id},${p.arrival},${p.burst},${p.end ?? ''},${p.tr},${p.te}`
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
    }));
    setPresetKey(null);
    setProcs(generated);
    onNotify(`${count} procesos aleatorios generados`);
  };

  const handleClearProcs = () => {
    setPresetKey(null);
    setProcs([{ id: 'P1', arrival: 0, burst: 4 }]);
    onNotify('Lista reiniciada con 1 proceso');
  };

  const handleImportText = (raw: string) => {
    const rows = parseImportRows(raw);
    const parsed: CpuProcessInput[] = rows.map(({ cols }, i) => ({
      id: Number.isNaN(Number(cols[0])) ? cols[0] : `P${i + 1}`,
      arrival: Math.max(0, parseInt(cols[1] ?? '0', 10) || 0),
      burst: Math.max(1, parseInt(cols[2] ?? '3', 10) || 3),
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
    : [
        {
          kind: 'idle' as const,
          text: 'Vista previa en t=0. Presiona Reproducir o › para iniciar paso a paso.',
        },
      ];

  const liveMetrics = useMemo(() => {
    const t = playback.index;
    const slice = sim.ticks.slice(0, t);
    const busy = slice.filter((tk) => tk.id !== null).length;
    const cpuUtil = t > 0 ? (busy / t) * 100 : 0;

    let switches = 0;
    let lastProc: string | null = null;
    for (const tk of slice) {
      if (tk.id && lastProc && tk.id !== lastProc) switches += 1;
      if (tk.id) lastProc = tk.id;
    }

    const finished = sim.results.filter((p) => p.end !== null && p.end <= t);
    const allDone = t >= sim.totalTime && sim.results.length > 0;
    const avgTR = finished.length
      ? (finished.reduce((s, p) => s + p.tr, 0) / finished.length).toFixed(2)
      : '—';
    const avgTE = finished.length
      ? (finished.reduce((s, p) => s + p.te, 0) / finished.length).toFixed(2)
      : '—';

    return {
      cpuUtil,
      switches,
      avgTR,
      avgTE,
      finCount: finished.length,
      totalCount: sim.results.length,
      allDone,
    };
  }, [playback.index, sim]);

  const kpis: KpiCardData[] = [
    {
      id: 'cpu-tr',
      label: 'Retorno Prom. (TR̄)',
      main: liveMetrics.avgTR,
      sub: liveMetrics.allDone ? 'u.t.' : `${liveMetrics.finCount}/${liveMetrics.totalCount} fin.`,
      accent: 'occ',
      formulaKey: 'ret',
    },
    {
      id: 'cpu-te',
      label: 'Espera Prom. (TĒ)',
      main: liveMetrics.avgTE,
      sub: liveMetrics.allDone ? 'u.t.' : `${liveMetrics.finCount}/${liveMetrics.totalCount} fin.`,
      accent: 'free',
      formulaKey: 'wait',
    },
    {
      id: 'cpu-util',
      label: 'Uso de CPU',
      main: `${liveMetrics.cpuUtil.toFixed(1)}%`,
      sub: `${playback.index}/${sim.totalTime} u.t.`,
      accent: 'free',
      progressPct: liveMetrics.cpuUtil,
      formulaKey: 'cpuUtil',
    },
    {
      id: 'cpu-ctx',
      label: 'Cambios Ctx',
      main: String(liveMetrics.switches),
      sub: algo === 'RR' ? `RR (q=${safeQ})` : algo,
      accent: 'neutral',
      formulaKey: 'switches',
    },
  ];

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
                {CPU_POLICIES.map((p) => (
                  <option key={p.key} value={p.key}>
                    {p.label}
                  </option>
                ))}
              </select>
            </label>

            {algo === 'RR' && (
              <label className="block">
                <span className="block text-[10px] font-semibold uppercase text-muted mb-1">
                  Quantum (q u.t.)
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

            <button
              type="button"
              onClick={() => setCompareOpen(true)}
              className="w-full h-8 rounded-lg border border-hairline bg-subtle/70 text-ink text-xs font-semibold inline-flex items-center justify-center gap-1.5 hover:border-accent hover:text-accent transition-colors"
            >
              <BarChart3 className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Comparar 4 políticas</span>
            </button>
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
        <KpiStrip items={kpis} columns={4} />

        <div className="flex flex-col xl:flex-row xl:items-center gap-3">
          <div className="flex-1 min-w-0">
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
            />
          </div>

          <button
            type="button"
            onClick={() => setCompareOpen(true)}
            className="no-print shrink-0 h-[52px] px-4 rounded-2xl bg-surface border border-hairline text-xs font-bold text-ink inline-flex items-center justify-center gap-2 hover:border-accent hover:text-accent transition-colors"
          >
            <BarChart3 className="w-4 h-4 text-accent" aria-hidden="true" />
            <span>Comparar 4</span>
          </button>
        </div>

        <EventNarrator timeLabel={`t=${playback.index}`} events={tickEvents} />

        <CpuGantt2D
          algo={algo}
          quantum={safeQ}
          sim={sim}
          currentTime={playback.index}
          onSeekTime={playback.seek}
          onNotify={onNotify}
        />

        <CpuMetricsAndFormulas sim={sim} currentTime={playback.index} />
      </div>

      <ImportDialog
        open={importOpen}
        target="cpu"
        onClose={() => setImportOpen(false)}
        onConfirmText={handleImportText}
      />

      <CpuCompareDialog
        open={compareOpen}
        procs={procs}
        activeAlgo={algo}
        quantum={safeQ}
        onSelectAlgo={(nextAlgo) => {
          setAlgo(nextAlgo);
          onNotify(`Política cambiada a ${nextAlgo}`);
        }}
        onClose={() => setCompareOpen(false)}
      />
    </section>
  );
}
