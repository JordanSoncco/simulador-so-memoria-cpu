import { useEffect, useId, useMemo, useRef } from 'react';
import { Trophy, X } from 'lucide-react';
import { CPU_POLICIES, simulateCpu } from '../../../engines/cpuScheduler';
import type { CpuAlgo, CpuProcessInput } from '../../../types/simulation';
import { attachDialogLightDismissFallback, closeTopLayer } from '../../../utils/topLayer';
import { ResponsiveTable } from '../../common/ResponsiveTable';

interface CpuCompareDialogProps {
  open: boolean;
  procs: CpuProcessInput[];
  activeAlgo: CpuAlgo;
  quantum: number;
  onSelectAlgo: (algo: CpuAlgo) => void;
  onClose: () => void;
}

export function CpuCompareDialog({
  open,
  procs,
  activeAlgo,
  quantum,
  onSelectAlgo,
  onClose,
}: CpuCompareDialogProps) {
  const titleId = useId();
  const dialogRef = useRef<HTMLDialogElement | null>(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    else if (!open && dialog.open) void closeTopLayer(dialog);
  }, [open]);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    const handleCancel = (e: Event) => {
      e.preventDefault();
      void closeTopLayer(dialog).then(onClose);
    };
    const handleNativeClose = () => {
      if (open) onClose();
    };
    const detach = attachDialogLightDismissFallback(dialog, () => {
      void closeTopLayer(dialog).then(onClose);
    });
    dialog.addEventListener('cancel', handleCancel);
    dialog.addEventListener('close', handleNativeClose);
    return () => {
      detach();
      dialog.removeEventListener('cancel', handleCancel);
      dialog.removeEventListener('close', handleNativeClose);
    };
  }, [open, onClose]);

  const requestClose = () => {
    const dialog = dialogRef.current;
    if (!dialog) return onClose();
    void closeTopLayer(dialog).then(onClose);
  };

  const rows = useMemo(() => {
    if (!open) return [];
    return CPU_POLICIES.map((p) => ({
      ...p,
      displayName: p.key === 'RR' ? `Round Robin (q=${quantum})` : p.label,
      res: simulateCpu(procs, p.key, quantum),
    }));
  }, [open, procs, quantum]);

  const minTE = rows.length ? Math.min(...rows.map((r) => r.res.avgTE)) : 0;
  const winners = rows.filter((r) => Math.abs(r.res.avgTE - minTE) < 1e-9);

  return (
    <dialog
      ref={dialogRef}
      {...({ closedby: 'any' } as Record<string, string>)}
      aria-labelledby={titleId}
      className="studio-dialog m-auto w-[min(95vw,780px)] rounded-2xl bg-surface text-ink border border-hairline shadow-2xl p-0 overflow-hidden"
    >
      <div className="px-5 py-4 border-b border-hairline flex items-center justify-between gap-3">
        <div>
          <h2 id={titleId} className="text-sm font-bold text-ink">
            Comparativa Multialgorítmica — 4 Políticas Clásicas
          </h2>
          <p className="text-xs text-muted">
            Ejecución simultánea sobre los {procs.length} procesos actuales (Round Robin con q={quantum})
          </p>
        </div>
        <button
          type="button"
          onClick={requestClose}
          aria-label="Cerrar comparativa"
          className="w-8 h-8 rounded-lg border border-hairline flex items-center justify-center text-muted hover:text-ink hover:bg-subtle transition-colors"
        >
          <X className="w-4 h-4" aria-hidden="true" />
        </button>
      </div>

      <div className="p-5 space-y-4">
        {winners.length > 0 && (
          <div className="flex items-center gap-2.5 rounded-xl border border-free/35 bg-free/10 px-4 py-2.5 text-xs">
            <Trophy className="w-4 h-4 text-free shrink-0" aria-hidden="true" />
            <div>
              <span className="font-bold text-ink">
                Menor Tiempo de Espera Promedio (TĒ):{' '}
              </span>
              <span className="font-semibold text-free">
                {winners.map((w) => w.displayName).join(' / ')}
              </span>
              <span className="font-mono text-muted ml-1.5">
                ({minTE.toFixed(2)} u.t.)
              </span>
            </div>
          </div>
        )}

        <ResponsiveTable caption="Comparativa de las 4 políticas clásicas de planificación de CPU">
          <thead className="border-b border-hairline text-[10px] font-sans uppercase text-muted">
            <tr>
              <th className="py-2.5 px-2.5">Política de Planificación</th>
              <th className="py-2.5 px-2">#P</th>
              <th className="py-2.5 px-2">Σ T.R.</th>
              <th className="py-2.5 px-2">Promedio TR̄</th>
              <th className="py-2.5 px-2">Σ T.E.</th>
              <th className="py-2.5 px-2">Promedio TĒ</th>
              <th className="py-2.5 px-2">Cambios Ctx</th>
              <th className="py-2.5 px-2 text-right">Acción</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-hairline">
            {rows.map(({ key, displayName, res }) => {
              const isWinner = Math.abs(res.avgTE - minTE) < 1e-9;
              const isCurrent = key === activeAlgo;
              return (
                <tr key={key} className={isCurrent ? 'bg-subtle/70 font-semibold' : ''}>
                  <th className="py-2 px-2.5 font-sans text-ink">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span>{displayName}</span>
                      {isWinner && (
                        <span className="text-[10px] px-1.5 py-0.5 rounded bg-free/15 text-free font-semibold">
                          Óptimo TĒ
                        </span>
                      )}
                      {isCurrent && (
                        <span className="text-[10px] px-1.5 py-0.5 rounded bg-accent/15 text-accent font-semibold">
                          Activa
                        </span>
                      )}
                    </div>
                  </th>
                  <td data-label="#P" className="py-2 px-2">
                    {res.results.length}
                  </td>
                  <td data-label="Σ T.R." className="py-2 px-2">
                    {res.sumTR}
                  </td>
                  <td data-label="TR̄" className="py-2 px-2 font-bold text-occ">
                    {res.avgTR.toFixed(2)}
                  </td>
                  <td data-label="Σ T.E." className="py-2 px-2">
                    {res.sumTE}
                  </td>
                  <td data-label="TĒ" className="py-2 px-2 font-bold text-free">
                    {res.avgTE.toFixed(2)}
                  </td>
                  <td data-label="Cambios Ctx" className="py-2 px-2">
                    {res.switches}
                  </td>
                  <td data-label="Acción" className="py-2 px-2 text-right">
                    <button
                      type="button"
                      disabled={isCurrent}
                      onClick={() => {
                        onSelectAlgo(key);
                        requestClose();
                      }}
                      className="px-2.5 py-1 rounded-lg border border-hairline text-[11px] font-sans font-semibold text-ink hover:bg-subtle disabled:opacity-40 transition-colors"
                    >
                      {isCurrent ? 'En uso' : 'Aplicar'}
                    </button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </ResponsiveTable>

        <div className="flex justify-end">
          <button
            type="button"
            onClick={requestClose}
            className="px-4 py-1.5 rounded-lg bg-accent text-white text-xs font-semibold hover:opacity-95 transition-opacity"
          >
            Cerrar
          </button>
        </div>
      </div>
    </dialog>
  );
}
