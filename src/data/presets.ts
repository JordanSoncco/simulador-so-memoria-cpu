import type {
  CpuProcessInput,
  DynamicTemporalConfig,
  FixedConfig,
  MemoryJobInput,
  Taller2PendingItem,
} from '../types/simulation';

export interface FixedPreset extends FixedConfig {
  label: string;
  jobs: MemoryJobInput[];
}

export interface DynamicPreset extends DynamicTemporalConfig {
  label: string;
  jobs: MemoryJobInput[];
}

export const FIXED_PRESETS: Record<'taller1' | 'fixedRR' | 'fixed15', FixedPreset> = {
  taller1: {
    label: 'Taller 1',
    osSize: 10,
    partSizes: [4, 10, 16],
    fitAlgo: 'best',
    schedPolicy: 'FCFS',
    queueMode: 'per_partition',
    quantumDeci: 3,
    jobs: [
      { id: 1, size: 4, durDeci: 3, arrDeci: 0, priority: 1 },
      { id: 2, size: 2, durDeci: 1, arrDeci: 0, priority: 2 },
      { id: 3, size: 7, durDeci: 5, arrDeci: 0, priority: 2 },
      { id: 4, size: 15, durDeci: 4, arrDeci: 0, priority: 1 },
      { id: 5, size: 8, durDeci: 8, arrDeci: 0, priority: 3 },
      { id: 6, size: 12, durDeci: 2, arrDeci: 0, priority: 2 },
    ],
  },
  fixedRR: {
    label: 'Round Robin',
    osSize: 10,
    partSizes: [6, 12, 18],
    fitAlgo: 'best',
    schedPolicy: 'RR',
    queueMode: 'single',
    quantumDeci: 3,
    jobs: [
      { id: 1, size: 5, durDeci: 7, arrDeci: 0, priority: 2 },
      { id: 2, size: 11, durDeci: 6, arrDeci: 0, priority: 1 },
      { id: 3, size: 15, durDeci: 8, arrDeci: 1, priority: 3 },
      { id: 4, size: 4, durDeci: 5, arrDeci: 1, priority: 1 },
      { id: 5, size: 9, durDeci: 4, arrDeci: 2, priority: 2 },
      { id: 6, size: 14, durDeci: 5, arrDeci: 3, priority: 1 },
    ],
  },
  fixed15: {
    label: '15 Procesos',
    osSize: 10,
    partSizes: [4, 10, 16],
    fitAlgo: 'best',
    schedPolicy: 'SJF',
    queueMode: 'single',
    quantumDeci: 3,
    jobs: [3, 6, 9, 14, 4, 12, 8, 15, 5, 10, 7, 16, 2, 11, 13].map((sz, i) => ({
      id: i + 1,
      size: sz,
      durDeci: ((i * 3) % 6) + 2,
      arrDeci: Math.floor(i / 3) * 2,
      priority: (i % 4) + 1,
    })),
  },
};

export const DYNAMIC_PRESETS: Record<'classic' | 'frag', DynamicPreset> = {
  classic: {
    label: 'Clásico 64K',
    totalMem: 64,
    osSize: 8,
    fitAlgo: 'first',
    schedPolicy: 'FCFS',
    autoCompact: false,
    quantumDeci: 4,
    jobs: [
      { id: 1, size: 18, durDeci: 5, arrDeci: 0, priority: 2 },
      { id: 2, size: 14, durDeci: 3, arrDeci: 0, priority: 1 },
      { id: 3, size: 16, durDeci: 6, arrDeci: 1, priority: 3 },
      { id: 4, size: 12, durDeci: 4, arrDeci: 2, priority: 1 },
      { id: 5, size: 22, durDeci: 5, arrDeci: 3, priority: 2 },
      { id: 6, size: 10, durDeci: 3, arrDeci: 4, priority: 1 },
    ],
  },
  frag: {
    label: 'Frag. Externa',
    totalMem: 80,
    osSize: 10,
    fitAlgo: 'first',
    schedPolicy: 'FCFS',
    autoCompact: false,
    quantumDeci: 4,
    jobs: [
      { id: 1, size: 18, durDeci: 6, arrDeci: 0, priority: 2 },
      { id: 2, size: 14, durDeci: 2, arrDeci: 0, priority: 1 },
      { id: 3, size: 16, durDeci: 7, arrDeci: 0, priority: 2 },
      { id: 4, size: 12, durDeci: 2, arrDeci: 0, priority: 3 },
      { id: 5, size: 10, durDeci: 8, arrDeci: 0, priority: 1 },
      { id: 6, size: 24, durDeci: 4, arrDeci: 2, priority: 1 },
      { id: 7, size: 15, durDeci: 3, arrDeci: 3, priority: 2 },
    ],
  },
};

