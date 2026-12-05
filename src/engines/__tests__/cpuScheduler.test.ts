import { describe, expect, it } from 'vitest';
import { CPU_PRESETS } from '../../data/presets';
import type { CpuAlgo } from '../../types/simulation';
import { simulateCpu } from '../cpuScheduler';

describe('simulateCpu', () => {
  it('computes exact FCFS metrics for classic 5-process workload', () => {
    const procs = CPU_PRESETS.classic();
    const res = simulateCpu(procs, 'FCFS');

    expect(res.totalTime).toBe(23);
    expect(res.switches).toBe(4);
    expect(res.cpuUtil).toBeCloseTo(100, 1);
    expect(res.avgTR).toBeCloseTo(13.4, 2);
    expect(res.avgTE).toBeCloseTo(8.8, 2);
  });

  it('completes all processes cleanly across all 7 scheduling algorithms', () => {
    const procs = CPU_PRESETS.classic();
    const algos: CpuAlgo[] = ['FCFS', 'SJF', 'SRTF', 'RR', 'PRIO_NP', 'PRIO_P', 'HRRN'];

    algos.forEach((algo) => {
      const res = simulateCpu(procs, algo, 2, 'low');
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
