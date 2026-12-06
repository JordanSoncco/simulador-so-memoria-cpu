import { useState } from 'react';
import { Eraser, Plus, Shuffle, Trash2, Upload } from 'lucide-react';
import type { CpuProcessInput, MemoryJobInput } from '../../types/simulation';
import { formatDeci, getProcessColor } from '../../utils/colors';

interface MemoryEditorProps {
  mode: 'memory';
  jobs: MemoryJobInput[];
  rejectedIds?: Set<number>;
  onUpdateJob: (id: number, patch: Partial<MemoryJobInput>) => void;
  onAddJob: (job: Omit<MemoryJobInput, 'id'>) => void;
  onRemoveJob: (id: number) => void;
  onOpenImport?: () => void;
  onRandomize?: () => void;
  onClear?: () => void;
}

interface CpuEditorProps {
  mode: 'cpu';
  processes: CpuProcessInput[];
  onUpdateProcess: (id: string, patch: Partial<CpuProcessInput>) => void;
  onAddProcess: (proc: Omit<CpuProcessInput, 'id'>) => void;
  onRemoveProcess: (id: string) => void;
  onOpenImport?: () => void;
  onRandomize?: () => void;
  onClear?: () => void;
}

type JobEditorListProps = MemoryEditorProps | CpuEditorProps;

