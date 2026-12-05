import { useEffect, useRef } from 'react';
import { X } from 'lucide-react';
import type { ToastItem } from '../../hooks/useToast';

interface ToastRegionProps {
  toasts: ToastItem[];
  liveMessage: string;
  onDismiss: (id: number) => void;
  onSetPaused: (id: number, paused: boolean) => void;
}

function ToastCard({
  toast,
  onDismiss,
  onSetPaused,
}: {
  toast: ToastItem;
  onDismiss: (id: number) => void;
  onSetPaused: (id: number, paused: boolean) => void;
}) {
  const ref = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const el = ref.current as (HTMLDivElement & { showPopover?: () => void }) | null;
    if (!el) return;
    try {
      if (!el.matches(':popover-open')) {
        el.showPopover?.();
      }
    } catch {
      // Fallback if polyfill hasn't attached yet
    }
  }, []);

  return (
    <div
      ref={ref}
      popover="manual"
      onMouseEnter={() => onSetPaused(toast.id, true)}
      onMouseLeave={() => onSetPaused(toast.id, false)}
      onFocus={() => onSetPaused(toast.id, true)}
      onBlur={() => onSetPaused(toast.id, false)}
      className="studio-toast pointer-events-auto relative m-0 flex items-center gap-2.5 px-3.5 py-2.5 rounded-xl bg-surface text-ink border border-hairline shadow-lg text-xs font-medium max-w-xs"
    >
      <span className="flex-1">{toast.message}</span>
      <button
        type="button"
        onClick={() => onDismiss(toast.id)}
        aria-label="Cerrar notificación"
        className="text-muted hover:text-ink rounded p-0.5 transition-colors"
      >
        <X className="w-3.5 h-3.5" aria-hidden="true" />
      </button>
    </div>
  );
}

export function ToastRegion({
  toasts,
  liveMessage,
  onDismiss,
  onSetPaused,
}: ToastRegionProps) {
  return (
    <>
      <p className="sr-only">Anuncios del sistema</p>
      <div aria-live="polite" className="sr-only">
        {liveMessage}
      </div>
      <div
        role="region"
        aria-label="Notificaciones"
        className="fixed bottom-4 right-4 z-50 flex flex-col items-end gap-2 pointer-events-none no-print"
      >
        {toasts.map((t) => (
          <ToastCard
            key={t.id}
            toast={t}
            onDismiss={onDismiss}
            onSetPaused={onSetPaused}
          />
        ))}
      </div>
    </>
  );
}
