import { useMemo } from 'react';
import { simulateFixedMemory } from '../../../engines/fixedMemory';
import type {
  FixedConfig,
  FixedFitAlgo,
  FixedSimResult,
  FixedSnapshot,
  MemoryJobInput,
} from '../../../types/simulation';
import { formatDeci } from '../../../utils/colors';
import { ResponsiveTable } from '../../common/ResponsiveTable';
import { FixedMemoryMap } from './FixedMemoryMap';

interface FixedCompareViewProps {
  config: FixedConfig;
  jobs: MemoryJobInput[];
  playbackIndex: number;
}

const ALGOS: Array<{ key: FixedFitAlgo; label: string }> = [
  { key: 'best', label: 'Mejor Ajuste' },
  { key: 'first', label: 'Primer Ajuste' },
  { key: 'worst', label: 'Peor Ajuste' },
];

function buildInitialFixedSnapshot(sim: FixedSimResult): FixedSnapshot {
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
    events: [],
  };
}

export function FixedCompareView({
  config,
  jobs,
  playbackIndex,
}: FixedCompareViewProps) {
  const sims = useMemo(
    () =>
      ALGOS.map((a) => ({
        ...a,
        sim: simulateFixedMemory({ ...config, fitAlgo: a.key, jobsInput: jobs }),
      })),
    [config, jobs]
  );

  const bestReturn = Math.min(...sims.map((s) => s.sim.avgReturn));
  const lowestFI = Math.min(...sims.map((s) => s.sim.avgFI));

  const isInitial = playbackIndex === 0;
  const headerLabel = isInitial
    ? 'Inicio · Solo S.O.'
    : `t = ${formatDeci(
        Math.max(
          0,
          ...sims.map((s) => {
            const idx = Math.min(playbackIndex - 1, s.sim.snapshots.length - 1);
            return s.sim.snapshots[idx]?.tDeci ?? 0;
          })
        )
      )}s`;

  return (
    <div className="space-y-4">
      {/* Comparador Visual Sincronizado Lado a Lado */}
      <div className="bg-surface border border-hairline rounded-2xl p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-xs font-bold uppercase tracking-wider text-muted">
              Comparador Visual Sincronizado ({headerLabel})
            </h3>
            <p className="text-[11px] text-muted">
              Usa los controles temporales superiores para observar cómo asigna cada algoritmo en paralelo.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {sims.map(({ key, label, sim }) => {
            const snap = isInitial
              ? buildInitialFixedSnapshot(sim)
              : sim.snapshots[Math.min(playbackIndex - 1, sim.snapshots.length - 1)];
            const isActive = key === config.fitAlgo;
            const isOptimal = sim.avgReturn === bestReturn;

            return (
              <div
                key={key}
                className={`rounded-xl border p-3 space-y-2.5 ${
                  isActive ? 'border-accent bg-subtle/40' : 'border-hairline bg-canvas/40'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5">
                    <span className="text-xs font-bold text-ink">{label}</span>
                    {isActive && (
                      <span className="text-[10px] px-1.5 py-0.5 rounded bg-accent/15 text-accent font-semibold">
                        Activo
                      </span>
                    )}
                  </div>
                  {isOptimal && (
                    <span className="text-[10px] px-1.5 py-0.5 rounded bg-free/15 text-free font-semibold">
                      Óptimo
                    </span>
                  )}
                </div>

                <div className="grid grid-cols-3 gap-1.5 font-mono text-[10px] text-center">
                  <div className="rounded-lg bg-surface border border-hairline py-1 px-1">
                    <div className="text-muted">Ocupado</div>
                    <div className="font-bold text-occ">{snap.occPct.toFixed(0)}%</div>
                  </div>
                  <div className="rounded-lg bg-surface border border-hairline py-1 px-1">
                    <div className="text-muted">Frag. Int</div>
                    <div className="font-bold text-fi">{snap.fi}K</div>
                  </div>
                  <div className="rounded-lg bg-surface border border-hairline py-1 px-1">
                    <div className="text-muted">Frag. Ext</div>
                    <div className="font-bold text-fe">{snap.fe}K</div>
                  </div>
                </div>

                <FixedMemoryMap
                  osSize={sim.osSize}
                  totalMem={sim.totalMem}
                  snapshot={snap}
                  compact
                />
              </div>
            );
          })}
        </div>
      </div>

      {/* Tabla comparativa global */}
      <div className="bg-surface border border-hairline rounded-2xl p-4 space-y-3">
        <h3 className="text-xs font-bold uppercase tracking-wider text-muted">
          Resumen Comparativo de Métricas Promedio
        </h3>
        <ResponsiveTable caption="Comparativa entre Mejor, Primer y Peor Ajuste en particiones fijas">
          <thead className="border-b border-hairline text-[10px] font-sans uppercase text-muted">
            <tr>
              <th className="py-2.5 px-3">Algoritmo</th>
              <th className="py-2.5 px-3">Retorno Medio</th>
              <th className="py-2.5 px-3">Espera Media</th>
              <th className="py-2.5 px-3">Ocupación Media</th>
              <th className="py-2.5 px-3 text-fi">Frag. Interna</th>
              <th className="py-2.5 px-3 text-fe">Frag. Externa</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-hairline">
            {sims.map(({ key, label, sim }) => {
              const isOptimal = sim.avgReturn === bestReturn;
              const isMinFI = sim.avgFI === lowestFI;
              return (
                <tr
                  key={key}
                  className={key === config.fitAlgo ? 'bg-subtle/70 font-semibold' : ''}
                >
                  <th className="py-2.5 px-3 font-sans font-semibold text-ink">
                    {label}{' '}
                    {isOptimal && (
                      <span className="ml-1 text-[10px] px-1.5 py-0.5 rounded bg-free/15 text-free">
                        Óptimo TR
                      </span>
                    )}
                  </th>
                  <td data-label="Retorno Medio" className="py-2.5 px-3">
                    {sim.avgReturn.toFixed(4)}s
                  </td>
                  <td data-label="Espera Media" className="py-2.5 px-3">
                    {sim.avgWait.toFixed(4)}s
                  </td>
                  <td data-label="Ocupación Media" className="py-2.5 px-3">
                    {sim.avgOcc.toFixed(1)}K ({sim.avgOccPct.toFixed(1)}%)
                  </td>
                  <td data-label="Frag. Interna" className="py-2.5 px-3 text-fi">
                    {sim.avgFI.toFixed(1)}K ({sim.avgFIPct.toFixed(1)}%)
                    {isMinFI && ' ★'}
                  </td>
                  <td data-label="Frag. Externa" className="py-2.5 px-3 text-fe">
                    {sim.avgFE.toFixed(1)}K ({sim.avgFEPct.toFixed(1)}%)
                  </td>
                </tr>
              );
            })}
          </tbody>
        </ResponsiveTable>
      </div>
    </div>
  );
}
