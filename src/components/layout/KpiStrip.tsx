import { useId } from 'react';
import { HelpCircle } from 'lucide-react';
import { METRIC_FORMULAS } from '../../data/presets';

export interface KpiCardData {
  id: string;
  label: string;
  main: string;
  sub: string;
  accent?: 'occ' | 'free' | 'fi' | 'fe' | 'neutral';
  progressPct?: number;
  formulaKey?: keyof typeof METRIC_FORMULAS;
}

const ACCENT_TEXT: Record<NonNullable<KpiCardData['accent']>, string> = {
  occ: 'text-occ',
  free: 'text-free',
  fi: 'text-fi',
  fe: 'text-fe',
  neutral: 'text-ink',
};

const ACCENT_BAR: Record<NonNullable<KpiCardData['accent']>, string> = {
  occ: 'bg-occ',
  free: 'bg-free',
  fi: 'bg-fi',
  fe: 'bg-fe',
  neutral: 'bg-accent',
};

function KpiCard({ item }: { item: KpiCardData }) {
  const uid = useId().replace(/:/g, '');
  const popId = `kpi-pop-${item.id}-${uid}`;
  const formula = item.formulaKey ? METRIC_FORMULAS[item.formulaKey] : undefined;
  const accent = item.accent ?? 'neutral';

  return (
    <div className="bg-surface border border-hairline rounded-2xl px-3.5 py-3 flex flex-col justify-between gap-2 shadow-[0_1px_2px_rgb(0_0_0/0.03)]">
      <div className="flex items-center justify-between gap-1.5">
        <span className="text-[11px] font-bold uppercase tracking-wider text-muted truncate">
          {item.label}
        </span>

        {formula && (
          <>
            <button
              type="button"
              aria-label={`Explicación de ${formula.title}`}
              style={{ anchorName: `--anchor-${popId}` } as React.CSSProperties}
              {...({
                commandfor: popId,
                command: 'toggle-popover',
              } as Record<string, string>)}
              className="text-muted hover:text-ink rounded-full p-0.5 transition-colors focus-visible:outline-2 focus-visible:outline-accent"
            >
              <HelpCircle className="w-3.5 h-3.5" aria-hidden="true" />
            </button>

            <div
              id={popId}
              popover="auto"
              style={{ positionAnchor: `--anchor-${popId}` } as React.CSSProperties}
              className="studio-popover anchored-popover max-w-xs rounded-xl bg-surface text-ink border border-hairline shadow-xl p-3.5 text-xs space-y-1.5 z-50"
            >
              <div className="font-bold text-ink">{formula.title}</div>
              <p className="text-muted leading-relaxed">{formula.summary}</p>
              <div className="font-mono text-[11px] bg-subtle border border-hairline rounded-lg px-2.5 py-1.5 text-ink">
                {formula.formula}
              </div>
            </div>
          </>
        )}
      </div>

      <div className="flex items-baseline justify-between gap-2">
        <span className={`font-mono text-lg sm:text-xl font-bold tracking-tight tabular-nums whitespace-nowrap ${ACCENT_TEXT[accent]}`}>
          {item.main}
        </span>
        <span className="font-mono text-xs font-medium text-muted tabular-nums">
          {item.sub}
        </span>
      </div>

      {item.progressPct !== undefined && (
        <div className="h-1.5 w-full rounded-full bg-subtle overflow-hidden">
          <div
            className={`h-full rounded-full ram-bar-animate ${ACCENT_BAR[accent]}`}
            style={{ width: `${Math.max(0, Math.min(100, item.progressPct))}%` }}
          />
        </div>
      )}
    </div>
  );
}

export function KpiStrip({
  items,
  columns = 5,
}: {
  items: KpiCardData[];
  columns?: 4 | 5;
}) {
  const gridCols =
    columns === 4
      ? 'grid-cols-2 sm:grid-cols-4'
      : 'grid-cols-2 sm:grid-cols-3 xl:grid-cols-5';

  return (
    <div className={`grid ${gridCols} gap-3`}>
      {items.map((item) => (
        <KpiCard key={item.id} item={item} />
      ))}
    </div>
  );
}
