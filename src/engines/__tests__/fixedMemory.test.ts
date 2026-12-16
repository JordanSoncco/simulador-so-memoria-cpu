import { describe, expect, it } from 'vitest';
import { FIXED_PRESETS } from '../../data/presets';
import { simulateFixedMemory } from '../fixedMemory';

describe('simulateFixedMemory', () => {
  it('reproduces Taller 1 under single queue cleanly', () => {
    const preset = FIXED_PRESETS.taller1;
    const res = simulateFixedMemory({ ...preset, jobsInput: preset.jobs });

    expect(res.totalMem).toBe(40);
    expect(res.jobs.every((j) => !j.rejected && j.endDeci !== null)).toBe(true);

    // t = 0.0s: P1=T1(4K), P2=T2(2K, FI=8K), P3=T3(7K, FI=9K) => occ=23K (57.5%), FI=17K, FE=0
    const s0 = res.snapshots[0];
    expect(s0.occ).toBe(23);
    expect(s0.occPct).toBeCloseTo(57.5, 1);
    expect(s0.fi).toBe(17);
    expect(s0.freeMem).toBe(0);
    expect(s0.fe).toBe(0);
    expect(s0.events.some((e) => e.kind === 'alloc')).toBe(true);

    // t = maxDeci: all jobs finished, only OS remains
    const sEnd = res.snapshots[res.snapshots.length - 1];
    expect(sEnd.occ).toBe(10);
    expect(sEnd.freeMem).toBe(30);
    expect(sEnd.fi).toBe(0);
  });

  it('marks jobs larger than max partition as rejected', () => {
    const preset = FIXED_PRESETS.taller1;
    const res = simulateFixedMemory({
      ...preset,
      jobsInput: [...preset.jobs, { id: 99, size: 25, durDeci: 2, arrDeci: 0 }],
    });

    const rejected = res.jobs.find((j) => j.id === 99);
    expect(rejected?.rejected).toBe(true);
    expect(res.snapshots[0].events.some((e) => e.kind === 'block' && e.text.includes('T99'))).toBe(
      true
    );
  });

  it('supports single-queue RR, SJF, and SRTF policies cleanly', () => {
    const rr = FIXED_PRESETS.fixedRR;
    const resRR = simulateFixedMemory({ ...rr, jobsInput: rr.jobs });
    expect(resRR.jobs.every((j) => j.endDeci !== null)).toBe(true);
    expect(resRR.snapshots.some((s) => s.events.some((e) => e.kind === 'swap'))).toBe(true);

    const resSJF = simulateFixedMemory({ ...rr, schedPolicy: 'SJF', jobsInput: rr.jobs });
    const resSRTF = simulateFixedMemory({ ...rr, schedPolicy: 'SRTF', jobsInput: rr.jobs });
    expect(resSJF.avgReturn).toBeGreaterThan(0);
    expect(resSRTF.avgReturn).toBeGreaterThan(0);
  });

  it('preempts running partition jobs under SRTF in single queue', () => {
    const resSingle = simulateFixedMemory({
      osSize: 10,
      partSizes: [10, 10],
      fitAlgo: 'first',
      schedPolicy: 'SRTF',
      quantumDeci: 3,
      jobsInput: [
        { id: 1, size: 5, durDeci: 8, arrDeci: 0 },
        { id: 2, size: 5, durDeci: 7, arrDeci: 0 },
        { id: 3, size: 5, durDeci: 2, arrDeci: 1 },
      ],
    });

    expect(
      resSingle.snapshots.some((s) =>
        s.events.some((e) => e.kind === 'swap' && e.text.includes('expulsa a T1'))
      )
    ).toBe(true);
    expect(resSingle.jobs.find((j) => j.id === 3)?.endDeci).toBe(3);
  });
});
