import { useEffect, useId, useRef } from 'react';
import { Keyboard, Palette, X } from 'lucide-react';
import { attachDialogLightDismissFallback, closeTopLayer } from '../../utils/topLayer';

interface GuideDialogProps {
  open: boolean;
  onClose: () => void;
}

export function GuideDialog({ open, onClose }: GuideDialogProps) {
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

  return (
    <dialog
      ref={dialogRef}
      {...({ closedby: 'any' } as Record<string, string>)}
      aria-labelledby={titleId}
      className="studio-dialog m-auto w-[min(94vw,560px)] rounded-2xl bg-surface text-ink border border-hairline shadow-2xl p-0 overflow-hidden"
    >
      <div className="px-5 py-4 border-b border-hairline flex items-center justify-between gap-3">
        <div>
          <h2 id={titleId} className="text-sm font-bold text-ink">
            Guía Rápida de Lectura y Atajos
          </h2>
          <p className="text-xs text-muted">
            Referencia visual y controles del simulador
          </p>
        </div>
        <button
          type="button"
          onClick={requestClose}
          aria-label="Cerrar guía"
          className="w-8 h-8 rounded-lg border border-hairline flex items-center justify-center text-muted hover:text-ink hover:bg-subtle"
        >
          <X className="w-4 h-4" aria-hidden="true" />
        </button>
      </div>

      <div className="p-5 space-y-5 text-xs">
        <section className="space-y-2.5">
          <h3 className="flex items-center gap-1.5 font-bold uppercase tracking-wider text-muted text-[11px]">
            <Palette className="w-3.5 h-3.5" aria-hidden="true" />
            Código Visual de Memoria
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <div className="flex items-center gap-2.5 p-2.5 rounded-xl bg-subtle border border-hairline">
              <div className="w-8 h-6 rounded hatch-so border border-hairline shrink-0" />
              <div>
                <div className="font-semibold text-ink">Sistema Operativo</div>
                <div className="text-muted text-[11px]">Memoria reservada fija</div>
              </div>
            </div>
            <div className="flex items-center gap-2.5 p-2.5 rounded-xl bg-subtle border border-hairline">
              <div className="w-8 h-6 rounded bg-occ shrink-0" />
              <div>
                <div className="font-semibold text-ink">Espacio Ocupado</div>
                <div className="text-muted text-[11px]">Proceso residente en RAM</div>
              </div>
            </div>
            <div className="flex items-center gap-2.5 p-2.5 rounded-xl bg-subtle border border-hairline">
              <div className="w-8 h-6 rounded hatch-fi border border-fi/40 shrink-0" />
              <div>
                <div className="font-semibold text-fi">Fragmentación Interna</div>
                <div className="text-muted text-[11px]">Sobrante dentro de partición fija</div>
              </div>
            </div>
            <div className="flex items-center gap-2.5 p-2.5 rounded-xl bg-subtle border border-hairline">
              <div className="w-8 h-6 rounded hatch-free border border-free/40 shrink-0" />
              <div>
                <div className="font-semibold text-free">Espacio Libre / Hueco</div>
                <div className="text-muted text-[11px]">Disponible para asignar</div>
              </div>
            </div>
            <div className="flex items-center gap-2.5 p-2.5 rounded-xl bg-subtle border border-hairline sm:col-span-2">
              <div className="w-8 h-6 rounded bg-accent/15 border border-accent/40 flex items-center justify-center font-mono text-[10px] font-bold text-accent shrink-0">
                P→M
              </div>
              <div>
                <div className="font-semibold text-ink">Paginación, TLB y Validez (V)</div>
                <div className="text-muted text-[11px]">
                  Los marcos no contiguos eliminan la FE. En demanda, V=1 reside en RAM y V=0 dispara fallo de página.
                </div>
              </div>
            </div>
          </div>
        </section>

        <section className="space-y-2.5">
          <h3 className="flex items-center gap-1.5 font-bold uppercase tracking-wider text-muted text-[11px]">
            <Keyboard className="w-3.5 h-3.5" aria-hidden="true" />
            Atajos de Teclado y Controles
          </h3>
          <div className="grid grid-cols-2 gap-2 font-mono text-[11px]">
            <div className="flex items-center justify-between px-3 py-2 rounded-lg bg-subtle border border-hairline">
              <span className="font-sans text-muted">Reproducir / Pausar</span>
              <kbd className="px-1.5 py-0.5 rounded bg-surface border border-hairline font-bold">Espacio</kbd>
            </div>
            <div className="flex items-center justify-between px-3 py-2 rounded-lg bg-subtle border border-hairline">
              <span className="font-sans text-muted">Paso anterior / sig.</span>
              <kbd className="px-1.5 py-0.5 rounded bg-surface border border-hairline font-bold">← / →</kbd>
            </div>
            <div className="flex items-center justify-between px-3 py-2 rounded-lg bg-subtle border border-hairline">
              <span className="font-sans text-muted">Reiniciar / Terminar</span>
              <kbd className="px-1.5 py-0.5 rounded bg-surface border border-hairline font-bold">Home / End</kbd>
            </div>
            <div className="flex items-center justify-between px-3 py-2 rounded-lg bg-subtle border border-hairline">
              <span className="font-sans text-muted">Velocidad (0.1x – 10x)</span>
              <span className="font-sans text-[11px] font-semibold text-ink">Botón del reloj</span>
            </div>
            <div className="flex items-center justify-between px-3 py-2 rounded-lg bg-subtle border border-hairline">
              <span className="font-sans text-muted">Modo Presentación</span>
              <kbd className="px-1.5 py-0.5 rounded bg-surface border border-hairline font-bold">F</kbd>
            </div>
          </div>
        </section>

        <div className="flex justify-end pt-1">
          <button
            type="button"
            onClick={requestClose}
            className="px-4 py-1.5 rounded-lg bg-accent text-white font-semibold"
          >
            Entendido
          </button>
        </div>
      </div>
    </dialog>
  );
}
