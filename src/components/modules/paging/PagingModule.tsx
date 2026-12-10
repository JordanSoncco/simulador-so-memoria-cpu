import { useCallback, useEffect, useRef, useState } from 'react';
import type { PagingSubView } from '../../../types/simulation';
import { SubTabs, type SubTabOption } from '../../common/SubTabs';
import { PagingEatView } from './PagingEatView';
import { PagingFramesView } from './PagingFramesView';
import { PagingMmuTlbView } from './PagingMmuTlbView';

interface PagingModuleProps {
  active: boolean;
  presentationMode: boolean;
  onNotify: (msg: string) => void;
  registerExport: (fn: () => void) => void;
}

const SUB_TABS: Array<SubTabOption<PagingSubView>> = [
  { id: 'frames', label: 'Marcos y Tabla de Páginas' },
  { id: 'mmu', label: 'MMU, TLB y Demanda' },
  { id: 'eat', label: 'Rendimiento (EAT 1 y 2 Niveles)' },
];

export function PagingModule({
  active,
  presentationMode,
  onNotify,
  registerExport,
}: PagingModuleProps) {
  const [subView, setSubView] = useState<PagingSubView>('frames');
  const subCsvRef = useRef<() => void>(() => {});

  const registerCsv = useCallback((fn: () => void) => {
    subCsvRef.current = fn;
  }, []);

  useEffect(() => {
    if (!active) return;
    registerExport(() => subCsvRef.current());
  }, [active, subView, registerExport]);

  return (
    <div className="space-y-4">
      <div className="bg-surface border border-hairline rounded-2xl px-4 py-2.5 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-sm font-bold text-ink">
            Paginación, Memoria Virtual y Rendimiento
          </h1>
          <p className="text-xs text-muted">
            Sesión N° 06: Marcos no contiguos, MMU + TLB, paginación por demanda (bit V) y EAT.
          </p>
        </div>

        <SubTabs
          ariaLabel="Sub-secciones de Paginación"
          options={SUB_TABS}
          value={subView}
          onChange={setSubView}
        />
      </div>

      <div className={subView === 'frames' ? '' : 'hidden'}>
        <PagingFramesView
          active={active && subView === 'frames'}
          presentationMode={presentationMode}
          onNotify={onNotify}
          registerCsv={registerCsv}
        />
      </div>

      <div className={subView === 'mmu' ? '' : 'hidden'}>
        <PagingMmuTlbView
          active={active && subView === 'mmu'}
          presentationMode={presentationMode}
          onNotify={onNotify}
          registerCsv={registerCsv}
        />
      </div>

      <div className={subView === 'eat' ? '' : 'hidden'}>
        <PagingEatView
          active={active && subView === 'eat'}
          presentationMode={presentationMode}
          onNotify={onNotify}
          registerCsv={registerCsv}
        />
      </div>
    </div>
  );
}
