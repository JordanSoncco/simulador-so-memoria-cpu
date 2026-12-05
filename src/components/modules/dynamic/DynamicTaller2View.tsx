import { useState } from 'react';
import { TALLER2_INITIAL_ALLOCATED } from '../../../data/presets';
import { allocate, fromAllocated } from '../../../engines/dynamicMemory';
import type { DynamicFitAlgo, MemoryBlock } from '../../../types/simulation';
import { formatPct, getProcessColor } from '../../../utils/colors';
import { ResponsiveTable } from '../../common/ResponsiveTable';
import { SubTabs } from '../../common/SubTabs';
import { KpiStrip, type KpiCardData } from '../../layout/KpiStrip';
import { DynamicMemoryBar } from './DynamicMemoryBar';

interface DynamicTaller2ViewProps {
  total: number;
  blocks: MemoryBlock[];
  ptr: number;
  algo: DynamicFitAlgo;
  logs: string[];
  onFreeBlock: (idx: number) => void;
}

const COMPARE_ALGOS: Array<{ key: DynamicFitAlgo; label: string }> = [
  { key: 'first', label: 'Primer Ajuste' },
  { key: 'best', label: 'Mejor Ajuste' },
  { key: 'worst', label: 'Peor Ajuste' },
  { key: 'next', label: 'Siguiente Ajuste' },
];

export function DynamicTaller2View({
  total,
  blocks,
  ptr,
  algo,
  logs,
  onFreeBlock,
}: DynamicTaller2ViewProps) {
  const [subView, setSubView] = useState<'map' | 'cmp'>('map');

  const holes = blocks.filter((b) => b.status === 'free');
  const free = holes.reduce((s, b) => s + b.size, 0);
  const occ = total - free;
  const maxHole = holes.length ? Math.max(...holes.map((b) => b.size)) : 0;
  const fe = holes.length > 1 ? free - maxHole : 0;

  const kpis: KpiCardData[] = [
    {
      id: 't2-occ',
      label: 'Ocupado',
      main: `${occ}K`,
      sub: `${formatPct(occ, total)}%`,
      accent: 'occ',
      progressPct: (occ / total) * 100,
      formulaKey: 'occ',
    },
    {
      id: 't2-free',
      label: 'Libre',
      main: `${free}K`,
      sub: `${formatPct(free, total)}%`,
      accent: 'free',
      progressPct: (free / total) * 100,
      formulaKey: 'free',
    },
    {
      id: 't2-fi',
      label: 'Frag. Interna',
      main: '0K',
      sub: '0.0%',
      accent: 'neutral',
      progressPct: 0,
      formulaKey: 'fi',
    },
    {
      id: 't2-fe',
      label: 'Frag. Externa',
      main: `${fe}K`,
      sub: `${formatPct(fe, total)}% · ${holes.length}h`,
      accent: 'fe',
      progressPct: (fe / total) * 100,
      formulaKey: 'fe',
    },
  ];

  return (
    <div className="space-y-4">
      <KpiStrip items={kpis} columns={4} />

      <div className="bg-surface border border-hairline rounded-2xl p-4 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-xs font-bold uppercase tracking-wider text-muted">
              Mapa Físico 170K Interactivo
            </h3>
            <p className="text-[11px] text-muted">
              Haz clic sobre cualquier partición ocupada para liberarla y observar la fusión de huecos.
            </p>
          </div>
          <SubTabs
            ariaLabel="Vistas de Taller 2"
            value={subView}
            onChange={setSubView}
            options={[
              { id: 'map', label: 'Interactivo' },
              { id: 'cmp', label: 'Comparar 4' },
            ]}
          />
        </div>

        {subView === 'map' && (
          <div className="space-y-4">
            <div className="pt-2">
              <DynamicMemoryBar
                blocks={blocks}
                totalMem={total}
                nextFitPtr={ptr}
                showNextFitPtr={algo === 'next'}
                heightClass="h-24"
                onFreeBlock={onFreeBlock}
              />
            </div>

            <div className="text-xs font-mono text-muted bg-subtle border border-hairline rounded-xl p-3 max-h-28 overflow-y-auto studio-scroll space-y-1">
              {logs.map((l, idx) => (
                <div key={idx}>{l}</div>
              ))}
            </div>

            <ResponsiveTable caption="Tabla de bloques de memoria en Taller 2 (170K)">
              <thead className="border-b border-hairline text-[10px] font-sans uppercase text-muted">
                <tr>
                  <th className="py-2 px-2">Bloque</th>
                  <th className="py-2 px-2">Base–Límite</th>
                  <th className="py-2 px-2">Tamaño (K / %)</th>
                  <th className="py-2 px-2">Estado</th>
                  <th className="py-2 px-2 text-right">Acción</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-hairline">
                {blocks.map((b, i) => (
                  <tr key={`${b.name}-${b.base}-${i}`}>
                    <th className="py-1.5 px-2 font-semibold text-ink">{b.name}</th>
                    <td data-label="Base–Límite" className="py-1.5 px-2 text-muted">
                      {b.base}K – {b.base + b.size}K
                    </td>
                    <td data-label="Tamaño" className="py-1.5 px-2">
                      {b.size}K <span className="text-muted">({formatPct(b.size, total)}%)</span>
                    </td>
                    <td data-label="Estado" className="py-1.5 px-2">
                      {b.status === 'allocated' ? (
                        'Asignado'
                      ) : (
                        <span className="text-free font-semibold">Hueco Libre</span>
                      )}
                    </td>
                    <td data-label="Acción" className="py-1.5 px-2 text-right">
                      {b.status === 'allocated' ? (
                        <button
                          type="button"
                          onClick={() => onFreeBlock(i)}
                          className="text-[11px] font-sans font-semibold text-fi hover:underline"
                        >
                          Liberar
                        </button>
                      ) : (
                        '—'
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </ResponsiveTable>
          </div>
        )}

        {subView === 'cmp' && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
            {COMPARE_ALGOS.map(({ key, label }) => {
              const initBlocks = fromAllocated(170, TALLER2_INITIAL_ALLOCATED);
              const r1 = allocate(initBlocks, 170, 0, key, 'P1', 13, 2);
              const r2 = allocate(r1.blocks, 170, r1.ptr, key, 'P2', 5, 5);
              return (
                <div
                  key={key}
                  className="rounded-xl border border-hairline bg-subtle p-3.5 space-y-2.5"
                >
                  <div className="flex justify-between items-center text-xs font-bold">
                    <span className="text-ink">{label}</span>
                    <span className="font-mono text-[11px] text-muted">
                      P1→{r1.placedBase}K · P2→{r2.placedBase}K
                    </span>
                  </div>
                  <div className="w-full h-10 rounded-lg border border-hairline overflow-hidden flex bg-surface">
                    {r2.blocks.map((b, idx) => (
                      <div
                        key={idx}
                        style={{
                          width: `${(b.size / 170) * 100}%`,
                          ...(b.status === 'allocated'
                            ? { background: getProcessColor(b.colorIdx) }
                            : {}),
                        }}
                        className={`h-full ${
                          b.status === 'free' ? 'hatch-free text-free' : 'text-white'
                        } text-[9px] font-mono font-bold flex items-center justify-center border-r border-white/20 last:border-r-0`}
                        title={`${b.name}: ${b.size}K (${b.base}–${b.base + b.size}K)`}
                      >
                        {b.size >= 11 ? b.name : ''}
                      </div>
                    ))}
                  </div>
                  <div className="text-[11px] font-mono text-muted">
                    Sobrantes tras ubicar: P1={r1.rem}K · P2={r2.rem}K
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
