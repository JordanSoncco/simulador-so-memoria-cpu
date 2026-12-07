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

export interface CpuProcessColorPair {
  fill: string;
  stroke: string;
  darkFill: string;
  darkStroke: string;
}

/** 15 pares (relleno pastel + borde fuerte) inspirados en la paleta del Gantt Cartesiano 2D. */
export const CPU_PROCESS_PALETTE: readonly CpuProcessColorPair[] = [
  { fill: '#DBEAFE', stroke: '#1D4ED8', darkFill: '#1E3A8A', darkStroke: '#60A5FA' },
  { fill: '#CCFBF1', stroke: '#0F766E', darkFill: '#134E4A', darkStroke: '#2DD4BF' },
  { fill: '#FEF3C7', stroke: '#B45309', darkFill: '#78350F', darkStroke: '#FBBF24' },
  { fill: '#EDE9FE', stroke: '#6D28D9', darkFill: '#4C1D95', darkStroke: '#A78BFA' },
  { fill: '#E0F2FE', stroke: '#0369A1', darkFill: '#0C4A6E', darkStroke: '#38BDF8' },
  { fill: '#FCE7F3', stroke: '#BE185D', darkFill: '#831843', darkStroke: '#F472B6' },
  { fill: '#D1FAE5', stroke: '#047857', darkFill: '#064E3B', darkStroke: '#34D399' },
  { fill: '#FFEDD5', stroke: '#C2410C', darkFill: '#7C2D12', darkStroke: '#FB923C' },
  { fill: '#E0E7FF', stroke: '#4338CA', darkFill: '#312E81', darkStroke: '#818CF8' },
  { fill: '#ECFCCB', stroke: '#4D7C0F', darkFill: '#365314', darkStroke: '#A3E635' },
  { fill: '#CFFAFE', stroke: '#0E7490', darkFill: '#164E63', darkStroke: '#22D3EE' },
  { fill: '#FAE8FF', stroke: '#A21CAF', darkFill: '#701A75', darkStroke: '#E879F9' },
  { fill: '#FEF9C3', stroke: '#A16207', darkFill: '#713F12', darkStroke: '#FACC15' },
  { fill: '#FFE4E6', stroke: '#BE123C', darkFill: '#881337', darkStroke: '#FB7185' },
  { fill: '#E2E8F0', stroke: '#334155', darkFill: '#334155', darkStroke: '#CBD5E1' },
] as const;

export function getCpuProcessPalette(idx: number): CpuProcessColorPair {
  return CPU_PROCESS_PALETTE[Math.abs(idx) % CPU_PROCESS_PALETTE.length];
}

export function formatDeci(deci: number): string {
  return (deci / 10).toFixed(1);
}

export function formatPct(value: number, total: number): string {
  if (total <= 0) return '0.0';
  return ((value / total) * 100).toFixed(1);
}
