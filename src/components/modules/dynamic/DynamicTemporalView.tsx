import { useMemo, useState } from 'react';
import { simulateDynamicTemporal } from '../../../engines/dynamicMemory';
import { usePlayback } from '../../../hooks/usePlayback';
import type {
  DynamicFitAlgo,
  DynamicSnapshot,
  DynamicTemporalConfig,
  DynamicTemporalResult,
  MemoryJobInput,
} from '../../../types/simulation';
import { formatDeci, getProcessColor } from '../../../utils/colors';
import { EventNarrator } from '../../common/EventNarrator';
import { EvolutionChart } from '../../common/EvolutionChart';
import { MemoryDonut } from '../../common/MemoryDonut';
import { ResponsiveTable } from '../../common/ResponsiveTable';
import { TimelineBar } from '../../common/TimelineBar';
import { KpiStrip, type KpiCardData } from '../../layout/KpiStrip';
import { DynamicGantt } from './DynamicGantt';
import { DynamicMemoryBar } from './DynamicMemoryBar';

interface DynamicTemporalViewProps {
  config: DynamicTemporalConfig;
  jobs: MemoryJobInput[];
  sim: DynamicTemporalResult;
  playback: ReturnType<typeof usePlayback>;
}

type DynamicSubView = 'live' | 'table' | 'compare';

const ALGOS: Array<{ key: DynamicFitAlgo; label: string }> = [
  { key: 'first', label: 'Primer Ajuste' },
  { key: 'best', label: 'Mejor Ajuste' },
  { key: 'worst', label: 'Peor Ajuste' },
];

