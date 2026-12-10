import { describe, expect, it } from 'vitest';
import {
  PAGING_EAT_PRESETS,
  PAGING_MEMORY_PRESETS,
  PAGING_MMU_PRESETS,
} from '../../data/presets';
import {
  calculateEat,
  simulateMmuTrace,
  simulatePagingMemory,
} from '../pagingEngine';

describe('pagingEngine - Actividades y Talleres Sesión N° 06', () => {
  it('Actividad 1: proceso de 18 KB en páginas de 4 KB', () => {
    const p = PAGING_MEMORY_PRESETS.act1;
    const res = simulatePagingMemory({
      totalRamKB: p.totalRamKB,
      pageSizeKB: p.pageSizeKB,
      allocMode: p.allocMode,
      scatterSeed: p.scatterSeed,
      processes: p.processes,
    });

    const proc = res.processes[0];
    expect(proc.pagesNeeded).toBe(5);
    expect(proc.lastPageUsedBytes).toBe(2048); // 2 KB = 2048 bytes
    expect(proc.internalFragBytes).toBe(2048); // 2 KB = 2048 bytes
    expect(res.usedFrames).toBe(5);
    expect(res.feKB).toBe(0);
    expect(res.fePct).toBe(0);
  });

  it('Actividad 2: proceso de 10 KB en páginas de 1 KB', () => {
    const p = PAGING_MEMORY_PRESETS.act2;
    const res = simulatePagingMemory({
      totalRamKB: p.totalRamKB,
      pageSizeKB: p.pageSizeKB,
      allocMode: p.allocMode,
      scatterSeed: p.scatterSeed,
      processes: p.processes,
    });

    const proc = res.processes[0];
    expect(proc.pagesNeeded).toBe(10);
    expect(proc.logicalRangeEnd).toBe(10 * 1024 - 1); // 0 .. 10239
    expect(proc.internalFragBytes).toBe(0);
    expect(res.fiKB).toBe(0);
  });

  it('Actividad 3: múltiples procesos (7K, 10K, 17K, 25K) en páginas de 4 KB', () => {
    const p = PAGING_MEMORY_PRESETS.act3;
    const res = simulatePagingMemory({
      totalRamKB: p.totalRamKB,
      pageSizeKB: p.pageSizeKB,
      allocMode: p.allocMode,
      scatterSeed: p.scatterSeed,
      processes: p.processes,
    });

    expect(res.processes.map((x) => x.pagesNeeded)).toEqual([2, 3, 5, 7]);
    expect(res.processes.map((x) => x.assignedKB)).toEqual([8, 12, 20, 28]);
    expect(res.processes.map((x) => x.internalFragKB)).toEqual([1, 2, 3, 3]);
    expect(res.fiKB).toBe(9);
    expect(res.fiBytes).toBe(9 * 1024);
    expect(res.occKB).toBe(59);
    expect(res.freeKB).toBe(12);
    expect(res.occKB + res.fiKB + res.freeKB).toBe(80);
  });

  it('Actividad p.11 y Actividad 4: marcos, bits de dirección y traducción MMU', () => {
    const act0 = PAGING_MMU_PRESETS.act0;
    const res0 = simulateMmuTrace({
      totalFrames: act0.totalFrames,
      pageSizeBytes: act0.pageSizeBytes,
      pageTable: act0.pageTable,
      addresses: [3 * 1024 + 200],
      tlbSize: act0.tlbSize,
      tlbPolicy: act0.tlbPolicy,
      demandMode: act0.demandMode,
    });
    expect(res0.steps[0].page).toBe(3);
    expect(res0.steps[0].offset).toBe(200);
    expect(res0.steps[0].physicalAddress).toBe(6 * 1024 + 200); // 6344

    const act4Mem = PAGING_MEMORY_PRESETS.act4;
    const mem4 = simulatePagingMemory({
      totalRamKB: act4Mem.totalRamKB,
      pageSizeKB: act4Mem.pageSizeKB,
      allocMode: act4Mem.allocMode,
      scatterSeed: act4Mem.scatterSeed,
      processes: act4Mem.processes,
    });
    expect(mem4.totalFrames).toBe(16);
    expect(mem4.processes[0].offsetBits).toBe(11);
    expect(mem4.processes[0].pageBits).toBe(3);
    expect(mem4.processes[0].logicalAddrBits).toBe(14);

    const act4 = PAGING_MMU_PRESETS.act4;
    const trace4 = simulateMmuTrace({
      totalFrames: act4.totalFrames,
      pageSizeBytes: act4.pageSizeBytes,
      pageTable: act4.pageTable,
      addresses: act4.addresses,
      tlbSize: act4.tlbSize,
      tlbPolicy: act4.tlbPolicy,
      demandMode: act4.demandMode,
    });

    expect(trace4.steps.map((s) => s.physicalAddress)).toEqual([
      20980, // 500 -> p0(10)*2048 + 500
      6596,  // 2500 -> p1(3)*2048 + 452
      24980, // 4500 -> p2(12)*2048 + 404
      11596, // 7500 -> p3(5)*2048 + 1356
      2308,  // 10500 -> p5(1)*2048 + 260
      null,  // 13000 -> out_of_range
    ]);
    expect(trace4.steps[5].status).toBe('out_of_range');
    expect(trace4.outOfRangeCount).toBe(1);
  });

  it('Taller 2: Tabla fija (2 traducciones y 2 fallos) y Demanda activa con TLB LRU', () => {
    const t2 = PAGING_MMU_PRESETS.taller2;
    const fixedRes = simulateMmuTrace({
      totalFrames: t2.totalFrames,
      pageSizeBytes: t2.pageSizeBytes,
      pageTable: t2.pageTable,
      addresses: t2.addresses,
      tlbSize: t2.tlbSize,
      tlbPolicy: t2.tlbPolicy,
      demandMode: 'fixed_table',
    });

    // 1000->p0(3)*2048+1000=7144; 3500->p1(4)*2048+1452=9644; 8000->p3(V=0); 19500->p9(V=0)
    expect(fixedRes.steps[0].physicalAddress).toBe(7144);
    expect(fixedRes.steps[1].physicalAddress).toBe(9644);
    expect(fixedRes.steps[2].status).toBe('page_fault');
    expect(fixedRes.steps[3].status).toBe('page_fault');
    expect(fixedRes.pageFaults).toBe(2);

    // Con demanda activa, debe cargar P3 y P9 en marcos libres y traducir + activar V=1
    const demandRes = simulateMmuTrace({
      totalFrames: t2.totalFrames,
      pageSizeBytes: t2.pageSizeBytes,
      pageTable: t2.pageTable,
      addresses: [...t2.addresses, 8000], // repetir 8000 debe dar TLB Hit
      tlbSize: t2.tlbSize,
      tlbPolicy: 'LRU',
      demandMode: 'active_demand',
    });
    expect(demandRes.steps[2].status).toBe('ok');
    expect(demandRes.steps[2].resolvedByDemand).toBe(true);
    expect(demandRes.finalTable[3].valid).toBe(1);
    expect(demandRes.finalTable[9].valid).toBe(1);
    expect(demandRes.steps[4].tlbHit).toBe(true);
  });

  it('Taller 3 (1 nivel) y Taller 4 (2 niveles): cálculo EAT y despejes inversos', () => {
    const t3 = calculateEat(PAGING_EAT_PRESETS.taller3);
    // 1 nivel: t_hit=90, t_miss=170 -> para <100 ns requiere h > (170-100)/80 = 87.5%
    expect(t3.active.hitTimeNs).toBe(90);
    expect(t3.active.missTimeNs).toBe(170);
    expect(t3.active.minHitRatePct).toBeCloseTo(87.5, 4);
    // con h=90%: EAT_RAM = 0.9*90 + 0.1*170 = 98 ns
    expect(t3.active.eatRamNs).toBeCloseTo(98, 4);
    // para EAT < 200 ns con disco=10ms: p_max = (200-98)/(10_000_000-98) ≈ 1.02001e-5
    expect(t3.active.maxFaultRate).toBeCloseTo(102 / 9_999_902, 10);

    const t4 = calculateEat(PAGING_EAT_PRESETS.taller4);
    // 2 niveles: t_hit=90, t_miss=250 -> h=95%: EAT_RAM = 0.95*90 + 0.05*250 = 98 ns
    expect(t4.active.hitTimeNs).toBe(90);
    expect(t4.active.missTimeNs).toBe(250);
    expect(t4.active.eatRamNs).toBeCloseTo(98, 4);
    // p = 1e-6, disco=20ms: EAT ≈ (1-1e-6)*98 + 1e-6*20_000_000 = 117.999902 ns
    expect(t4.active.eatTotalNs).toBeCloseTo(117.999902, 4);
    // para EAT < 100 ns: p_max = 2 / (20_000_000 - 98) ≈ 1e-7
    expect(t4.active.maxFaultRate).toBeCloseTo(2 / 19_999_902, 11);
  });
});
