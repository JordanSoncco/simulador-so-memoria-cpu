import { useState } from 'react';
import { Plus, X } from 'lucide-react';

interface FixedPartitionEditorProps {
  osSize: number;
  partSizes: number[];
  onChange: (next: number[]) => void;
  onNotify?: (msg: string) => void;
}

export function FixedPartitionEditor({
  osSize,
  partSizes,
  onChange,
  onNotify,
}: FixedPartitionEditorProps) {
  const [editingIdx, setEditingIdx] = useState<number | null>(null);
  const [draft, setDraft] = useState('');
  const [newSize, setNewSize] = useState('');

  const total = osSize + partSizes.reduce((a, b) => a + b, 0);

  const startEdit = (i: number) => {
    setEditingIdx(i);
    setDraft(String(partSizes[i]));
  };

  const commit = () => {
    if (editingIdx === null) return;
    const parsed = parseInt(draft, 10);
    const value = Number.isNaN(parsed) || parsed < 1 ? partSizes[editingIdx] : parsed;
    if (value !== partSizes[editingIdx]) {
      onChange(partSizes.map((s, i) => (i === editingIdx ? value : s)));
    }
    setEditingIdx(null);
  };

  const remove = (i: number) => {
    if (partSizes.length <= 1) {
      onNotify?.('Debe quedar al menos 1 partición');
      return;
    }
    onChange(partSizes.filter((_, idx) => idx !== i));
    setEditingIdx(null);
  };

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = parseInt(newSize, 10);
    if (Number.isNaN(parsed) || parsed < 1) {
      onNotify?.('Ingresa un tamaño numérico mayor a 0');
      return;
    }
    onChange([...partSizes, parsed]);
    setNewSize('');
  };

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between gap-2">
        <span className="text-[10px] font-semibold uppercase text-muted">Particiones (K)</span>
        <span className="font-mono text-[10px] font-semibold text-muted bg-subtle border border-hairline rounded-md px-1.5 py-0.5">
          Total: {total}K
        </span>
      </div>

      <div className="flex flex-wrap gap-1.5">
        {partSizes.map((size, i) => (
          <div
            key={i}
            className="inline-flex items-center gap-1 rounded-lg border border-hairline bg-subtle pl-2 pr-1 py-1 text-xs font-mono"
          >
            <span className="font-bold text-ink">P{i + 1}</span>
            {editingIdx === i ? (
              <input
                type="number"
                inputMode="numeric"
                min={1}
                autoFocus
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                onBlur={commit}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    commit();
                  } else if (e.key === 'Escape') {
                    e.preventDefault();
                    setEditingIdx(null);
                  }
                }}
                aria-label={`Tamaño de la partición P${i + 1} en K`}
                className="no-spinner w-12 rounded bg-surface border border-accent px-1 py-0.5 text-xs"
              />
            ) : (
              <button
                type="button"
                onClick={() => startEdit(i)}
                title="Clic para editar el tamaño"
                className="text-muted hover:text-accent transition-colors"
              >
                {size}K
              </button>
            )}
            <button
              type="button"
              onClick={() => remove(i)}
              aria-label={`Eliminar partición P${i + 1}`}
              className="p-0.5 rounded text-muted hover:text-fi transition-colors"
            >
              <X className="w-3 h-3" aria-hidden="true" />
            </button>
          </div>
        ))}
      </div>

      <form onSubmit={handleAdd} className="flex items-center gap-1.5">
        <input
          type="number"
          inputMode="numeric"
          min={1}
          value={newSize}
          onChange={(e) => setNewSize(e.target.value)}
          placeholder="Tamaño K"
          aria-label="Tamaño de la nueva partición en K"
          className="no-spinner flex-1 min-w-0 rounded-lg bg-subtle border border-hairline px-2.5 py-1.5 text-xs font-mono"
        />
        <button
          type="submit"
          className="inline-flex items-center gap-1 h-[30px] px-2.5 rounded-lg bg-accent text-white text-xs font-semibold hover:opacity-95 transition-opacity"
        >
          <Plus className="w-3.5 h-3.5" aria-hidden="true" />
          Agregar
        </button>
      </form>
    </div>
  );
}
