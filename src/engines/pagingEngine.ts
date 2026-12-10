import type {
  AddressTranslationStep,
  EatConfig,
  EatLevelSummary,
  EatLevels,
  EatResult,
  MmuTraceConfig,
  MmuTraceResult,
  PageTableRow,
  PagingFrameCell,
  PagingMemoryConfig,
  PagingMemoryResult,
  PagingPageEntry,
  PagingProcessMetrics,
  TlbEntry,
} from '../types/simulation';

function buildFrameOrder(totalFrames: number, mode: 'scattered' | 'sequential' | 'manual', seed: number): number[] {
  const order = Array.from({ length: totalFrames }, (_, i) => i);
  if (mode !== 'scattered' || totalFrames <= 1) return order;

  // Deterministic Fisher-Yates using xorshift32 so scattered frames stay reproducible
  let state = (seed | 0) ^ 0x9e3779b9;
  if (state === 0) state = 0x13579bdf;
  for (let i = order.length - 1; i > 0; i--) {
    state ^= state << 13;
    state ^= state >>> 17;
    state ^= state << 5;
    const j = Math.abs(state) % (i + 1);
    const tmp = order[i];
    order[i] = order[j];
    order[j] = tmp;
  }
  return order;
}

function roundKB(val: number): number {
  return Math.round(val * 1000) / 1000;
}

function bitsForCount(n: number): number {
  if (n <= 1) return 1;
  return Math.ceil(Math.log2(n));
}

