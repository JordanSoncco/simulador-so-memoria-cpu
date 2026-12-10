export type ModuleId = 'fixed' | 'dynamic' | 'paging' | 'cpu';

export type FixedFitAlgo = 'best' | 'first' | 'worst';
export type DynamicFitAlgo = 'first' | 'best' | 'worst';
export type MemSchedPolicy = 'FCFS' | 'SJF' | 'SRTF' | 'RR';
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

/* =========================================================================
   MÓDULO 3: PLANIFICACIÓN DE CPU
   ========================================================================= */

export type CpuAlgo = 'FCFS' | 'SJF' | 'SRTF' | 'RR';

export interface CpuProcessInput {
  id: string;
  arrival: number; // T.LL
  burst: number;   // T.S.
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
  sumBurst: number;
  sumTR: number;
  sumTE: number;
  avgTR: number;
  avgTE: number;
  avgResp: number;
  cpuUtil: number;
}

/* =========================================================================
   MÓDULO 4: PAGINACIÓN, TLB, DEMANDA Y EAT
   ========================================================================= */

export type PagingSubView = 'frames' | 'mmu' | 'eat';
export type PagingAllocMode = 'scattered' | 'sequential' | 'manual';

export interface PagingProcessInput {
  id: string;
  sizeKB: number;
  colorIdx?: number;
  manualFrames?: number[];
}

export interface PagingFrameCell {
  frame: number;
  processId: string | null;
  pageNum: number | null;
  usedKB: number;
  fiKB: number;
  colorIdx: number;
}

export interface PagingPageEntry {
  page: number;
  frame: number | null;
  usedKB: number;
  fiKB: number;
}

export interface PagingProcessMetrics {
  id: string;
  sizeKB: number;
  sizeBytes: number;
  colorIdx: number;
  pagesNeeded: number;
  assignedKB: number;
  assignedBytes: number;
  lastPageUsedKB: number;
  lastPageUsedBytes: number;
  internalFragKB: number;
  internalFragBytes: number;
  logicalRangeEnd: number;
  offsetBits: number;
  pageBits: number;
  logicalAddrBits: number;
  unallocated: boolean;
  pageTable: PagingPageEntry[];
}

export interface PagingMemoryConfig {
  totalRamKB: number;
  pageSizeKB: number;
  allocMode: PagingAllocMode;
  scatterSeed: number;
  processes: PagingProcessInput[];
}

export interface PagingMemoryResult {
  totalRamKB: number;
  pageSizeKB: number;
  pageSizeBytes: number;
  totalFrames: number;
  usedFrames: number;
  freeFrames: number;
  occKB: number;
  occPct: number;
  freeKB: number;
  freePct: number;
  fiKB: number;
  fiBytes: number;
  fiPct: number;
  feKB: number;
  fePct: number;
  frameBits: number;
  offsetBits: number;
  frames: PagingFrameCell[];
  processes: PagingProcessMetrics[];
}

export type TlbPolicy = 'LRU' | 'FIFO';
export type DemandMode = 'fixed_table' | 'active_demand';

export interface PageTableRow {
  page: number;
  frame: number;
  valid: 0 | 1;
}

export interface TlbEntry {
  page: number;
  frame: number;
  insertedAt: number;
  lastUsedAt: number;
}

export type TranslationStatus = 'ok' | 'page_fault' | 'out_of_range' | 'no_free_frame';

export interface AddressTranslationStep {
  stepIndex: number;
  rawLogical: number;
  page: number;
  offset: number;
  status: TranslationStatus;
  tlbHit: boolean;
  resolvedByDemand: boolean;
  assignedFrame: number | null;
  physicalAddress: number | null;
  evictedTlbPage: number | null;
  formula: string;
  note: string;
  tlbSnapshot: TlbEntry[];
  tableSnapshot: PageTableRow[];
}

export interface MmuTraceConfig {
  totalFrames: number;
  pageSizeBytes: number;
  pageTable: PageTableRow[];
  addresses: number[];
  tlbSize: number;
  tlbPolicy: TlbPolicy;
  demandMode: DemandMode;
}

export interface MmuTraceResult {
  pageSizeBytes: number;
  totalFrames: number;
  logicalLimitBytes: number;
  offsetBits: number;
  pageBits: number;
  logicalAddrBits: number;
  frameBits: number;
  steps: AddressTranslationStep[];
  tlbHits: number;
  tlbMisses: number;
  tlbLookups: number;
  hitRatioPct: number;
  pageFaults: number;
  outOfRangeCount: number;
  finalTlb: TlbEntry[];
  finalTable: PageTableRow[];
}

export type EatLevels = 1 | 2;

export interface EatConfig {
  levels: EatLevels;
  memNs: number;
  tlbNs: number;
  hitRatePct: number;
  faultMs: number;
  faultRate: number;
  targetEatNs: number;
  targetDemandEatNs: number;
}

export interface EatLevelSummary {
  levels: EatLevels;
  hitTimeNs: number;
  missTimeNs: number;
  eatRamNs: number;
  eatTotalNs: number;
  slowdownFactor: number;
  minHitRatePct: number | null;
  minHitFeasible: boolean;
  maxFaultRate: number | null;
  maxFaultOneIn: number | null;
  maxFaultFeasible: boolean;
}

export interface EatResult {
  active: EatLevelSummary;
  level1: EatLevelSummary;
  level2: EatLevelSummary;
  hitCurve: Array<{ hPct: number; eat1: number; eat2: number }>;
  faultCurve: Array<{ exp: number; p: number; eat1: number; eat2: number }>;
}