export const TALLER2_INITIAL_ALLOCATED = [
  { name: 'Part. 0', base: 0, size: 40, colorIdx: 4 },
  { name: 'Part. 1', base: 56, size: 30, colorIdx: 1 },
  { name: 'Part. 2', base: 100, size: 12, colorIdx: 3 },
  { name: 'Part. 3', base: 117, size: 30, colorIdx: 0 },
];

export const TALLER2_INITIAL_PENDING: Taller2PendingItem[] = [
  { name: 'P1', size: 13, colorIdx: 2 },
  { name: 'P2', size: 5, colorIdx: 5 },
];

export const CPU_PRESETS = {
  classic: (): CpuProcessInput[] => [
    { id: 'P1', arrival: 0, burst: 6, priority: 2 },
    { id: 'P2', arrival: 1, burst: 4, priority: 1 },
    { id: 'P3', arrival: 2, burst: 8, priority: 3 },
    { id: 'P4', arrival: 3, burst: 3, priority: 2 },
    { id: 'P5', arrival: 5, burst: 2, priority: 1 },
  ],
  p15: (): CpuProcessInput[] =>
    Array.from({ length: 15 }, (_, i) => ({
      id: `P${i + 1}`,
      arrival: Math.floor(i * 1.1),
      burst: ((i * 5) % 7) + 2,
      priority: ((i * 3) % 5) + 1,
    })),
  p25: (): CpuProcessInput[] =>
    Array.from({ length: 25 }, (_, i) => ({
      id: `P${i + 1}`,
      arrival: Math.floor(i * 1.1),
      burst: ((i * 5) % 7) + 2,
      priority: ((i * 3) % 5) + 1,
    })),
};

export interface MetricFormulaInfo {
  title: string;
  summary: string;
  formula: string;
}

export const METRIC_FORMULAS: Record<string, MetricFormulaInfo> = {
  occ: {
    title: 'Espacio Ocupado',
    summary: 'Memoria utilizada efectivamente por el Sistema Operativo y los procesos residentes activos en el instante t.',
    formula: 'Ocupado = S.O. + Σ(Tamaño de procesos en RAM)   |   % = (Ocupado / RAM Total) × 100',
  },
  free: {
    title: 'Espacio Libre',
    summary: 'Memoria disponible sin asignar (particiones libres en fijas o suma de huecos libres en dinámicas).',
    formula: 'Libre = Σ(Particiones o huecos libres)   |   % = (Libre / RAM Total) × 100',
  },
  fi: {
    title: 'Fragmentación Interna (FI)',
    summary: 'Espacio desperdiciado dentro de una partición asignada cuando el proceso ocupa menos que el tamaño fijo de esa partición.',
    formula: 'FI = Σ(Tamaño Partición Asignada − Tamaño del Proceso)   (0K en dinámicas)',
  },
  fe: {
    title: 'Fragmentación Externa (FE)',
    summary: 'Memoria libre no contigua o desperdiciada fuera de particiones mientras hay trabajos esperando por falta de un bloque suficiente.',
    formula: 'Fijas: Libre si hay cola > 0  |  Dinámicas: Libre total si bloquea o (Libre − Hueco mayor)',
  },
  ret: {
    title: 'Tiempo de Retorno (TR)',
    summary: 'Tiempo total transcurrido desde que un proceso llega al sistema hasta que finaliza su ejecución.',
    formula: 'TR = T_fin − T_llegada',
  },
  wait: {
    title: 'Tiempo de Espera (TE)',
    summary: 'Tiempo total que un proceso permanece en cola esperando memoria o turno de CPU sin ejecutarse.',
    formula: 'TE = Retorno (TR) − Estancia / Ráfaga',
  },
  resp: {
    title: 'Tiempo de Respuesta',
    summary: 'Tiempo que espera un proceso desde su llegada hasta recibir la CPU por primera vez.',
    formula: 'Respuesta = T_primer_inicio − T_llegada',
  },
  cpuUtil: {
    title: 'Uso de CPU',
    summary: 'Porcentaje del tiempo total de simulación durante el cual la CPU estuvo ejecutando procesos (no ociosa).',
    formula: 'Uso CPU = (Tiempo ocupado / Tiempo total) × 100%',
  },
  switches: {
    title: 'Cambios de Contexto',
    summary: 'Número de transiciones entre procesos distintos en la CPU a lo largo de la planificación.',
    formula: 'Conteo de cambios P_i → P_j (con P_i ≠ P_j)',
  },
};