export function simulatePagingMemory(config: PagingMemoryConfig): PagingMemoryResult {
  const pageSizeKB = Math.max(0.25, config.pageSizeKB || 1);
  const totalRamKB = Math.max(pageSizeKB, config.totalRamKB || pageSizeKB);
  const totalFrames = Math.max(1, Math.floor(totalRamKB / pageSizeKB));
  const pageSizeBytes = Math.round(pageSizeKB * 1024);

  const frames: PagingFrameCell[] = Array.from({ length: totalFrames }, (_, frame) => ({
    frame,
    processId: null,
    pageNum: null,
    usedKB: 0,
    fiKB: 0,
    colorIdx: -1,
  }));

  const freeSet = new Set<number>(Array.from({ length: totalFrames }, (_, i) => i));
  const frameOrder = buildFrameOrder(totalFrames, config.allocMode, config.scatterSeed);

  const takeNextFreeFrame = (): number | null => {
    for (const f of frameOrder) {
      if (freeSet.has(f)) {
        freeSet.delete(f);
        return f;
      }
    }
    return null;
  };

  const processes: PagingProcessMetrics[] = [];
  let totalOccKB = 0;
  let totalFiKB = 0;
  let usedFrames = 0;

  config.processes.forEach((proc, idx) => {
    const sizeKB = Math.max(0.001, proc.sizeKB);
    const sizeBytes = Math.round(sizeKB * 1024);
    const colorIdx = proc.colorIdx ?? idx;
    const pagesNeeded = Math.max(1, Math.ceil(sizeKB / pageSizeKB));
    const assignedKB = roundKB(pagesNeeded * pageSizeKB);
    const assignedBytes = pagesNeeded * pageSizeBytes;

    const remBytes = sizeBytes % pageSizeBytes;
    const lastPageUsedBytes = remBytes === 0 ? pageSizeBytes : remBytes;
    const lastPageUsedKB = roundKB(lastPageUsedBytes / 1024);
    const internalFragBytes = assignedBytes - sizeBytes;
    const internalFragKB = roundKB(internalFragBytes / 1024);

    const offsetBits = bitsForCount(pageSizeBytes);
    const pageBits = bitsForCount(pagesNeeded);
    const logicalAddrBits = offsetBits + pageBits;
    const logicalRangeEnd = Math.max(0, sizeBytes - 1);

    const pageTable: PagingPageEntry[] = [];
    const canFit = freeSet.size >= pagesNeeded;

    if (!canFit) {
      for (let p = 0; p < pagesNeeded; p++) {
        const isLast = p === pagesNeeded - 1;
        const pUsed = isLast ? lastPageUsedKB : pageSizeKB;
        const pFi = roundKB(pageSizeKB - pUsed);
        pageTable.push({ page: p, frame: null, usedKB: pUsed, fiKB: pFi });
      }
      processes.push({
        id: proc.id,
        sizeKB: roundKB(sizeKB),
        sizeBytes,
        colorIdx,
        pagesNeeded,
        assignedKB,
        assignedBytes,
        lastPageUsedKB,
        lastPageUsedBytes,
        internalFragKB,
        internalFragBytes,
        logicalRangeEnd,
        offsetBits,
        pageBits,
        logicalAddrBits,
        unallocated: true,
        pageTable,
      });
      return;
    }

    for (let p = 0; p < pagesNeeded; p++) {
      let chosen: number | null = null;
      if (config.allocMode === 'manual' && proc.manualFrames && proc.manualFrames[p] !== undefined) {
        const candidate = Math.trunc(proc.manualFrames[p]);
        if (candidate >= 0 && candidate < totalFrames && freeSet.has(candidate)) {
          freeSet.delete(candidate);
          chosen = candidate;
        }
      }
      if (chosen === null) {
        chosen = takeNextFreeFrame();
      }

      const isLast = p === pagesNeeded - 1;
      const pUsed = isLast ? lastPageUsedKB : pageSizeKB;
      const pFi = roundKB(pageSizeKB - pUsed);

      if (chosen !== null) {
        frames[chosen] = {
          frame: chosen,
          processId: proc.id,
          pageNum: p,
          usedKB: pUsed,
          fiKB: pFi,
          colorIdx,
        };
        usedFrames++;
      }

      pageTable.push({
        page: p,
        frame: chosen,
        usedKB: pUsed,
        fiKB: pFi,
      });
    }

    totalOccKB = roundKB(totalOccKB + sizeKB);
    totalFiKB = roundKB(totalFiKB + internalFragKB);

    processes.push({
      id: proc.id,
      sizeKB: roundKB(sizeKB),
      sizeBytes,
      colorIdx,
      pagesNeeded,
      assignedKB,
      assignedBytes,
      lastPageUsedKB,
      lastPageUsedBytes,
      internalFragKB,
      internalFragBytes,
      logicalRangeEnd,
      offsetBits,
      pageBits,
      logicalAddrBits,
      unallocated: false,
      pageTable,
    });
  });

  const freeFrames = totalFrames - usedFrames;
  const freeKB = roundKB(freeFrames * pageSizeKB);
  const usableRamKB = totalFrames * pageSizeKB;
  const fiBytes = Math.round(totalFiKB * 1024);

  return {
    totalRamKB,
    pageSizeKB,
    pageSizeBytes,
    totalFrames,
    usedFrames,
    freeFrames,
    occKB: totalOccKB,
    occPct: usableRamKB > 0 ? (totalOccKB / usableRamKB) * 100 : 0,
    freeKB,
    freePct: usableRamKB > 0 ? (freeKB / usableRamKB) * 100 : 0,
    fiKB: totalFiKB,
    fiBytes,
    fiPct: usableRamKB > 0 ? (totalFiKB / usableRamKB) * 100 : 0,
    feKB: 0,
    fePct: 0,
    frameBits: bitsForCount(totalFrames),
    offsetBits: bitsForCount(pageSizeBytes),
    frames,
    processes,
  };
}

