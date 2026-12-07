import { describe, expect, it } from 'vitest';
import { CPU_PRESETS } from '../../data/presets';
import type { CpuAlgo, CpuProcessInput } from '../../types/simulation';
import { CPU_POLICIES, simulateCpu } from '../cpuScheduler';

describe('simulateCpu', () => {
  it('exposes exactly the 4 classic scheduling policies', () => {
    expect(CPU_POLICIES.map((p) => p.key)).toEqual(['FCFS', 'SJF', 'SRTF', 'RR']);
  });

  it('computes exact FCFS metrics and totals for classic 5-process workload', () => {
    const procs = CPU_PRESETS.classic();
    const res = simulateCpu(procs, 'FCFS');

    expect(res.totalTime).toBe(23);
    expect(res.switches).toBe(4);
    expect(res.cpuUtil).toBeCloseTo(100, 1);
    expect(res.sumBurst).toBe(23);
    expect(res.sumTR).toBe(67);
    expect(res.sumTE).toBe(44);
    expect(res.avgTR).toBeCloseTo(13.4, 2);
    expect(res.avgTE).toBeCloseTo(8.8, 2);
    expect(res.results.map((r) => r.end)).toEqual([6, 10, 18, 21, 23]);
  });

  it('computes exact SJF, SRTF and Round Robin metrics on classic workload', () => {
    const procs = CPU_PRESETS.classic();

    const sjf = simulateCpu(procs, 'SJF');
    // P1[0..6], luego disponibles en t=6: P2(4), P3(8), P4(3), P5(2) -> P5[6..8], P4[8..11], P2[11..15], P3[15..23]
    expect(sjf.results.map((r) => r.end)).toEqual([6, 15, 23, 11, 8]);
    expect(sjf.sumTR).toBe(52);
    expect(sjf.sumTE).toBe(29);
    expect(sjf.avgTR).toBeCloseTo(10.4, 2);
    expect(sjf.avgTE).toBeCloseTo(5.8, 2);

    const srtf = simulateCpu(procs, 'SRTF');
    // P1[0..1], P2[1..5], P5[5..7], P4[7..10], P1[10..15], P3[15..23]
    expect(srtf.results.map((r) => r.end)).toEqual([15, 5, 23, 10, 7]);
    expect(srtf.sumTR).toBe(49);
    expect(srtf.sumTE).toBe(26);
    expect(srtf.avgTR).toBeCloseTo(9.8, 2);
    expect(srtf.avgTE).toBeCloseTo(5.2, 2);

    const rr = simulateCpu(procs, 'RR', 2);
    expect(rr.totalTime).toBe(23);
    expect(rr.sumBurst).toBe(23);
    expect(rr.sumTR - rr.sumTE).toBe(23);
  });

  it('tracks ready queue per time unit and handles IDLE gaps cleanly', () => {
    const procs: CpuProcessInput[] = [
      { id: 'P1', arrival: 2, burst: 2 },
      { id: 'P2', arrival: 2, burst: 3 },
      { id: 'P3', arrival: 8, burst: 1 },
    ];
    const res = simulateCpu(procs, 'FCFS');

    expect(res.totalTime).toBe(9);
    expect(res.ticks[0].id).toBeNull();
    expect(res.ticks[1].id).toBeNull();
    expect(res.ticks[2]).toMatchObject({ t: 2, id: 'P1', ready: ['P2'] });
    expect(res.ticks[3]).toMatchObject({ t: 3, id: 'P1', ready: ['P2'] });
    expect(res.ticks[4]).toMatchObject({ t: 4, id: 'P2', ready: [] });
    expect(res.ticks[7]).toMatchObject({ t: 7, id: null, ready: [] });
    expect(res.ticks[8]).toMatchObject({ t: 8, id: 'P3', ready: [] });
  });

  it('enqueues new arrivals before re-queueing an expired quantum in Round Robin', () => {
    const procs: CpuProcessInput[] = [
      { id: 'P1', arrival: 0, burst: 4 },
      { id: 'P2', arrival: 2, burst: 2 },
    ];
    const res = simulateCpu(procs, 'RR', 2);

    // t=0..2 ejecuta P1 (slice=2). En t=2 llega P2 antes de reencolar P1 -> ejecuta P2 [2..4]
    expect(res.ticks[2].id).toBe('P2');
    expect(res.ticks[2].ready).toEqual(['P1']);
    expect(res.ticks[4].id).toBe('P1');
    expect(res.results.map((r) => r.end)).toEqual([6, 4]);
  });

  it('completes all processes cleanly across all 4 policies', () => {
    const procs = CPU_PRESETS.classic();
    const algos: CpuAlgo[] = ['FCFS', 'SJF', 'SRTF', 'RR'];

    algos.forEach((algo) => {
      const res = simulateCpu(procs, algo, 2);
      expect(res.results).toHaveLength(5);
      expect(res.totalTime).toBe(23);
      res.results.forEach((r) => {
        expect(r.end).not.toBeNull();
        expect(r.tr).toBeGreaterThanOrEqual(r.burst);
        expect(r.te).toBeGreaterThanOrEqual(0);
        expect(r.resp).toBeGreaterThanOrEqual(0);
      });
    });
  });
});
