import { useCallback, useEffect, useRef } from 'react';

export interface SubTabOption<T extends string> {
  id: T;
  label: string;
}

interface SubTabsProps<T extends string> {
  ariaLabel: string;
  options: Array<SubTabOption<T>>;
  value: T;
  onChange: (value: T) => void;
}

export function SubTabs<T extends string>({
  ariaLabel,
  options,
  value,
  onChange,
}: SubTabsProps<T>) {
  const refs = useRef<Array<HTMLButtonElement | null>>([]);

  useEffect(() => {
    refs.current.forEach((btn, idx) => {
      if (!btn) return;
      const isSelected = options[idx]?.id === value;
      btn.toggleAttribute('focusgroupstart', isSelected);
    });
  }, [value, options]);

  const handleKeyDown = useCallback(
    (e: React.KeyboardEvent, idx: number) => {
      let nextIdx: number | null = null;
      if (e.key === 'ArrowRight') nextIdx = (idx + 1) % options.length;
      else if (e.key === 'ArrowLeft') nextIdx = (idx - 1 + options.length) % options.length;
      else if (e.key === 'Home') nextIdx = 0;
      else if (e.key === 'End') nextIdx = options.length - 1;

      if (nextIdx !== null) {
        e.preventDefault();
        const opt = options[nextIdx];
        onChange(opt.id);
        refs.current[nextIdx]?.focus();
      }
    },
    [options, onChange]
  );

  return (
    <div
      role="tablist"
      aria-label={ariaLabel}
      {...({ focusgroup: 'tablist nomemory' } as Record<string, string>)}
      className="inline-flex items-center rounded-xl bg-canvas p-1 border border-hairline shrink-0 overflow-x-auto max-w-full"
    >
      {options.map((opt, idx) => {
        const selected = opt.id === value;
        return (
          <button
            key={opt.id}
            ref={(el) => {
              refs.current[idx] = el;
            }}
            type="button"
            role="tab"
            aria-selected={selected}
            tabIndex={selected ? 0 : -1}
            onClick={() => onChange(opt.id)}
            onKeyDown={(e) => handleKeyDown(e, idx)}
            className={`subtab-btn px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition-colors ${
              selected ? 'bg-surface text-ink shadow-xs' : 'text-muted hover:text-ink'
            }`}
          >
            {opt.label}
          </button>
        );
      })}
    </div>
  );
}