function insertIntoTlb(
  tlb: TlbEntry[],
  page: number,
  frame: number,
  stepIndex: number,
  tlbSize: number,
  policy: 'LRU' | 'FIFO'
): number | null {
  if (tlbSize <= 0) return null;
  const existing = tlb.find((e) => e.page === page);
  if (existing) {
    existing.frame = frame;
    existing.lastUsedAt = stepIndex;
    return null;
  }

  let evictedPage: number | null = null;
  if (tlb.length >= tlbSize) {
    let victimIdx = 0;
    for (let i = 1; i < tlb.length; i++) {
      const a = tlb[i];
      const b = tlb[victimIdx];
      const metricA = policy === 'LRU' ? a.lastUsedAt : a.insertedAt;
      const metricB = policy === 'LRU' ? b.lastUsedAt : b.insertedAt;
      if (metricA < metricB) victimIdx = i;
    }
    evictedPage = tlb[victimIdx].page;
    tlb.splice(victimIdx, 1);
  }

  tlb.push({
    page,
    frame,
    insertedAt: stepIndex,
    lastUsedAt: stepIndex,
  });
  return evictedPage;
}

export function simulateMmuTrace(config: MmuTraceConfig): MmuTraceResult {
  const pageSizeBytes = Math.max(16, Math.round(config.pageSizeBytes || 1024));
  const totalFrames = Math.max(1, Math.round(config.totalFrames || 1));
  const tlbSize = Math.max(0, Math.round(config.tlbSize));
  const currentTable: PageTableRow[] = config.pageTable.map((row) => ({ ...row }));
  const tlb: TlbEntry[] = [];
  const logicalLimitBytes = currentTable.length * pageSizeBytes;

  let tlbHits = 0;
  let tlbMisses = 0;
  let tlbLookups = 0;
  let pageFaults = 0;
  let outOfRangeCount = 0;

  const steps: AddressTranslationStep[] = config.addresses.map((rawLogical, stepIndex) => {
    if (rawLogical < 0 || rawLogical >= logicalLimitBytes) {
      outOfRangeCount++;
      const page = Math.floor(rawLogical / pageSizeBytes);
      const offset = ((rawLogical % pageSizeBytes) + pageSizeBytes) % pageSizeBytes;
      return {
        stepIndex,
        rawLogical,
        page,
        offset,
        status: 'out_of_range',
        tlbHit: false,
        resolvedByDemand: false,
        assignedFrame: null,
        physicalAddress: null,
        evictedTlbPage: null,
        formula: `L=${rawLogical} fuera de [0, ${Math.max(0, logicalLimitBytes - 1)}]`,
        note: `Error de protección: la dirección lógica ${rawLogical} supera el espacio lógico del proceso (${currentTable.length} páginas × ${pageSizeBytes} B = ${logicalLimitBytes} B).`,
        tlbSnapshot: tlb.map((e) => ({ ...e })),
        tableSnapshot: currentTable.map((r) => ({ ...r })),
      };
    }

    const page = Math.floor(rawLogical / pageSizeBytes);
    const offset = rawLogical % pageSizeBytes;
    const row = currentTable[page];
    tlbLookups++;

    const tlbEntry = tlb.find((e) => e.page === page);
    if (tlbEntry && row.valid === 1) {
      tlbHits++;
      tlbEntry.lastUsedAt = stepIndex;
      const frame = tlbEntry.frame;
      const df = frame * pageSizeBytes + offset;
      return {
        stepIndex,
        rawLogical,
        page,
        offset,
        status: 'ok',
        tlbHit: true,
        resolvedByDemand: false,
        assignedFrame: frame,
        physicalAddress: df,
        evictedTlbPage: null,
        formula: `DF = (${frame} × ${pageSizeBytes}) + ${offset} = ${df}`,
        note: `TLB Hit en página ${page} → marco ${frame}. Traducción directa sin consultar la tabla de páginas en RAM.`,
        tlbSnapshot: tlb.map((e) => ({ ...e })),
        tableSnapshot: currentTable.map((r) => ({ ...r })),
      };
    }

    tlbMisses++;

    if (row.valid === 1) {
      const evictedTlbPage = insertIntoTlb(
        tlb,
        page,
        row.frame,
        stepIndex,
        tlbSize,
        config.tlbPolicy
      );
      const df = row.frame * pageSizeBytes + offset;
      return {
        stepIndex,
        rawLogical,
        page,
        offset,
        status: 'ok',
        tlbHit: false,
        resolvedByDemand: false,
        assignedFrame: row.frame,
        physicalAddress: df,
        evictedTlbPage,
        formula: `DF = (${row.frame} × ${pageSizeBytes}) + ${offset} = ${df}`,
        note: `TLB Miss → Tabla de Páginas indica P${page} en marco ${row.frame} (V=1). Se actualiza la TLB${evictedTlbPage !== null ? ` (reemplazando P${evictedTlbPage} por ${config.tlbPolicy})` : ''}.`,
        tlbSnapshot: tlb.map((e) => ({ ...e })),
        tableSnapshot: currentTable.map((r) => ({ ...r })),
      };
    }

    // row.valid === 0 -> Page Fault
    pageFaults++;

    if (config.demandMode === 'fixed_table') {
      return {
        stepIndex,
        rawLogical,
        page,
        offset,
        status: 'page_fault',
        tlbHit: false,
        resolvedByDemand: false,
        assignedFrame: null,
        physicalAddress: null,
        evictedTlbPage: null,
        formula: `P${page} con Bit de Validez V = 0 → Fallo de Página`,
        note: `TLB Miss → Página ${page} tiene V=0 (no residente en RAM). En modo Tabla fija se produce un fallo de página y la dirección física no puede traducirse.`,
        tlbSnapshot: tlb.map((e) => ({ ...e })),
        tableSnapshot: currentTable.map((r) => ({ ...r })),
      };
    }

    // active_demand: find a free physical frame not held by any valid page
    const occupiedFrames = new Set<number>(
      currentTable.filter((r) => r.valid === 1).map((r) => r.frame)
    );
    let freeFrame: number | null = null;
    for (let f = 0; f < totalFrames; f++) {
      if (!occupiedFrames.has(f)) {
        freeFrame = f;
        break;
      }
    }

    if (freeFrame === null) {
      return {
        stepIndex,
        rawLogical,
        page,
        offset,
        status: 'no_free_frame',
        tlbHit: false,
        resolvedByDemand: false,
        assignedFrame: null,
        physicalAddress: null,
        evictedTlbPage: null,
        formula: `P${page} (V = 0) sin marcos libres en RAM (${totalFrames} ocupados)`,
        note: `Fallo de página en P${page}, pero todos los ${totalFrames} marcos físicos están ocupados por páginas válidas.`,
        tlbSnapshot: tlb.map((e) => ({ ...e })),
        tableSnapshot: currentTable.map((r) => ({ ...r })),
      };
    }

    row.frame = freeFrame;
    row.valid = 1;
    const evictedTlbPage = insertIntoTlb(
      tlb,
      page,
      freeFrame,
      stepIndex,
      tlbSize,
      config.tlbPolicy
    );
    const df = freeFrame * pageSizeBytes + offset;

    return {
      stepIndex,
      rawLogical,
      page,
      offset,
      status: 'ok',
      tlbHit: false,
      resolvedByDemand: true,
      assignedFrame: freeFrame,
      physicalAddress: df,
      evictedTlbPage,
      formula: `Demanda carga P${page} → marco ${freeFrame} (V=1) ⇒ DF = (${freeFrame} × ${pageSizeBytes}) + ${offset} = ${df}`,
      note: `Fallo de página atendido por demanda: el S.O. carga P${page} desde disco al marco libre ${freeFrame}, activa V=1, actualiza la TLB y traduce a ${df}.`,
      tlbSnapshot: tlb.map((e) => ({ ...e })),
      tableSnapshot: currentTable.map((r) => ({ ...r })),
    };
  });

  const offsetBits = bitsForCount(pageSizeBytes);
  const pageBits = bitsForCount(currentTable.length);
  const frameBits = bitsForCount(totalFrames);

  return {
    pageSizeBytes,
    totalFrames,
    logicalLimitBytes,
    offsetBits,
    pageBits,
    logicalAddrBits: offsetBits + pageBits,
    frameBits,
    steps,
    tlbHits,
    tlbMisses,
    tlbLookups,
    hitRatioPct: tlbLookups > 0 ? (tlbHits / tlbLookups) * 100 : 0,
    pageFaults,
    outOfRangeCount,
    finalTlb: tlb.map((e) => ({ ...e })),
    finalTable: currentTable.map((r) => ({ ...r })),
  };
}

