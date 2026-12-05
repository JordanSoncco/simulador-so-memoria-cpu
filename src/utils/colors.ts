export const PROCESS_PALETTE = [
  '#2563eb', // blue-600
  '#0d9488', // teal-600
  '#d97706', // amber-600
  '#7c3aed', // violet-600
  '#0284c7', // sky-600
  '#db2777', // pink-600
  '#059669', // emerald-600
  '#ea580c', // orange-600
  '#4f46e5', // indigo-600
  '#475569', // slate-600
] as const;

export function getProcessColor(idx: number): string {
  return PROCESS_PALETTE[Math.abs(idx) % PROCESS_PALETTE.length];
}

export function formatDeci(deci: number): string {
  return (deci / 10).toFixed(1);
}

export function formatPct(value: number, total: number): string {
  if (total <= 0) return '0.0';
  return ((value / total) * 100).toFixed(1);
}
