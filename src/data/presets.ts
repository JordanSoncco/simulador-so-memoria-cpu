import type {
  CpuProcessInput,
  DemandMode,
  DynamicTemporalConfig,
  EatConfig,
  FixedConfig,
  MemoryJobInput,
  PageTableRow,
  PagingAllocMode,
  PagingProcessInput,
  TlbPolicy,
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
      { id: 1, size: 4, durDeci: 3, arrDeci: 0 },
      { id: 2, size: 2, durDeci: 1, arrDeci: 0 },
      { id: 3, size: 7, durDeci: 5, arrDeci: 0 },
      { id: 4, size: 15, durDeci: 4, arrDeci: 0 },
      { id: 5, size: 8, durDeci: 8, arrDeci: 0 },
      { id: 6, size: 12, durDeci: 2, arrDeci: 0 },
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
      { id: 1, size: 5, durDeci: 7, arrDeci: 0 },
      { id: 2, size: 11, durDeci: 6, arrDeci: 0 },
      { id: 3, size: 15, durDeci: 8, arrDeci: 1 },
      { id: 4, size: 4, durDeci: 5, arrDeci: 1 },
      { id: 5, size: 9, durDeci: 4, arrDeci: 2 },
      { id: 6, size: 14, durDeci: 5, arrDeci: 3 },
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
      { id: 1, size: 18, durDeci: 5, arrDeci: 0 },
      { id: 2, size: 14, durDeci: 3, arrDeci: 0 },
      { id: 3, size: 16, durDeci: 6, arrDeci: 1 },
      { id: 4, size: 12, durDeci: 4, arrDeci: 2 },
      { id: 5, size: 22, durDeci: 5, arrDeci: 3 },
      { id: 6, size: 10, durDeci: 3, arrDeci: 4 },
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
      { id: 1, size: 18, durDeci: 6, arrDeci: 0 },
      { id: 2, size: 14, durDeci: 2, arrDeci: 0 },
      { id: 3, size: 16, durDeci: 7, arrDeci: 0 },
      { id: 4, size: 12, durDeci: 2, arrDeci: 0 },
      { id: 5, size: 10, durDeci: 8, arrDeci: 0 },
      { id: 6, size: 24, durDeci: 4, arrDeci: 2 },
      { id: 7, size: 15, durDeci: 3, arrDeci: 3 },
    ],
  },
};

export const CPU_PRESETS = {
  classic: (): CpuProcessInput[] => [
    { id: 'P1', arrival: 0, burst: 6 },
    { id: 'P2', arrival: 1, burst: 4 },
    { id: 'P3', arrival: 2, burst: 8 },
    { id: 'P4', arrival: 3, burst: 3 },
    { id: 'P5', arrival: 5, burst: 2 },
  ],
  p15: (): CpuProcessInput[] =>
    Array.from({ length: 15 }, (_, i) => ({
      id: `P${i + 1}`,
      arrival: Math.floor(i * 1.1),
      burst: ((i * 5) % 7) + 2,
    })),
  p25: (): CpuProcessInput[] =>
    Array.from({ length: 25 }, (_, i) => ({
      id: `P${i + 1}`,
      arrival: Math.floor(i * 1.1),
      burst: ((i * 5) % 7) + 2,
    })),
};

export interface PagingMemoryPreset {
  label: string;
  description: string;
  totalRamKB: number;
  pageSizeKB: number;
  allocMode: PagingAllocMode;
  scatterSeed: number;
  processes: PagingProcessInput[];
}

export const PAGING_MEMORY_PRESETS: Record<
  'intro' | 'act1' | 'act2' | 'act3' | 'act4',
  PagingMemoryPreset
