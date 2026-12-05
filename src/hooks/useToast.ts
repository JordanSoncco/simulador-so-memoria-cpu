import { useCallback, useEffect, useRef, useState } from 'react';

export interface ToastItem {
  id: number;
  message: string;
}

declare global {
  interface Document {
    ariaNotify?: (message: string, options?: { priority?: 'normal' | 'high' }) => void;
  }
}

export function useToast() {
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const [liveMessage, setLiveMessage] = useState('');
  const nextId = useRef(1);
  const pausedIds = useRef(new Set<number>());

  const dismiss = useCallback((id: number) => {
    pausedIds.current.delete(id);
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const notify = useCallback((message: string) => {
    // Suppress background toasts while a modal dialog is open
    if (document.querySelector('dialog[open]')) return;

    const id = nextId.current++;
    setToasts((prev) => [...prev.slice(-2), { id, message }]);
    setLiveMessage(message);

    if (typeof document.ariaNotify === 'function') {
      try {
        document.ariaNotify(message, { priority: 'normal' });
      } catch {
        // Live region fallback handles announcement
      }
    }
  }, []);

  const setPaused = useCallback((id: number, paused: boolean) => {
    if (paused) pausedIds.current.add(id);
    else pausedIds.current.delete(id);
  }, []);

  useEffect(() => {
    if (!toasts.length) return;
    const timer = window.setInterval(() => {
      setToasts((prev) => {
        if (!prev.length) return prev;
        const first = prev[0];
        if (pausedIds.current.has(first.id)) return prev;
        return prev.slice(1);
      });
    }, 3200);
    return () => window.clearInterval(timer);
  }, [toasts.length]);

  return { toasts, liveMessage, notify, dismiss, setPaused };
}
