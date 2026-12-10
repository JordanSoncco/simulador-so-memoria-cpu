import { useCallback, useEffect, useRef, useState } from 'react';
import { GuideDialog } from './components/common/GuideDialog';
import { ToastRegion } from './components/common/ToastRegion';
import { Header } from './components/layout/Header';
import { CpuModule } from './components/modules/cpu/CpuModule';
import { DynamicModule } from './components/modules/dynamic/DynamicModule';
import { FixedModule } from './components/modules/fixed/FixedModule';
import { PagingModule } from './components/modules/paging/PagingModule';
import { useToast } from './hooks/useToast';
import type { ModuleId } from './types/simulation';
import {
  applyThemeMode,
  getStoredThemeMode,
  subscribeThemeSync,
  type ThemeMode,
} from './utils/theme';

export default function App() {
  const [activeModule, setActiveModule] = useState<ModuleId>('fixed');
  const [themeMode, setThemeMode] = useState<ThemeMode>(() => getStoredThemeMode());
  const [presentationMode, setPresentationMode] = useState(false);
  const [guideOpen, setGuideOpen] = useState(false);

  const activeExportRef = useRef<() => void>(() => {});
  const { toasts, liveMessage, notify, dismiss, setPaused } = useToast();

  useEffect(() => {
    applyThemeMode(themeMode);
  }, [themeMode]);

  useEffect(() => {
    return subscribeThemeSync((synced) => setThemeMode(synced));
  }, []);

  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
      const target = e.target;
      if (
        target instanceof HTMLElement &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable)
      ) {
        return;
      }
      if (document.querySelector('dialog[open]')) return;
      if (e.metaKey || e.ctrlKey || e.altKey) return;

      if (e.key === 'f' || e.key === 'F') {
        e.preventDefault();
        setPresentationMode((prev) => !prev);
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, []);

  const registerExport = useCallback((fn: () => void) => {
    activeExportRef.current = fn;
  }, []);

  return (
    <div className="min-h-screen flex flex-col bg-canvas text-ink">
      <Header
        activeModule={activeModule}
        onSelectModule={setActiveModule}
        themeMode={themeMode}
        onChangeTheme={setThemeMode}
        presentationMode={presentationMode}
        onTogglePresentation={() => setPresentationMode((prev) => !prev)}
        onOpenGuide={() => setGuideOpen(true)}
        onExportCsv={() => activeExportRef.current()}
        onPrintPdf={() => window.print()}
      />

      <main className="flex-1 max-w-[1480px] w-full mx-auto px-3 sm:px-6 py-5">
        <div className={activeModule === 'fixed' ? '' : 'hidden'}>
          <FixedModule
            active={activeModule === 'fixed'}
            presentationMode={presentationMode}
            onNotify={notify}
            registerExport={registerExport}
          />
        </div>

        <div className={activeModule === 'dynamic' ? '' : 'hidden'}>
          <DynamicModule
            active={activeModule === 'dynamic'}
            presentationMode={presentationMode}
            onNotify={notify}
            registerExport={registerExport}
          />
        </div>

        <div className={activeModule === 'paging' ? '' : 'hidden'}>
          <PagingModule
            active={activeModule === 'paging'}
            presentationMode={presentationMode}
            onNotify={notify}
            registerExport={registerExport}
          />
        </div>

        <div className={activeModule === 'cpu' ? '' : 'hidden'}>
          <CpuModule
            active={activeModule === 'cpu'}
            presentationMode={presentationMode}
            onNotify={notify}
            registerExport={registerExport}
          />
        </div>
      </main>

      <GuideDialog open={guideOpen} onClose={() => setGuideOpen(false)} />

      <ToastRegion
        toasts={toasts}
        liveMessage={liveMessage}
        onDismiss={dismiss}
        onSetPaused={setPaused}
      />
    </div>
  );
}