> = {
  intro: {
    label: 'Intro 18K',
    description: 'Programa de 18 KB dividido en páginas de 4 KB repartidas en marcos no contiguos (págs. 2–6 del PDF).',
    totalRamKB: 32,
    pageSizeKB: 4,
    allocMode: 'scattered',
    scatterSeed: 7,
    processes: [{ id: 'P1', sizeKB: 18, colorIdx: 0 }],
  },
  act1: {
    label: 'Actividad 1',
    description: 'Proceso de 18 KB con páginas de 4 KB: páginas necesarias, bytes de última página y fragmentación interna.',
    totalRamKB: 32,
    pageSizeKB: 4,
    allocMode: 'scattered',
    scatterSeed: 3,
    processes: [{ id: 'P1', sizeKB: 18, colorIdx: 0 }],
  },
  act2: {
    label: 'Actividad 2',
    description: 'Sistema con páginas de 1 KB y proceso de 10 KB: rango lógico y desperdicio de memoria.',
    totalRamKB: 16,
    pageSizeKB: 1,
    allocMode: 'scattered',
    scatterSeed: 11,
    processes: [{ id: 'P1', sizeKB: 10, colorIdx: 1 }],
  },
  act3: {
    label: 'Actividad 3',
    description: 'Cuatro procesos (7K, 10K, 17K, 25K) en páginas de 4 KB: fragmentación interna individual y total.',
    totalRamKB: 80,
    pageSizeKB: 4,
    allocMode: 'scattered',
    scatterSeed: 5,
    processes: [
      { id: 'P1', sizeKB: 7, colorIdx: 0 },
      { id: 'P2', sizeKB: 10, colorIdx: 1 },
      { id: 'P3', sizeKB: 17, colorIdx: 2 },
      { id: 'P4', sizeKB: 25, colorIdx: 3 },
    ],
  },
  act4: {
    label: 'Actividad 4',
    description: 'RAM de 32 KB, página de 2 KB (16 marcos) y 6 páginas asignadas manualmente según tabla del PDF.',
    totalRamKB: 32,
    pageSizeKB: 2,
    allocMode: 'manual',
    scatterSeed: 1,
    processes: [
      { id: 'P1', sizeKB: 12, colorIdx: 4, manualFrames: [10, 3, 12, 5, 7, 1] },
    ],
  },
};

export interface PagingMmuPreset {
  label: string;
  description: string;
  totalFrames: number;
  pageSizeBytes: number;
  tlbSize: number;
  tlbPolicy: TlbPolicy;
  demandMode: DemandMode;
  pageTable: PageTableRow[];
  addresses: number[];
}

export const PAGING_MMU_PRESETS: Record<
  'act0' | 'act4' | 'taller1' | 'taller2',
  PagingMmuPreset
> = {
  act0: {
    label: 'Actividad p.11',
    description: 'Página de 1024 B, página 3 en marco 6, desplazamiento 200 B (L = 3272).',
    totalFrames: 8,
    pageSizeBytes: 1024,
    tlbSize: 4,
    tlbPolicy: 'LRU',
    demandMode: 'fixed_table',
    pageTable: [
      { page: 0, frame: 4, valid: 1 },
      { page: 1, frame: 1, valid: 1 },
      { page: 2, frame: 7, valid: 1 },
      { page: 3, frame: 6, valid: 1 },
    ],
    addresses: [3272, 2148, 3272],
  },
  act4: {
    label: 'Actividad 4',
    description: 'RAM 32 KB (16 marcos × 2048 B). Traduce 500, 2500, 4500, 7500, 10500 y prueba límite 13000.',
    totalFrames: 16,
    pageSizeBytes: 2048,
    tlbSize: 4,
    tlbPolicy: 'LRU',
    demandMode: 'fixed_table',
    pageTable: [
      { page: 0, frame: 10, valid: 1 },
      { page: 1, frame: 3, valid: 1 },
      { page: 2, frame: 12, valid: 1 },
      { page: 3, frame: 5, valid: 1 },
      { page: 4, frame: 7, valid: 1 },
      { page: 5, frame: 1, valid: 1 },
    ],
    addresses: [500, 2500, 4500, 7500, 10500, 13000],
  },
  taller1: {
    label: 'Taller 1 (Inicial)',
    description: '10 páginas × 2 KB en paginación por demanda: solo páginas 3→5 y 4→2 cargadas al inicio (V=1).',
    totalFrames: 12,
    pageSizeBytes: 2048,
    tlbSize: 4,
    tlbPolicy: 'LRU',
    demandMode: 'active_demand',
    pageTable: [
      { page: 0, frame: 0, valid: 0 },
      { page: 1, frame: 0, valid: 0 },
      { page: 2, frame: 0, valid: 0 },
      { page: 3, frame: 5, valid: 1 },
      { page: 4, frame: 2, valid: 1 },
      { page: 5, frame: 0, valid: 0 },
      { page: 6, frame: 0, valid: 0 },
      { page: 7, frame: 0, valid: 0 },
      { page: 8, frame: 0, valid: 0 },
      { page: 9, frame: 0, valid: 0 },
    ],
    addresses: [6500, 8400, 1000, 6500],
  },
  taller2: {
    label: 'Taller 2 (Demanda)',
    description: 'Tabla de páginas del Taller 2 con direcciones 1000, 3500, 8000 y 19500 (activa Demanda para resolver fallos).',
    totalFrames: 12,
    pageSizeBytes: 2048,
    tlbSize: 4,
    tlbPolicy: 'LRU',
    demandMode: 'fixed_table',
    pageTable: [
      { page: 0, frame: 3, valid: 1 },
      { page: 1, frame: 4, valid: 1 },
      { page: 2, frame: 3, valid: 0 },
      { page: 3, frame: 4, valid: 0 },
      { page: 4, frame: 1, valid: 0 },
      { page: 5, frame: 3, valid: 0 },
      { page: 6, frame: 4, valid: 0 },
      { page: 7, frame: 8, valid: 1 },
      { page: 8, frame: 1, valid: 0 },
      { page: 9, frame: 3, valid: 0 },
    ],
    addresses: [1000, 3500, 8000, 19500],
  },
};

