import { useId } from 'react';
import {
  AlertTriangle,
  ArrowDownToLine,
  CheckCircle2,
  Clock,
  List,
  Minimize,
  RefreshCw,
  Sparkles,
} from 'lucide-react';
import type { EventKind, SimEvent } from '../../types/simulation';

const KIND_STYLE: Record<
  EventKind,
  { cls: string; icon: typeof Clock }
> = {
  arrive: { cls: 'event-chip-arrive', icon: ArrowDownToLine },
  alloc: { cls: 'event-chip-alloc', icon: Sparkles },
  finish: { cls: 'event-chip-finish', icon: CheckCircle2 },
  swap: { cls: 'event-chip-swap', icon: RefreshCw },
  compact: { cls: 'event-chip-compact', icon: Minimize },
  block: { cls: 'event-chip-block', icon: AlertTriangle },
  idle: { cls: 'event-chip-idle', icon: Clock },
};

function Chip({ ev, nowrap }: { ev: SimEvent; nowrap?: boolean }) {
  const style = KIND_STYLE[ev.kind];
  const Icon = style.icon;
  return (
    <span
      className={`event-chip ${style.cls} inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border text-xs font-medium ${
        nowrap ? 'whitespace-nowrap shrink-0' : ''
      }`}
    >
      <Icon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
      <span>{ev.text}</span>
    </span>
  );
}

export function EventNarrator({
  timeLabel,
  events,
}: {
  timeLabel: string;
  events: SimEvent[];
}) {
  const uid = useId().replace(/:/g, '');
  const popId = `events-pop-${uid}`;

  return (
    <div className="bg-surface border border-hairline rounded-2xl px-3.5 h-11 min-h-[44px] flex items-center gap-2 overflow-hidden">
      <span className="font-mono text-[11px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-md bg-subtle border border-hairline text-ink shrink-0">
        {timeLabel}
      </span>

      <div className="flex flex-nowrap items-center gap-1.5 flex-1 min-w-0 overflow-x-auto studio-scroll">
        {events.map((ev, idx) => (
          <Chip key={`${ev.kind}-${idx}`} ev={ev} nowrap />
        ))}
      </div>

      {events.length > 0 && (
        <>
          <button
            type="button"
            style={{ anchorName: `--anchor-${popId}` } as React.CSSProperties}
            {...({
              commandfor: popId,
              command: 'toggle-popover',
            } as Record<string, string>)}
            className="shrink-0 inline-flex items-center gap-1 px-2 py-1 rounded-lg border border-hairline text-[11px] font-semibold text-ink hover:bg-subtle transition-colors focus-visible:outline-2 focus-visible:outline-accent"
          >
            <List className="w-3.5 h-3.5" aria-hidden="true" />
            Ver todos ({events.length})
          </button>

          <div
            id={popId}
            popover="auto"
            style={{ positionAnchor: `--anchor-${popId}` } as React.CSSProperties}
            className="studio-popover anchored-popover w-[min(92vw,480px)] max-h-72 overflow-y-auto studio-scroll rounded-xl bg-surface text-ink border border-hairline shadow-xl p-3 space-y-2 z-50"
          >
            <div className="text-xs font-bold text-ink">
              Eventos en {timeLabel} ({events.length})
            </div>
            <div className="flex flex-col gap-1.5 items-start">
              {events.map((ev, idx) => (
                <Chip key={`pop-${ev.kind}-${idx}`} ev={ev} />
              ))}
            </div>
          </div>
        </>
      )}
    </div>
  );
}