function summarizeEatForLevels(levels: EatLevels, config: EatConfig): EatLevelSummary {
  const memNs = Math.max(0.1, config.memNs);
  const tlbNs = Math.max(0, config.tlbNs);
  const h = Math.min(1, Math.max(0, config.hitRatePct / 100));
  const faultNs = Math.max(0, config.faultMs) * 1_000_000;
  const p = Math.min(1, Math.max(0, config.faultRate));

  const hitTimeNs = tlbNs + memNs;
  const missTimeNs = tlbNs + (levels + 1) * memNs;
  const eatRamNs = h * hitTimeNs + (1 - h) * missTimeNs;
  const eatTotalNs = (1 - p) * eatRamNs + p * faultNs;
  const slowdownFactor = eatTotalNs / memNs;

  let minHitFeasible = true;
  let minHitRatePct: number | null = null;
  if (config.targetEatNs <= hitTimeNs) {
    minHitFeasible = false;
    minHitRatePct = null;
  } else if (config.targetEatNs >= missTimeNs) {
    minHitRatePct = 0;
  } else {
    minHitRatePct = ((missTimeNs - config.targetEatNs) / (levels * memNs)) * 100;
  }

  let maxFaultFeasible = true;
  let maxFaultRate: number | null = null;
  let maxFaultOneIn: number | null = null;
  if (config.targetDemandEatNs <= eatRamNs || faultNs <= eatRamNs) {
    maxFaultFeasible = false;
  } else {
    maxFaultRate = (config.targetDemandEatNs - eatRamNs) / (faultNs - eatRamNs);
    maxFaultOneIn = maxFaultRate > 0 ? 1 / maxFaultRate : null;
  }

  return {
    levels,
    hitTimeNs,
    missTimeNs,
    eatRamNs,
    eatTotalNs,
    slowdownFactor,
    minHitRatePct,
    minHitFeasible,
    maxFaultRate,
    maxFaultOneIn,
    maxFaultFeasible,
  };
}

