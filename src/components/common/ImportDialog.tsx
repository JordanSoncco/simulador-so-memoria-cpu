import { useEffect, useId, useMemo, useRef, useState } from 'react';
import { FileUp, X } from 'lucide-react';
import { parseImportRows } from '../../utils/csv';
import { attachDialogLightDismissFallback, closeTopLayer } from '../../utils/topLayer';

interface ImportDialogProps {
  open: boolean;
  target: 'memory' | 'cpu';
  onClose: () => void;
  onConfirmText: (rawText: string) => void;
}

const SAMPLE_MEMORY = `# ID  Mem(K)  Estancia(s)  Llegada(s)  Prioridad
1, 4, 0.3, 0.0, 1
2, 7, 0.5, 0.0, 2
3, 15, 0.4, 0.0, 1
4, 8, 0.8, 0.1, 3`;

const SAMPLE_CPU = `# Proceso  Llegada  Rafaga  Prioridad
P1, 0, 6, 2
P2, 1, 4, 1
P3, 2, 8, 3
P4, 3, 3, 2`;

export function ImportDialog({ open, target, onClose, onConfirmText }: ImportDialogProps) {
  const titleId = useId();
  const dialogRef = useRef<HTMLDialogElement | null>(null);
  const [text, setText] = useState('');

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (open && !dialog.open) {
      dialog.showModal();
    } else if (!open && dialog.open) {
      void closeTopLayer(dialog);
    }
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
    const detachLightDismiss = attachDialogLightDismissFallback(dialog, () => {
      void closeTopLayer(dialog).then(onClose);
    });

    dialog.addEventListener('cancel', handleCancel);
    dialog.addEventListener('close', handleNativeClose);
    return () => {
      detachLightDismiss();
      dialog.removeEventListener('cancel', handleCancel);
      dialog.removeEventListener('close', handleNativeClose);
    };
  }, [open, onClose]);

  const previewRows = useMemo(() => parseImportRows(text), [text]);

  const handleFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => setText(String(reader.result || ''));
    reader.readAsText(file);
    e.target.value = '';
  };

  const requestClose = () => {
    const dialog = dialogRef.current;
    if (!dialog) return onClose();
    void closeTopLayer(dialog).then(onClose);
  };

  const handleApply = () => {
    if (!previewRows.length) return;
    onConfirmText(text);
    setText('');
    requestClose();
  };

  return (
    <dialog
      ref={dialogRef}
      {...({ closedby: 'any' } as Record<string, string>)}
      aria-labelledby={titleId}
      className="studio-dialog m-auto w-[min(94vw,540px)] rounded-2xl bg-surface text-ink border border-hairline shadow-2xl p-0 overflow-hidden"
    >
      <div className="px-5 py-4 border-b border-hairline flex items-center justify-between gap-3">
        <div>
          <h2 id={titleId} className="text-sm font-bold text-ink">
            Importar {target === 'memory' ? 'trabajos de memoria' : 'procesos de CPU'}
          </h2>
          <p className="text-xs text-muted">
            Acepta archivos .txt o .csv separados por comas, punto y coma o espacios.
          </p>
        </div>
        <button
          type="button"
          onClick={requestClose}
          aria-label="Cerrar diálogo"
          className="w-8 h-8 rounded-lg border border-hairline flex items-center justify-center text-muted hover:text-ink hover:bg-subtle transition-colors"
        >
          <X className="w-4 h-4" aria-hidden="true" />
        </button>
      </div>

      <div className="p-5 space-y-4 text-xs">
        <div className="rounded-xl bg-subtle border border-hairline p-3 space-y-1">
          <div className="font-semibold text-ink">Orden esperado de columnas:</div>
          <div className="font-mono text-[11px] text-muted">
            {target === 'memory'
              ? 'ID, Memoria(K), Estancia(s), Llegada(s), Prioridad'
              : 'Proceso, Llegada, Ráfaga, Prioridad'}
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2">
          <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-accent text-white font-semibold cursor-pointer hover:opacity-95 transition-opacity">
            <FileUp className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Elegir archivo .txt / .csv</span>
            <input type="file" accept=".txt,.csv" className="hidden" onChange={handleFile} />
          </label>
          <button
            type="button"
            onClick={() => setText(target === 'memory' ? SAMPLE_MEMORY : SAMPLE_CPU)}
            className="px-2.5 py-1.5 rounded-lg border border-hairline text-ink hover:bg-subtle font-medium"
          >
            Cargar ejemplo
          </button>
        </div>

        <label className="block space-y-1.5">
          <span className="font-semibold text-ink">Vista previa / Pegar datos manualmente</span>
          <textarea
            rows={6}
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder={target === 'memory' ? SAMPLE_MEMORY : SAMPLE_CPU}
            className="w-full rounded-xl bg-subtle border border-hairline p-3 font-mono text-xs text-ink focus:outline-2 focus:outline-accent"
          />
        </label>

        <div className="flex items-center justify-between text-[11px]">
          <span className="font-mono text-muted">
            Filas válidas detectadas:{' '}
            <strong className="text-ink">{previewRows.length}</strong>
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={requestClose}
              className="px-3 py-1.5 rounded-lg border border-hairline text-ink hover:bg-subtle font-semibold"
            >
              Cancelar
            </button>
            <button
              type="button"
              disabled={!previewRows.length}
              onClick={handleApply}
              className="px-3.5 py-1.5 rounded-lg bg-accent text-white font-semibold disabled:opacity-40"
            >
              Importar ({previewRows.length})
            </button>
          </div>
        </div>
      </div>
    </dialog>
  );
}
