import {
  AlertTriangle,
  ArrowDownToLine,
  CheckCircle2,
  Clock,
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

export function EventNarrator({
  timeLabel,
  events,
}: {
  timeLabel: string;
  events: SimEvent[];
}) {
  return (
    <div className="bg-surface border border-hairline rounded-2xl px-3.5 py-2.5 flex flex-wrap items-center gap-2">
      <span className="font-mono text-[11px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-md bg-subtle border border-hairline text-ink shrink-0">
        {timeLabel}
      </span>
      <div className="flex flex-wrap items-center gap-1.5 flex-1 min-w-0">
        {events.map((ev, idx) => {
          const style = KIND_STYLE[ev.kind];
          const Icon = style.icon;
          return (
            <span
              key={`${ev.kind}-${idx}`}
              className={`event-chip ${style.cls} inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border text-xs font-medium`}
            >
              <Icon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>{ev.text}</span>
            </span>
          );
        })}
      </div>
    </div>
  );
}