export function JobEditorList(props: JobEditorListProps) {
  const [editingKey, setEditingKey] = useState<string | null>(null);

  // Add form state
  const [newSize, setNewSize] = useState('6');
  const [newDur, setNewDur] = useState('0.3');
  const [newArr, setNewArr] = useState('0.0');
  const [newBurst, setNewBurst] = useState('4');
  const [newCpuArr, setNewCpuArr] = useState('0');
  const [newPrio, setNewPrio] = useState('2');

  const count = props.mode === 'memory' ? props.jobs.length : props.processes.length;

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    const prio = Math.max(1, parseInt(newPrio, 10) || 2);
    if (props.mode === 'memory') {
      const size = Math.max(1, parseInt(newSize, 10) || 4);
      const durDeci = Math.max(1, Math.round((parseFloat(newDur) || 0.3) * 10));
      const arrDeci = Math.max(0, Math.round((parseFloat(newArr) || 0) * 10));
      props.onAddJob({ size, durDeci, arrDeci, priority: prio });
    } else {
      const arrival = Math.max(0, parseInt(newCpuArr, 10) || 0);
      const burst = Math.max(1, parseInt(newBurst, 10) || 3);
      props.onAddProcess({ arrival, burst, priority: prio });
    }
  };

  return (
    <div className="pt-3 border-t border-hairline space-y-2.5">
      <div className="flex items-center justify-between gap-2">
        <span className="text-[11px] font-bold uppercase tracking-wider text-muted">
          {props.mode === 'memory' ? 'Trabajos' : 'Procesos'} ({count})
        </span>
        <div className="flex items-center gap-2.5 flex-wrap justify-end">
          {props.onRandomize && (
            <button
              type="button"
              onClick={props.onRandomize}
              title="Generar un escenario aleatorio"
              className="inline-flex items-center gap-1 text-[11px] font-semibold text-accent hover:underline"
            >
              <Shuffle className="w-3 h-3" aria-hidden="true" />
              Aleatorio
            </button>
          )}
          {props.onClear && (
            <button
              type="button"
              onClick={props.onClear}
              title="Vaciar la lista (queda 1 elemento)"
              className="inline-flex items-center gap-1 text-[11px] font-semibold text-muted hover:text-fi hover:underline"
            >
              <Eraser className="w-3 h-3" aria-hidden="true" />
              Vaciar
            </button>
          )}
          {props.onOpenImport && (
            <button
              type="button"
              onClick={props.onOpenImport}
              className="inline-flex items-center gap-1 text-[11px] font-semibold text-accent hover:underline"
            >
              <Upload className="w-3 h-3" aria-hidden="true" />
              Importar .txt/.csv
            </button>
          )}
        </div>
      </div>

      <p className="text-[11px] text-muted leading-snug">
        Haz clic en cualquier fila para editar tamaño, duración, llegada o prioridad.
      </p>

      <div className="max-h-60 overflow-y-auto studio-scroll divide-y divide-hairline border border-hairline rounded-xl bg-subtle/60">
        {props.mode === 'memory'
          ? props.jobs.map((j, idx) => {
              const key = `m-${j.id}`;
              const isEditing = editingKey === key;
              const rejected = props.rejectedIds?.has(j.id);
              return (
                <div key={j.id} className="px-2.5 py-1.5 text-xs">
                  <div className="flex items-center justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => setEditingKey(isEditing ? null : key)}
                      className="flex-1 flex items-center gap-2 text-left font-mono min-w-0 hover:text-accent transition-colors"
                    >
                      <span
                        className="w-2.5 h-2.5 rounded-full shrink-0"
                        style={{ background: getProcessColor(idx) }}
                      />
                      <span className="font-bold text-ink">T{j.id}</span>
                      <span className="text-muted truncate">
                        {j.size}K · {formatDeci(j.durDeci)}s · TL:{formatDeci(j.arrDeci)} · P{j.priority}
                      </span>
                      {rejected && (
                        <span className="text-[10px] font-sans font-semibold text-fi shrink-0">
                          No cabe
                        </span>
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={() => props.onRemoveJob(j.id)}
                      aria-label={`Eliminar T${j.id}`}
                      className="text-muted hover:text-fi p-1 rounded transition-colors"
                    >
                      <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                    </button>
                  </div>

                  {isEditing && (
                    <div className="mt-2 pt-2 border-t border-hairline grid grid-cols-2 gap-2 font-mono">
                      <label className="block">
                        <span className="block text-[9px] font-sans uppercase text-muted">Mem (K)</span>
                        <input
                          type="number"
                          min={1}
                          value={j.size}
                          onChange={(e) =>
                            props.onUpdateJob(j.id, {
                              size: Math.max(1, parseInt(e.target.value, 10) || 1),
                            })
                          }
                          className="no-spinner w-full rounded bg-surface border border-hairline px-2 py-1 text-[11px]"
                        />
                      </label>
                      <label className="block">
                        <span className="block text-[9px] font-sans uppercase text-muted">Est (s)</span>
                        <input
                          type="number"
                          step="0.1"
                          min={0.1}
                          value={Number((j.durDeci / 10).toFixed(1))}
                          onChange={(e) =>
                            props.onUpdateJob(j.id, {
                              durDeci: Math.max(1, Math.round((parseFloat(e.target.value) || 0.1) * 10)),
                            })
                          }
                          className="no-spinner w-full rounded bg-surface border border-hairline px-2 py-1 text-[11px]"
                        />
                      </label>
                      <label className="block">
                        <span className="block text-[9px] font-sans uppercase text-muted">Lleg (s)</span>
                        <input
                          type="number"
                          step="0.1"
                          min={0}
                          value={Number((j.arrDeci / 10).toFixed(1))}
                          onChange={(e) =>
                            props.onUpdateJob(j.id, {
                              arrDeci: Math.max(0, Math.round((parseFloat(e.target.value) || 0) * 10)),
                            })
                          }
                          className="no-spinner w-full rounded bg-surface border border-hairline px-2 py-1 text-[11px]"
                        />
                      </label>
                      <label className="block">
                        <span className="block text-[9px] font-sans uppercase text-muted">Prio</span>
                        <input
                          type="number"
                          min={1}
                          value={j.priority}
                          onChange={(e) =>
                            props.onUpdateJob(j.id, {
                              priority: Math.max(1, parseInt(e.target.value, 10) || 1),
                            })
                          }
                          className="no-spinner w-full rounded bg-surface border border-hairline px-2 py-1 text-[11px]"
                        />
                      </label>
                    </div>
                  )}
                </div>
              );
            })
          : props.processes.map((p, idx) => {
              const key = `c-${p.id}`;
              const isEditing = editingKey === key;
              return (
                <div key={p.id} className="px-2.5 py-1.5 text-xs">
                  <div className="flex items-center justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => setEditingKey(isEditing ? null : key)}
                      className="flex-1 flex items-center gap-2 text-left font-mono min-w-0 hover:text-accent transition-colors"
                    >
                      <span
                        className="w-2.5 h-2.5 rounded-full shrink-0"
                        style={{ background: getProcessColor(idx) }}
                      />
                      <span className="font-bold text-ink">{p.id}</span>
                      <span className="text-muted truncate">
                        TL:{p.arrival} · Ráf:{p.burst} · P{p.priority}
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={() => props.onRemoveProcess(p.id)}
                      aria-label={`Eliminar ${p.id}`}
                      className="text-muted hover:text-fi p-1 rounded transition-colors"
                    >
                      <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                    </button>
                  </div>

                  {isEditing && (
                    <div className="mt-2 pt-2 border-t border-hairline grid grid-cols-3 gap-1.5 font-mono">
                      <label className="block">
                        <span className="block text-[9px] font-sans uppercase text-muted">Llegada</span>
                        <input
                          type="number"
                          min={0}
                          value={p.arrival}
                          onChange={(e) =>
                            props.onUpdateProcess(p.id, {
                              arrival: Math.max(0, parseInt(e.target.value, 10) || 0),
                            })
                          }
                          className="no-spinner w-full rounded bg-surface border border-hairline px-2 py-1 text-[11px]"
                        />
                      </label>
                      <label className="block">
                        <span className="block text-[9px] font-sans uppercase text-muted">Ráfaga</span>
                        <input
                          type="number"
                          min={1}
                          value={p.burst}
                          onChange={(e) =>
                            props.onUpdateProcess(p.id, {
                              burst: Math.max(1, parseInt(e.target.value, 10) || 1),
                            })
                          }
                          className="no-spinner w-full rounded bg-surface border border-hairline px-2 py-1 text-[11px]"
                        />
                      </label>
                      <label className="block">
                        <span className="block text-[9px] font-sans uppercase text-muted">Prio</span>
                        <input
                          type="number"
                          min={1}
                          value={p.priority}
                          onChange={(e) =>
                            props.onUpdateProcess(p.id, {
                              priority: Math.max(1, parseInt(e.target.value, 10) || 1),
                            })
                          }
                          className="no-spinner w-full rounded bg-surface border border-hairline px-2 py-1 text-[11px]"
                        />
                      </label>
                    </div>
                  )}
                </div>
              );
            })}
      </div>

      {/* Formulario de alta en 2 filas limpias */}
      <form onSubmit={handleAdd} className="space-y-2 pt-1">
        {props.mode === 'memory' ? (
          <div className="grid grid-cols-2 gap-2">
            <label className="block">
              <span className="block text-[10px] font-semibold uppercase text-muted mb-1">Mem (K)</span>
              <input
                type="number"
                inputMode="numeric"
                min={1}
                value={newSize}
                onChange={(e) => setNewSize(e.target.value)}
                className="no-spinner w-full rounded-lg bg-subtle border border-hairline px-2.5 py-1.5 text-xs font-mono"
              />
            </label>
            <label className="block">
              <span className="block text-[10px] font-semibold uppercase text-muted mb-1">Estancia (s)</span>
              <input
                type="number"
                inputMode="decimal"
                step="0.1"
                min={0.1}
                value={newDur}
                onChange={(e) => setNewDur(e.target.value)}
                className="no-spinner w-full rounded-lg bg-subtle border border-hairline px-2.5 py-1.5 text-xs font-mono"
              />
            </label>
            <label className="block">
              <span className="block text-[10px] font-semibold uppercase text-muted mb-1">Llegada (s)</span>
              <input
                type="number"
                inputMode="decimal"
                step="0.1"
                min={0}
                value={newArr}
                onChange={(e) => setNewArr(e.target.value)}
                className="no-spinner w-full rounded-lg bg-subtle border border-hairline px-2.5 py-1.5 text-xs font-mono"
              />
            </label>
            <label className="block">
              <span className="block text-[10px] font-semibold uppercase text-muted mb-1">Prioridad</span>
              <input
                type="number"
                inputMode="numeric"
                min={1}
                value={newPrio}
                onChange={(e) => setNewPrio(e.target.value)}
                className="no-spinner w-full rounded-lg bg-subtle border border-hairline px-2.5 py-1.5 text-xs font-mono"
              />
            </label>
          </div>
        ) : (
          <div className="grid grid-cols-3 gap-2">
            <label className="block">
              <span className="block text-[10px] font-semibold uppercase text-muted mb-1">Llegada</span>
              <input
                type="number"
                inputMode="numeric"
                min={0}
                value={newCpuArr}
                onChange={(e) => setNewCpuArr(e.target.value)}
                className="no-spinner w-full rounded-lg bg-subtle border border-hairline px-2.5 py-1.5 text-xs font-mono"
              />
            </label>
            <label className="block">
              <span className="block text-[10px] font-semibold uppercase text-muted mb-1">Ráfaga</span>
              <input
                type="number"
                inputMode="numeric"
                min={1}
                value={newBurst}
                onChange={(e) => setNewBurst(e.target.value)}
                className="no-spinner w-full rounded-lg bg-subtle border border-hairline px-2.5 py-1.5 text-xs font-mono"
              />
            </label>
            <label className="block">
              <span className="block text-[10px] font-semibold uppercase text-muted mb-1">Prioridad</span>
              <input
                type="number"
                inputMode="numeric"
                min={1}
                value={newPrio}
                onChange={(e) => setNewPrio(e.target.value)}
                className="no-spinner w-full rounded-lg bg-subtle border border-hairline px-2.5 py-1.5 text-xs font-mono"
              />
            </label>
          </div>
        )}

        <button
          type="submit"
          className="w-full h-8 rounded-lg bg-accent text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 hover:opacity-95 transition-opacity"
        >
          <Plus className="w-3.5 h-3.5" aria-hidden="true" />
          {props.mode === 'memory' ? 'Agregar trabajo' : 'Agregar proceso'}
        </button>
      </form>
    </div>
  );
}
