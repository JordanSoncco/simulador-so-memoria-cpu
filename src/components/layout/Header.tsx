import {
  BookOpen,
  Cpu,
  Download,
  HardDrive,
  Layers,
  LayoutGrid,
  Maximize2,
  Minimize2,
  Monitor,
  Moon,
  Printer,
  Sun,
} from 'lucide-react';
import type { ModuleId } from '../../types/simulation';
import type { ThemeMode } from '../../utils/theme';

interface HeaderProps {
  activeModule: ModuleId;
  onSelectModule: (mod: ModuleId) => void;
  themeMode: ThemeMode;
  onChangeTheme: (mode: ThemeMode) => void;
  presentationMode: boolean;
  onTogglePresentation: () => void;
  onOpenGuide: () => void;
  onExportCsv: () => void;
  onPrintPdf: () => void;
}

const MODULES: Array<{ id: ModuleId; label: string; shortLabel: string; icon: typeof Layers }> = [
  { id: 'fixed', label: 'Particiones Fijas', shortLabel: 'Fijas', icon: Layers },
  { id: 'dynamic', label: 'Particiones Dinámicas', shortLabel: 'Dinámicas', icon: HardDrive },
  { id: 'paging', label: 'Paginación', shortLabel: 'Pagin.', icon: LayoutGrid },
  { id: 'cpu', label: 'Planificación CPU', shortLabel: 'CPU', icon: Cpu },
];

export function Header({
  activeModule,
  onSelectModule,
  themeMode,
  onChangeTheme,
  presentationMode,
  onTogglePresentation,
  onOpenGuide,
  onExportCsv,
  onPrintPdf,
}: HeaderProps) {
  return (
    <header className="sticky top-0 z-40 bg-surface/92 backdrop-blur-md border-b border-hairline no-print">
      <div className="max-w-[1480px] mx-auto px-3 sm:px-6 min-h-14 py-2 flex flex-wrap items-center justify-between gap-2.5">
        {/* Marca */}
        <div className="flex items-center gap-2.5 shrink-0">
          <div className="w-8 h-8 rounded-xl bg-accent text-white flex items-center justify-center font-mono text-xs font-extrabold tracking-tighter shadow-sm">
            SO
          </div>
          <div className="leading-tight hidden md:block">
            <div className="font-bold text-sm tracking-tight text-ink">Memory &amp; CPU Studio</div>
            <div className="text-[11px] text-muted">Simulador de Sistemas Operativos</div>
          </div>
        </div>

        {/* Navegación principal (semantic <nav> + aria-current="page") */}
        <nav
          aria-label="Módulos del simulador"
          className="flex items-center bg-canvas p-1 rounded-xl border border-hairline overflow-x-auto max-w-full"
        >
          {MODULES.map((m) => {
            const Icon = m.icon;
            const active = activeModule === m.id;
            return (
              <button
                key={m.id}
                type="button"
                aria-current={active ? 'page' : undefined}
                onClick={() => onSelectModule(m.id)}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition-colors ${
                  active
                    ? 'bg-surface text-ink shadow-xs border border-hairline'
                    : 'text-muted hover:text-ink border border-transparent'
                }`}
              >
                <Icon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span className="hidden sm:inline">{m.label}</span>
                <span className="sm:hidden">{m.shortLabel}</span>
              </button>
            );
          })}
        </nav>

        {/* Acciones de presentación, exportación y tema */}
        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={onTogglePresentation}
            title="Alternar Modo Presentación (atajo: F)"
            className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-semibold border transition-colors ${
              presentationMode
                ? 'bg-accent text-white border-accent'
                : 'border-hairline text-ink hover:bg-subtle'
            }`}
          >
            {presentationMode ? (
              <Minimize2 className="w-3.5 h-3.5" aria-hidden="true" />
            ) : (
              <Maximize2 className="w-3.5 h-3.5" aria-hidden="true" />
            )}
            <span className="hidden lg:inline">
              {presentationMode ? 'Salir Presentación' : 'Presentación'}
            </span>
          </button>

          <button
            type="button"
            onClick={onOpenGuide}
            title="Guía visual y atajos de teclado"
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium border border-hairline text-ink hover:bg-subtle transition-colors"
          >
            <BookOpen className="w-3.5 h-3.5" aria-hidden="true" />
            <span className="hidden xl:inline">Guía</span>
          </button>

          <button
            type="button"
            onClick={onExportCsv}
            title="Exportar tabla actual a CSV"
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium border border-hairline text-ink hover:bg-subtle transition-colors"
          >
            <Download className="w-3.5 h-3.5" aria-hidden="true" />
            <span className="hidden sm:inline">CSV</span>
          </button>

          <button
            type="button"
            onClick={onPrintPdf}
            title="Imprimir o guardar reporte PDF"
            className="inline-flex items-center justify-center w-8 h-8 rounded-lg border border-hairline text-ink hover:bg-subtle transition-colors"
          >
            <Printer className="w-3.5 h-3.5" aria-hidden="true" />
          </button>

          {/* Control de tema Claro / Oscuro / Sistema */}
          <div
            role="group"
            aria-label="Tema visual"
            className="inline-flex items-center bg-canvas p-0.5 rounded-lg border border-hairline"
          >
            <button
              type="button"
              onClick={() => onChangeTheme('light')}
              title="Tema Claro (ideal proyector)"
              aria-label="Tema Claro"
              aria-pressed={themeMode === 'light'}
              className={`w-7 h-7 rounded-md flex items-center justify-center transition-colors ${
                themeMode === 'light' ? 'bg-surface text-ink shadow-xs' : 'text-muted hover:text-ink'
              }`}
            >
              <Sun className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={() => onChangeTheme('dark')}
              title="Tema Oscuro"
              aria-label="Tema Oscuro"
              aria-pressed={themeMode === 'dark'}
              className={`w-7 h-7 rounded-md flex items-center justify-center transition-colors ${
                themeMode === 'dark' ? 'bg-surface text-ink shadow-xs' : 'text-muted hover:text-ink'
              }`}
            >
              <Moon className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={() => onChangeTheme('system')}
              title="Seguir tema del sistema"
              aria-label="Tema del sistema"
              aria-pressed={themeMode === 'system'}
              className={`w-7 h-7 rounded-md flex items-center justify-center transition-colors ${
                themeMode === 'system' ? 'bg-surface text-ink shadow-xs' : 'text-muted hover:text-ink'
              }`}
            >
              <Monitor className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          </div>
        </div>
      </div>
    </header>
  );
}
