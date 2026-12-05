export type ModuleId = 'fixed' | 'dynamic' | 'cpu';

export type FixedFitAlgo = 'best' | 'first' | 'worst';
export type DynamicFitAlgo = 'first' | 'best' | 'worst' | 'next';
export type MemSchedPolicy = 'FCFS' | 'SJF' | 'PRIO' | 'RR';
export type FixedQueueMode = 'per_partition' | 'single';

export type EventKind =
  | 'arrive'
  | 'alloc'
  | 'finish'
  | 'swap'
  | 'compact'
  | 'block'
  | 'idle';

export interface SimEvent {
  kind: EventKind;
  text: string;
}

export interface MemoryJobInput {
  id: number;
  size: number;
  durDeci: number;
  arrDeci: number;
  priority: number;
}

/* =========================================================================
   MÓDULO 1: PARTICIONES FIJAS
   ========================================================================= */

export interface FixedConfig {
  osSize: number;
  partSizes: number[];
  fitAlgo: FixedFitAlgo;
  schedPolicy: MemSchedPolicy;
  queueMode: FixedQueueMode;
  quantumDeci: number;
}

export interface FixedPartitionState {
  name: string;
  size: number;
  base: number;
  jobId: number | null;
  jobSize: number;
  colorIdx: number;
  fi: number;
  q: number[];
}

export interface FixedSnapshot {
  tDeci: number;
  partStates: FixedPartitionState[];
  singleQ: number[];
  waitCnt: number;
  occ: number;
  occPct: number;
  freeMem: number;
  freePct: number;
  fi: number;
  fiPct: number;
  fe: number;
  fePct: number;
  events: SimEvent[];
}

export interface FixedTransition {
  startDeci: number;
  endDeci: number;
  snap: FixedSnapshot;
  sig: string;
}

export interface FixedJobResult extends MemoryJobInput {
  ord: number;
  colorIdx: number;
  remaining: number;
  assignedPart: number | null;
  firstStartDeci: number | null;
  endDeci: number | null;
  rejected: boolean;
}

export interface FixedPartitionSegment {
  jobId: number;
  size: number;
  startDeci: number;
  endDeci: number;
  colorIdx: number;
  fi: number;
}

export interface FixedPartitionSchedule {
  index: number;
  name: string;
  size: number;
  base: number;
  schedule: FixedPartitionSegment[];
}

export interface FixedSimResult {
  osSize: number;
  totalMem: number;
  parts: FixedPartitionSchedule[];
  jobs: FixedJobResult[];
  snapshots: FixedSnapshot[];
  transitions: FixedTransition[];
  maxDeci: number;
  avgReturn: number;
  avgWait: number;
  avgOcc: number;
  avgOccPct: number;
  avgFI: number;
  avgFIPct: number;
  avgFE: number;
  avgFEPct: number;
  queueMode: FixedQueueMode;
}

/* =========================================================================
   MÓDULO 2: PARTICIONES DINÁMICAS
   ========================================================================= */

export interface MemoryBlock {
  name: string;
  base: number;
  size: number;
  status: 'allocated' | 'free';
  colorIdx: number;
  isOS?: boolean;
  isNew?: boolean;
  jobId?: number | null;
}

export interface AllocResult {
  ok: boolean;
  blocks: MemoryBlock[];
  ptr: number;
  placedBase?: number;
  rem?: number;
}

export interface DynamicTemporalConfig {
  totalMem: number;
  osSize: number;
  fitAlgo: DynamicFitAlgo;
  schedPolicy: MemSchedPolicy;
  autoCompact: boolean;
  quantumDeci: number;
}

export interface DynamicJobResult extends MemoryJobInput {
  ord: number;
  colorIdx: number;
  remaining: number;
  inMem: boolean;
  slice: number;
  firstStartDeci: number | null;
  endDeci: number | null;
  rejected: boolean;
}

export interface DynamicSnapshot {
  tDeci: number;
  blocks: MemoryBlock[];
  ptr: number;
  wait: Array<{ id: number; size: number; blocked: boolean }>;
  holeCount: number;
  blocked: boolean;
  occ: number;
  occPct: number;
  freeMem: number;
  freePct: number;
  fi: number;
  fiPct: number;
  fe: number;
  fePct: number;
  note: string;
  events: SimEvent[];
}

export interface DynamicTransition {
  startDeci: number;
  endDeci: number;
  snap: DynamicSnapshot;
  sig: string;
}

export interface DynamicTemporalResult {
  totalMem: number;
  osSize: number;
  jobs: DynamicJobResult[];
  snapshots: DynamicSnapshot[];
  transitions: DynamicTransition[];
  compactions: number;
  maxDeci: number;
  avgReturn: number;
  avgOcc: number;
  avgOccPct: number;
  avgFE: number;
  avgFEPct: number;
}

export interface Taller2PendingItem {
  name: string;
  size: number;
  colorIdx: number;
}

/* =========================================================================
   MÓDULO 3: PLANIFICACIÓN DE CPU
   ========================================================================= */

export type CpuAlgo =
  | 'FCFS'
  | 'SJF'
  | 'SRTF'
  | 'RR'
  | 'PRIO_NP'
  | 'PRIO_P'
  | 'HRRN';

export type PrioDirection = 'low' | 'high';

export interface CpuProcessInput {
  id: string;
  arrival: number;
  burst: number;
  priority: number;
}

export interface CpuTick {
  t: number;
  id: string | null;
  colorIdx: number;
  ready: string[];
  events: SimEvent[];
}

export interface CpuSegment {
  id: string | null;
  colorIdx: number;
  start: number;
  end: number;
}

export interface CpuProcessResult extends CpuProcessInput {
  colorIdx: number;
  rem: number;
  start: number | null;
  end: number | null;
  tr: number;
  te: number;
  resp: number;
}

export interface CpuSimResult {
  ticks: CpuTick[];
  segments: CpuSegment[];
  results: CpuProcessResult[];
  totalTime: number;
  switches: number;
  avgTR: number;
  avgTE: number;
  avgResp: number;
  cpuUtil: number;
}