export interface PagingEatPreset extends EatConfig {
  label: string;
  description: string;
}

export const PAGING_EAT_PRESETS: Record<'taller3' | 'taller4', PagingEatPreset> = {
  taller3: {
    label: 'Taller 3 (1 Nivel)',
    description: 'Paginación de 1 nivel: RAM=80 ns, TLB=10 ns, objetivo<100 ns (h>87.5%); con h=90% y disco=10 ms para EAT=200 ns.',
    levels: 1,
    memNs: 80,
    tlbNs: 10,
    hitRatePct: 90,
    faultMs: 10,
    faultRate: 0.0000102,
    targetEatNs: 100,
    targetDemandEatNs: 200,
  },
  taller4: {
    label: 'Taller 4 (2 Niveles)',
    description: 'Paginación de 2 niveles: RAM=80 ns, TLB=10 ns, h=95%, fallo=20 ms, p=1/1,000,000 y objetivo<100 ns.',
    levels: 2,
    memNs: 80,
    tlbNs: 10,
    hitRatePct: 95,
    faultMs: 20,
    faultRate: 0.000001,
    targetEatNs: 100,
    targetDemandEatNs: 100,
  },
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
    title: 'Tiempo de Retorno (T.R.)',
    summary: 'Tiempo total transcurrido desde que un proceso llega al sistema (T.LL) hasta su finalización (T.F.).',
    formula: 'T.R. = T.F. − T.LL   |   TR̄ = Σ T.R. / #P',
  },
  wait: {
    title: 'Tiempo de Espera (T.E.)',
    summary: 'Tiempo total que un proceso permanece en la cola de listos esperando su turno de CPU sin ejecutarse.',
    formula: 'T.E. = T.R. − T.S.   |   TĒ = Σ T.E. / #P',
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
  pagingFrames: {
    title: 'Marcos de Página',
    summary: 'Bloques físicos de tamaño fijo en los que se divide la memoria RAM para alojar páginas no contiguas.',
    formula: 'Total marcos = ⌊RAM Total / Tamaño Página⌋   |   Páginas = ⌈Proceso / Tamaño Página⌉',
  },
  pagingFI: {
    title: 'Fragmentación Interna (Paginación)',
    summary: 'Espacio no utilizado dentro del último marco asignado a un proceso cuando su tamaño no es múltiplo exacto del tamaño de página.',
    formula: 'FI = (Páginas × Tamaño Página) − Tamaño del Proceso',
  },
  pagingFE: {
    title: 'Fragmentación Externa (Eliminada)',
    summary: 'En paginación pura cualquier marco libre puede asignarse a cualquier página aunque no sean contiguos, eliminando la fragmentación externa.',
    formula: 'FE = 0 KB (0.0%) gracias a la asignación no contigua',
  },
  tlbHit: {
    title: 'Tasa de Aciertos TLB (Hit Ratio)',
    summary: 'Porcentaje de referencias lógicas resueltas directamente en la caché rápida TLB dentro de la MMU sin leer la tabla de páginas en RAM.',
    formula: 'h = (TLB Hits / Total Accesos válidos) × 100%',
  },
  pageFaults: {
    title: 'Fallos de Página (Bit V = 0)',
    summary: 'Ocurren cuando la CPU referencia una página cuyo bit de validez es 0 (no está cargada en un marco físico de RAM).',
    formula: 'Fallo si V(p) = 0  →  En demanda activa carga en marco libre y actualiza V = 1',
  },
  eat: {
    title: 'Tiempo Efectivo de Acceso (EAT)',
    summary: 'Latencia promedio de acceso a memoria ponderando aciertos/fallos de TLB, niveles de tabla de páginas y tasa de fallos de página p.',
    formula: 'EAT_RAM = h·(t_TLB + t_mem) + (1−h)·(t_TLB + (N+1)·t_mem)   |   EAT = (1−p)·EAT_RAM + p·t_fallo',
  },
};