export function calculateEat(config: EatConfig): EatResult {
  const level1 = summarizeEatForLevels(1, config);
  const level2 = summarizeEatForLevels(2, config);
  const active = config.levels === 1 ? level1 : level2;

  const hitCurve: Array<{ hPct: number; eat1: number; eat2: number }> = [];
  for (let hPct = 0; hPct <= 100; hPct += 5) {
    const h = hPct / 100;
    hitCurve.push({
      hPct,
      eat1: h * level1.hitTimeNs + (1 - h) * level1.missTimeNs,
      eat2: h * level2.hitTimeNs + (1 - h) * level2.missTimeNs,
    });
  }

  const faultNs = Math.max(0, config.faultMs) * 1_000_000;
  const faultCurve: Array<{ exp: number; p: number; eat1: number; eat2: number }> = [];
  for (let exp = -8; exp <= -3 + 1e-9; exp += 0.5) {
    const cleanExp = Math.round(exp * 10) / 10;
    const p = Math.pow(10, cleanExp);
    faultCurve.push({
      exp: cleanExp,
      p,
      eat1: (1 - p) * level1.eatRamNs + p * faultNs,
      eat2: (1 - p) * level2.eatRamNs + p * faultNs,
    });
  }

  return {
    active,
    level1,
    level2,
    hitCurve,
    faultCurve,
  };
}
