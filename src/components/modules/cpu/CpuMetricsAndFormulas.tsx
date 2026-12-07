import type { CpuSimResult } from '../../../types/simulation';
import { getCpuProcessPalette } from '../../../utils/colors';
import { ResponsiveTable } from '../../common/ResponsiveTable';

interface CpuMetricsAndFormulasProps {
  sim: CpuSimResult;
  currentTime: number;
}

function buildSumSeries(values: number[]): string {
  if (values.length === 0) return '0';
  if (values.length <= 6) return values.join(' + ');
  return `${values.slice(0, 4).join(' + ')} + … + ${values[values.length - 1]}`;
}

export function CpuMetricsAndFormulas({ sim, currentTime }: CpuMetricsAndFormulasProps) {
  const n = sim.results.length;
  const trSeries = buildSumSeries(sim.results.map((r) => r.tr));
  const teSeries = buildSumSeries(sim.results.map((r) => r.te));

  return (
    <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 items-stretch">
      {/* Cuadro de Métricas */}
      <div className="xl:col-span-7 bg-surface border border-hairline rounded-2xl p-4 space-y-3 flex flex-col">
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-xs font-bold uppercase tracking-wider text-muted">
            Cuadro de Métricas por Proceso
          </h3>
          <span className="font-mono text-[11px] text-muted">
            #P = {n} procesos
          </span>
        </div>

        <ResponsiveTable caption="Cuadro de métricas: T.LL, T.S., T.F., T.R. y T.E.">
          <thead className="border-b border-hairline text-[10px] font-sans uppercase text-muted">
            <tr>
              <th className="py-2 px-2">Proceso</th>
              <th className="py-2 px-2">T.LL</th>
              <th className="py-2 px-2">T.S.</th>
              <th className="py-2 px-2">T.F. (+)</th>
              <th className="py-2 px-2">T.R.</th>
              <th className="py-2 px-2">T.E.</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-hairline">
            {sim.results.map((p) => {
              const pal = getCpuProcessPalette(p.colorIdx);
              const finishedAtClock = p.end !== null && p.end <= currentTime;
              return (
                <tr
                  key={p.id}
                  className={finishedAtClock ? '' : 'opacity-65'}
                >
                  <th className="py-1.5 px-2 font-bold text-ink">
                    <span className="inline-flex items-center gap-2">
                      <span
                        className="w-2.5 h-2.5 rounded-full shrink-0 border"
                        style={{ background: pal.fill, borderColor: pal.stroke }}
                      />
                      <span>{p.id}</span>
                    </span>
                  </th>
                  <td data-label="T.LL" className="py-1.5 px-2">
                    {p.arrival}
                  </td>
                  <td data-label="T.S." className="py-1.5 px-2">
                    {p.burst}
                  </td>
                  <td data-label="T.F." className="py-1.5 px-2 font-semibold text-ink">
                    {p.end ?? '—'}
                  </td>
                  <td data-label="T.R." className="py-1.5 px-2 font-bold text-occ">
                    {p.tr}
                  </td>
                  <td data-label="T.E." className="py-1.5 px-2 font-bold text-free">
                    {p.te}
                  </td>
                </tr>
              );
            })}
          </tbody>
          <tfoot className="border-t-2 border-hairline bg-subtle/60 font-bold">
            <tr>
              <th className="py-2 px-2 text-ink font-sans text-[11px] uppercase">
                Totales / Prom.
              </th>
              <td className="py-2 px-2 text-muted">—</td>
              <td className="py-2 px-2 text-ink">{sim.sumBurst}</td>
              <td className="py-2 px-2 text-muted">{sim.totalTime} u.t.</td>
              <td className="py-2 px-2 text-occ">
                Σ={sim.sumTR} · {sim.avgTR.toFixed(2)}
              </td>
              <td className="py-2 px-2 text-free">
                Σ={sim.sumTE} · {sim.avgTE.toFixed(2)}
              </td>
            </tr>
          </tfoot>
        </ResponsiveTable>
      </div>

      {/* Fórmulas Matemáticas Paso a Paso */}
      <div className="xl:col-span-5 bg-surface border border-hairline rounded-2xl p-4 space-y-3.5 flex flex-col justify-between">
        <div className="space-y-3">
          <h3 className="text-xs font-bold uppercase tracking-wider text-muted">
            Fórmulas Matemáticas Paso a Paso
          </h3>

          <div className="grid grid-cols-2 gap-2 font-mono text-xs">
            <div className="rounded-xl bg-subtle border border-hairline px-3 py-2">
              <span className="font-bold text-occ">T.R.</span> = T.F. − T.LL
            </div>
            <div className="rounded-xl bg-subtle border border-hairline px-3 py-2">
              <span className="font-bold text-free">T.E.</span> = T.R. − T.S.
            </div>
          </div>

          {/* Fracción Retorno Promedio */}
          <div className="rounded-xl bg-subtle/70 border border-hairline p-3 space-y-1.5">
            <div className="text-[11px] font-bold uppercase tracking-wider text-muted">
              Retorno Promedio (TR̄ = Σ T.R. / #P)
            </div>
            <div className="flex flex-wrap items-center gap-2 font-mono text-xs text-ink">
              <span className="font-bold text-occ">TR̄ =</span>
              <div className="inline-flex flex-col items-center leading-tight">
                <span className="px-1.5 pb-0.5 border-b border-ink/50">{trSeries}</span>
                <span className="pt-0.5 text-[11px] text-muted">{n}</span>
              </div>
              <span>=</span>
              <div className="inline-flex flex-col items-center leading-tight">
                <span className="px-1.5 pb-0.5 border-b border-ink/50">{sim.sumTR}</span>
                <span className="pt-0.5 text-[11px] text-muted">{n}</span>
              </div>
              <span>=</span>
              <span className="font-bold text-occ">{sim.avgTR.toFixed(2)} u.t.</span>
            </div>
          </div>

          {/* Fracción Espera Promedio */}
          <div className="rounded-xl bg-subtle/70 border border-hairline p-3 space-y-1.5">
            <div className="text-[11px] font-bold uppercase tracking-wider text-muted">
              Espera Promedio (TĒ = Σ T.E. / #P)
            </div>
            <div className="flex flex-wrap items-center gap-2 font-mono text-xs text-ink">
              <span className="font-bold text-free">TĒ =</span>
              <div className="inline-flex flex-col items-center leading-tight">
                <span className="px-1.5 pb-0.5 border-b border-ink/50">{teSeries}</span>
                <span className="pt-0.5 text-[11px] text-muted">{n}</span>
              </div>
              <span>=</span>
              <div className="inline-flex flex-col items-center leading-tight">
                <span className="px-1.5 pb-0.5 border-b border-ink/50">{sim.sumTE}</span>
                <span className="pt-0.5 text-[11px] text-muted">{n}</span>
              </div>
              <span>=</span>
              <span className="font-bold text-free">{sim.avgTE.toFixed(2)} u.t.</span>
            </div>
          </div>
        </div>

        {/* 2 tarjetas destacadas de promedio */}
        <div className="grid grid-cols-2 gap-3 pt-1">
          <div className="rounded-xl border border-occ/30 bg-occ/5 px-3 py-2.5">
            <div className="text-[10px] font-bold uppercase tracking-wider text-muted">
              Retorno Prom. (TR̄)
            </div>
            <div className="font-mono text-lg font-bold text-occ tabular-nums">
              {sim.avgTR.toFixed(2)} <span className="text-xs font-medium text-muted">u.t.</span>
            </div>
          </div>
          <div className="rounded-xl border border-free/30 bg-free/5 px-3 py-2.5">
            <div className="text-[10px] font-bold uppercase tracking-wider text-muted">
              Espera Prom. (TĒ)
            </div>
            <div className="font-mono text-lg font-bold text-free tabular-nums">
              {sim.avgTE.toFixed(2)} <span className="text-xs font-medium text-muted">u.t.</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