export function DynamicTemporalView({
  config,
  jobs,
  sim,
  playback,
}: DynamicTemporalViewProps) {
  const [subView, setSubView] = useState<DynamicSubView>('live');
  const [unit, setUnit] = useState<'pct' | 'kb'>('pct');
  const [tableMode, setTableMode] = useState<'events' | 'ticks'>('events');

  const initialSnap: DynamicSnapshot = useMemo(() => {
    const freeMem = Math.max(0, sim.totalMem - sim.osSize);
    const blocks: DynamicSnapshot['blocks'] = [];
    if (sim.osSize > 0) {
      blocks.push({
        name: 'S.O.',
        base: 0,
        size: sim.osSize,
        status: 'allocated',
        colorIdx: -1,
        isOS: true,
      });
    }
    if (freeMem > 0) {
      blocks.push({
        name: 'Libre',
        base: sim.osSize,
        size: freeMem,
        status: 'free',
        colorIdx: -1,
      });
    }
    return {
      tDeci: -1,
      blocks,
      wait: [],
      holeCount: freeMem > 0 ? 1 : 0,
      blocked: false,
      occ: sim.osSize,
      occPct: sim.totalMem > 0 ? (sim.osSize / sim.totalMem) * 100 : 0,
      freeMem,
      freePct: sim.totalMem > 0 ? (freeMem / sim.totalMem) * 100 : 0,
      fi: 0,
      fiPct: 0,
      fe: 0,
      fePct: 0,
      note: 'Solo S.O. en memoria',
      events: [
        {
          kind: 'idle',
          text: `Estado inicial: solo el S.O. (${sim.osSize}K) reside en RAM. Presiona Reproducir o › para iniciar.`,
        },
      ],
    };
  }, [sim.osSize, sim.totalMem]);

  const isInitial = playback.index === 0;
  const isComplete = sim.snapshots.length > 0 && playback.index >= sim.snapshots.length;
  const snap = isInitial ? initialSnap : (sim.snapshots[playback.index - 1] ?? initialSnap);
  const timeLabel = isInitial ? 'Inicio (S.O.)' : `t=${formatDeci(snap.tDeci)}s`;

  const partialReturn = useMemo(() => {
    if (isInitial) return { main: '—', sub: 'Sin iniciar' };
    if (isComplete) {
      return {
        main: `${sim.avgReturn.toFixed(3)}s`,
        sub: `${snap.holeCount} hueco(s)`,
      };
    }
    const valid = sim.jobs.filter((j) => !j.rejected);
    const done = valid.filter((j) => j.endDeci !== null && j.endDeci <= snap.tDeci);
    if (!done.length) {
      return { main: '—', sub: `0/${valid.length} fin. · ${snap.holeCount}h` };
    }
    const avg =
      done.reduce((s, j) => s + (j.endDeci! - j.arrDeci), 0) / done.length / 10;
    return {
      main: `${avg.toFixed(3)}s`,
      sub: `${done.length}/${valid.length} fin. · ${snap.holeCount}h`,
    };
  }, [isInitial, isComplete, sim.avgReturn, sim.jobs, snap.tDeci, snap.holeCount]);

  const chartPoints = useMemo(
    () => [{ ...initialSnap, label: 'S.O.' }, ...sim.snapshots],
    [initialSnap, sim.snapshots]
  );

  const ganttRevealedDeci = isInitial
    ? 0
    : isComplete
      ? sim.maxDeci
      : Math.min(sim.maxDeci, snap.tDeci + 1);

  const timeRows = useMemo(() => {
    return tableMode === 'events'
      ? sim.transitions.map((tr) => ({
          lbl: `${formatDeci(tr.startDeci)}–${formatDeci(tr.endDeci)}s`,
          s: tr.snap,
        }))
      : sim.snapshots.map((s) => ({
          lbl: `${formatDeci(s.tDeci)}s`,
          s,
        }));
  }, [tableMode, sim]);

  const kpis: KpiCardData[] = [
    {
      id: 'dt-occ',
      label: 'Ocupado',
      main: `${snap.occ}K`,
      sub: `${snap.occPct.toFixed(1)}%`,
      accent: 'occ',
      progressPct: snap.occPct,
      formulaKey: 'occ',
    },
    {
      id: 'dt-free',
      label: 'Libre',
      main: `${snap.freeMem}K`,
      sub: `${snap.freePct.toFixed(1)}%`,
      accent: 'free',
      progressPct: snap.freePct,
      formulaKey: 'free',
    },
    {
      id: 'dt-fi',
      label: 'Frag. Interna',
      main: '0K',
      sub: '0.0%',
      accent: 'neutral',
      progressPct: 0,
      formulaKey: 'fi',
    },
    {
      id: 'dt-fe',
      label: 'Frag. Externa',
      main: `${snap.fe}K`,
      sub: `${snap.fePct.toFixed(1)}%`,
      accent: 'fe',
      progressPct: snap.fePct,
      formulaKey: 'fe',
    },
    {
      id: 'dt-ret',
      label: 'Retorno Medio',
      main: partialReturn.main,
      sub: partialReturn.sub,
      accent: 'neutral',
      formulaKey: 'ret',
    },
  ];

  const compareSims = useMemo(() => {
    if (subView !== 'compare') return [];
    return ALGOS.map((a) => ({
      ...a,
      result: simulateDynamicTemporal({ ...config, fitAlgo: a.key, jobsInput: jobs }),
    }));
  }, [subView, config, jobs]);

  return (
    <div className="space-y-4">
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
          ariaLabel: 'Vistas de particiones dinámicas',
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
        <div className="space-y-4">
          <div className="bg-surface border border-hairline rounded-2xl p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-xs font-bold uppercase tracking-wider text-muted">
                Mapa Físico Dinámico ({sim.totalMem}K)
              </h3>
              <span className="font-mono text-xs text-muted">{snap.note}</span>
            </div>

            <div className="pt-2">
              <DynamicMemoryBar
                blocks={snap.blocks}
                totalMem={sim.totalMem}
              />
            </div>

            <div className="flex flex-wrap items-center gap-2 text-xs pt-2 border-t border-hairline">
              <span className="text-[11px] font-bold uppercase text-muted">Cola de Espera:</span>
              {snap.wait.length ? (
                snap.wait.map((w) => (
                  <span
                    key={w.id}
                    className={`px-2 py-0.5 rounded-md border font-mono text-[11px] ${
                      w.blocked
                        ? 'bg-fe/15 border-fe/40 text-fe font-bold'
                        : 'bg-subtle border-hairline text-ink'
                    }`}
                    title={
                      w.blocked
                        ? 'Bloqueado por fragmentación externa: memoria libre total alcanza, pero no hay hueco contiguo suficiente'
                        : 'Esperando turno o espacio'
                    }
                  >
                    T{w.id} ({w.size}K){w.blocked ? ' ⚠ Bloq.' : ''}
                  </span>
                ))
              ) : (
                <span className="text-muted">Vacía</span>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 items-start">
            <div className="xl:col-span-4 bg-surface border border-hairline rounded-2xl p-4 space-y-3">
              <h3 className="text-xs font-bold uppercase tracking-wider text-muted">
                Distribución en {timeLabel}
              </h3>
              <MemoryDonut
                total={sim.totalMem}
                occ={snap.occ}
                fi={0}
                free={snap.freeMem}
                showInternalFrag={false}
              />
              <div className="grid grid-cols-2 gap-2 text-xs font-mono">
                <div className="bg-subtle border border-hairline rounded-xl px-3 py-2 flex items-center justify-between">
                  <span className="font-sans text-muted">Huecos:</span>
                  <strong className="text-ink">{snap.holeCount}</strong>
                </div>
                <div className="bg-subtle border border-hairline rounded-xl px-3 py-2 flex items-center justify-between">
                  <span className="font-sans text-muted">Compact.:</span>
                  <strong className="text-ink">{isInitial ? 0 : sim.compactions}</strong>
                </div>
              </div>
            </div>

            <div className="xl:col-span-8 bg-surface border border-hairline rounded-2xl p-4">
              <EvolutionChart
                snapshots={chartPoints}
                totalMem={sim.totalMem}
                unit={unit}
                onChangeUnit={setUnit}
                activeIdx={playback.index}
                revealedIdx={playback.index}
                onSelect={playback.seek}
                showInternalFrag={false}
                title="Evolución de Ocupación y Fragmentación Externa"
              />
            </div>
          </div>

          <div className="bg-surface border border-hairline rounded-2xl p-4">
            <DynamicGantt
              jobs={sim.jobs}
              snapshots={sim.snapshots}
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
            <div className="flex flex-wrap items-center justify-between gap-2">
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
                    className="min-w-[152px] text-left rounded-xl border border-hairline bg-subtle p-2.5 hover:border-accent transition-colors shrink-0"
                  >
                    <div className="font-mono text-[11px] font-bold text-ink mb-1.5">
                      t={formatDeci(tr.startDeci)}–{formatDeci(tr.endDeci)}s
                    </div>
                    <div className="space-y-1 text-[10px] font-mono">
                      {s.blocks.map((b, bi) =>
                        b.status === 'free' ? (
                          <div
                            key={`free-${b.base}-${bi}`}
                            className="flex justify-between px-1.5 py-0.5 rounded bg-free/15 text-free border border-free/30"
                          >
                            <span>Libre</span>
                            <span>{b.size}K</span>
                          </div>
                        ) : (
                          <div
                            key={`${b.name}-${b.base}-${bi}`}
                            className="flex justify-between px-1.5 py-0.5 rounded text-white"
                            style={{
                              background: b.isOS ? '#475569' : getProcessColor(b.colorIdx),
                            }}
                          >
                            <span>{b.name}</span>
                            <span>{b.size}K</span>
                          </div>
                        )
                      )}
                    </div>
                    <div className="mt-1.5 text-[10px] font-mono text-muted flex justify-between">
                      <span>FE:{s.fe}K</span>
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

              <ResponsiveTable caption="Indicadores cuantitativos y porcentuales por instante en particiones dinámicas">
                <thead className="border-b border-hairline text-[10px] font-sans uppercase text-muted">
                  <tr>
                    <th className="py-2 px-2">t (s)</th>
                    <th className="py-2 px-2">Ocupado</th>
                    <th className="py-2 px-2">Libre</th>
                    <th className="py-2 px-2">FI</th>
                    <th className="py-2 px-2 text-fe">Frag. Ext</th>
                    <th className="py-2 px-2">Huecos</th>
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
                      <td data-label="FI" className="py-1.5 px-2 text-muted">
                        0K (0.0%)
                      </td>
                      <td data-label="Frag. Ext" className="py-1.5 px-2 text-fe">
                        {s.fe}K ({s.fePct.toFixed(1)}%)
                      </td>
                      <td data-label="Huecos" className="py-1.5 px-2">
                        {s.holeCount}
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
              <ResponsiveTable caption="Resultados de retorno y espera por trabajo en particiones dinámicas">
                <thead className="border-b border-hairline text-[10px] font-sans uppercase text-muted">
                  <tr>
                    <th className="py-2 px-2">ID</th>
                    <th className="py-2 px-2">Intervalo</th>
                    <th className="py-2 px-2">Retorno</th>
                    <th className="py-2 px-2">Espera</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-hairline">
                  {sim.jobs.map((j) => {
                    if (j.rejected) {
                      return (
                        <tr key={j.id} className="text-fi">
                          <th className="py-1.5 px-2 font-bold">
                            T{j.id} <span className="font-normal">{j.size}K</span>
                          </th>
                          <td colSpan={3} className="py-1.5 px-2">
                            Excede RAM de usuario
                          </td>
                        </tr>
                      );
                    }
                    const ret = ((j.endDeci ?? 0) - j.arrDeci) / 10;
                    const wait = ((j.endDeci ?? 0) - j.arrDeci - j.durDeci) / 10;
                    return (
                      <tr key={j.id}>
                        <th className="py-1.5 px-2 font-bold text-ink">
                          T{j.id} <span className="text-muted font-normal">{j.size}K</span>
                        </th>
                        <td data-label="Intervalo" className="py-1.5 px-2 text-muted">
                          {j.firstStartDeci !== null && j.endDeci !== null
                            ? `${formatDeci(j.firstStartDeci)}–${formatDeci(j.endDeci)}s`
                            : '—'}
                        </td>
                        <td data-label="Retorno" className="py-1.5 px-2 font-bold text-ink">
                          {ret.toFixed(1)}s
                        </td>
                        <td data-label="Espera" className="py-1.5 px-2">
                          {Math.max(0, wait).toFixed(1)}s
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
        <div className="space-y-4">
          <div className="bg-surface border border-hairline rounded-2xl p-4 space-y-3">
            <h3 className="text-xs font-bold uppercase tracking-wider text-muted">
              Comparador Visual Sincronizado 3-en-1 ({timeLabel})
            </h3>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
              {compareSims.map(({ key, label, result }) => {
                const s = isInitial
                  ? initialSnap
                  : result.snapshots[Math.min(playback.index - 1, result.snapshots.length - 1)];
                const isActive = key === config.fitAlgo;
                return (
                  <div
                    key={key}
                    className={`rounded-xl border p-3 space-y-2 ${
                      isActive ? 'border-accent bg-subtle/40' : 'border-hairline bg-canvas/40'
                    }`}
                  >
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-bold text-ink">{label}</span>
                      <span className="font-mono text-[11px] text-muted">
                        Oc:{s.occPct.toFixed(0)}% · FE:{s.fe}K · {s.holeCount}h
                      </span>
                    </div>
                    <DynamicMemoryBar
                      blocks={s.blocks}
                      totalMem={result.totalMem}
                      heightClass="h-12"
                    />
                  </div>
                );
              })}
            </div>
          </div>

          <div className="bg-surface border border-hairline rounded-2xl p-4 space-y-3">
            <h3 className="text-xs font-bold uppercase tracking-wider text-muted">
              Comparativa Global de 3 Políticas Dinámicas
            </h3>
            <ResponsiveTable caption="Comparativa entre Primer, Mejor y Peor Ajuste">
              <thead className="border-b border-hairline text-[10px] font-sans uppercase text-muted">
                <tr>
                  <th className="py-2.5 px-3">Política</th>
                  <th className="py-2.5 px-3">Retorno Medio</th>
                  <th className="py-2.5 px-3">Ocupación Media</th>
                  <th className="py-2.5 px-3 text-fe">Frag. Externa</th>
                  <th className="py-2.5 px-3">Compactaciones</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-hairline">
                {compareSims.map(({ key, label, result }) => (
                  <tr
                    key={key}
                    className={key === config.fitAlgo ? 'bg-subtle/70 font-semibold' : ''}
                  >
                    <th className="py-2.5 px-3 font-sans text-ink">{label}</th>
                    <td data-label="Retorno Medio" className="py-2.5 px-3">
                      {result.avgReturn.toFixed(3)}s
                    </td>
                    <td data-label="Ocupación" className="py-2.5 px-3">
                      {result.avgOcc.toFixed(1)}K ({result.avgOccPct.toFixed(1)}%)
                    </td>
                    <td data-label="Frag. Externa" className="py-2.5 px-3 text-fe">
                      {result.avgFE.toFixed(1)}K ({result.avgFEPct.toFixed(1)}%)
                    </td>
                    <td data-label="Compactaciones" className="py-2.5 px-3">
                      {result.compactions}
                    </td>
                  </tr>
                ))}
              </tbody>
            </ResponsiveTable>
          </div>
        </div>
      )}
    </div>
  );
}
