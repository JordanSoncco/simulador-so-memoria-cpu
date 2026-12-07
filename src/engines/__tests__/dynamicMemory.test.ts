import { describe, expect, it } from 'vitest';
import { DYNAMIC_PRESETS, TALLER2_INITIAL_ALLOCATED } from '../../data/presets';
import {
  allocate,
  coalesce,
  compact,
  fromAllocated,
  simulateDynamicTemporal,
} from '../dynamicMemory';

describe('dynamicMemory primitives & Taller 2 (170K)', () => {
  it('places P1 (13K) and P2 (5K) accurately for all 4 algorithms', () => {
    const base = fromAllocated(170, TALLER2_INITIAL_ALLOCATED);

    // First Fit: holes are 40K(16K), 86K(14K), 112K(5K), 147K(23K)
    const f1 = allocate(base, 170, 0, 'first', 'P1', 13, 2);
    const f2 = allocate(f1.blocks, 170, f1.ptr, 'first', 'P2', 5, 5);
    expect(f1.placedBase).toBe(40);
    expect(f1.rem).toBe(3);
    expect(f2.placedBase).toBe(86);

    // Best Fit: P1 -> 86K(14K, rem 1K), P2 -> 112K(5K, rem 0K)
    const b1 = allocate(base, 170, 0, 'best', 'P1', 13, 2);
    const b2 = allocate(b1.blocks, 170, b1.ptr, 'best', 'P2', 5, 5);
    expect(b1.placedBase).toBe(86);
    expect(b1.rem).toBe(1);
    expect(b2.placedBase).toBe(112);
    expect(b2.rem).toBe(0);

    // Worst Fit: P1 -> 147K(23K, rem 10K), P2 -> 40K(16K, rem 11K)
    const w1 = allocate(base, 170, 0, 'worst', 'P1', 13, 2);
    const w2 = allocate(w1.blocks, 170, w1.ptr, 'worst', 'P2', 5, 5);
    expect(w1.placedBase).toBe(147);
    expect(w2.placedBase).toBe(40);

    // Next Fit: P1 -> 40K (ptr moves to 53K), P2 -> 86K (first >= 53K with size >= 5)
    const n1 = allocate(base, 170, 0, 'next', 'P1', 13, 2);
    const n2 = allocate(n1.blocks, 170, n1.ptr, 'next', 'P2', 5, 5);
    expect(n1.placedBase).toBe(40);
    expect(n2.placedBase).toBe(86);
  });

  it('coalesces adjacent free holes and compacts all free space to end', () => {
    const merged = coalesce([
      { name: 'A', base: 0, size: 10, status: 'allocated', colorIdx: 0 },
      { name: 'Libre', base: 10, size: 5, status: 'free', colorIdx: -1 },
      { name: 'Libre', base: 15, size: 12, status: 'free', colorIdx: -1 },
      { name: 'B', base: 27, size: 8, status: 'allocated', colorIdx: 1 },
      { name: 'Libre', base: 35, size: 5, status: 'free', colorIdx: -1 },
    ]);

    expect(merged).toHaveLength(4);
    expect(merged[1].size).toBe(17);

    const compacted = compact(merged, 40);
    expect(compacted.blocks).toHaveLength(3);
    expect(compacted.blocks[1].base).toBe(10);
    expect(compacted.blocks[2]).toMatchObject({ status: 'free', base: 18, size: 22 });
  });

  it('detects external fragmentation blocking and resolves it via auto-compaction', () => {
    const frag = DYNAMIC_PRESETS.frag;
    const withoutCompact = simulateDynamicTemporal({
      ...frag,
      autoCompact: false,
      jobsInput: frag.jobs,
    });
    const withCompact = simulateDynamicTemporal({
      ...frag,
      autoCompact: true,
      jobsInput: frag.jobs,
    });

    expect(withoutCompact.snapshots.some((s) => s.blocked)).toBe(true);
    expect(withCompact.compactions).toBeGreaterThan(0);
    expect(withCompact.avgReturn).toBeLessThanOrEqual(withoutCompact.avgReturn);
  });

  it('preempts slower resident jobs via swap-out under SRTF when space is needed', () => {
    const res = simulateDynamicTemporal({
      totalMem: 40,
      osSize: 0,
      fitAlgo: 'first',
      schedPolicy: 'SRTF',
      autoCompact: false,
      quantumDeci: 4,
      jobsInput: [
        { id: 1, size: 30, durDeci: 8, arrDeci: 0 },
        { id: 2, size: 20, durDeci: 2, arrDeci: 2 },
      ],
    });

    expect(
      res.snapshots.some((s) =>
        s.events.some((e) => e.kind === 'swap' && e.text.includes('SRTF:'))
      )
    ).toBe(true);
    expect(res.jobs.find((j) => j.id === 2)?.endDeci).toBe(4);
    expect(res.jobs.find((j) => j.id === 1)?.endDeci).toBe(10);
  });
});
