import type {
  CpuAlgo,
  CpuProcessInput,
  CpuProcessResult,
  CpuSegment,
  CpuSimResult,
  CpuTick,
  SimEvent,
} from '../types/simulation';

export interface CpuPolicyMeta {
  key: CpuAlgo;
  label: string;
  shortLabel: string;
  preemptive: boolean;
}

export const CPU_POLICIES: readonly CpuPolicyMeta[] = [
  { key: 'FCFS', label: 'FCFS (No Expulsivo)', shortLabel: 'FCFS', preemptive: false },
  { key: 'SJF', label: 'SJF (No Expulsivo)', shortLabel: 'SJF', preemptive: false },
  { key: 'SRTF', label: 'SRTF (Expulsivo)', shortLabel: 'SRTF', preemptive: true },
  { key: 'RR', label: 'Round Robin (Expulsivo)', shortLabel: 'Round Robin', preemptive: true },
] as const;

interface WorkingProcess extends CpuProcessInput {
  colorIdx: number;
  rem: number;
  start: number | null;
  end: number | null;
}

function sortReady(list: WorkingProcess[], algo: CpuAlgo): WorkingProcess[] {
  const copy = [...list];
  if (algo === 'SJF') {
    return copy.sort((a, b) => a.burst - b.burst || a.arrival - b.arrival || a.colorIdx - b.colorIdx);
  }
  if (algo === 'SRTF') {
    return copy.sort((a, b) => a.rem - b.rem || a.arrival - b.arrival || a.colorIdx - b.colorIdx);
  }
  return copy.sort((a, b) => a.arrival - b.arrival || a.colorIdx - b.colorIdx);
}

export function simulateCpu(
  list: CpuProcessInput[],
  algo: CpuAlgo,
  quantum = 2
): CpuSimResult {
  const safeQuantum = Math.max(1, Math.floor(quantum) || 2);
  const procs: WorkingProcess[] = list.map((p, idx) => ({
    ...p,
    colorIdx: idx,
    rem: p.burst,
    start: null,
    end: null,
  }));

  const n = procs.length;
  const ticks: CpuTick[] = [];
  let done = 0;
  let t = 0;
  let cur: WorkingProcess | null = null;
  const rrQ: WorkingProcess[] = [];
  let slice = 0;
  const arrived = new Set<string>();

  while (done < n && t < 2000) {
    const events: SimEvent[] = [];
    const prevId: string | null = cur ? cur.id : null;

    procs
      .filter((p) => p.arrival <= t && !arrived.has(p.id))
      .sort((a, b) => a.arrival - b.arrival || a.colorIdx - b.colorIdx)
      .forEach((p) => {
        arrived.add(p.id);
        rrQ.push(p);
        events.push({
          kind: 'arrive',
          text: `Llegó ${p.id} (T.LL=${p.arrival}, T.S.=${p.burst} u.t.).`,
        });
      });

    const ready = procs.filter((p) => p.arrival <= t && p.rem > 0);

    if (algo === 'RR') {
      if (cur && cur.rem > 0 && slice >= safeQuantum) {
        events.push({
          kind: 'swap',
          text: `${cur.id} agotó quantum (q=${safeQuantum} u.t.) y regresa a cola de listos.`,
        });
        rrQ.push(cur);
        cur = null;
        slice = 0;
      }
      if (!cur) {
        while (rrQ.length && rrQ[0].rem <= 0) rrQ.shift();
        if (rrQ.length) {
          cur = rrQ.shift()!;
          slice = 0;
        }
      }
    } else if (algo === 'FCFS' || algo === 'SJF') {
      if (!cur && ready.length) {
        cur = sortReady(ready, algo)[0];
      }
    } else if (algo === 'SRTF') {
      cur = ready.length ? sortReady(ready, 'SRTF')[0] : null;
    }

    if (cur) {
      if (prevId && prevId !== cur.id && algo !== 'RR') {
        events.push({
          kind: 'swap',
          text: `Expulsión: ${cur.id} desplaza a ${prevId} en CPU.`,
        });
      }
      if (cur.start === null) {
        cur.start = t;
        events.push({
          kind: 'alloc',
          text: `${cur.id} entra a CPU por primera vez (restan ${cur.rem} u.t.).`,
        });
      } else if (prevId !== cur.id) {
        events.push({
          kind: 'alloc',
          text: `${cur.id} retoma ejecución en CPU (restan ${cur.rem} u.t.).`,
        });
      }

      const waiting =
        algo === 'RR'
          ? rrQ.filter((p) => p.rem > 0 && p.id !== cur!.id).map((p) => p.id)
          : sortReady(
              ready.filter((p) => p.id !== cur!.id),
              algo
            ).map((p) => p.id);

      const runningId = cur.id;
      const runningColor = cur.colorIdx;
      cur.rem -= 1;
      slice += 1;

      if (cur.rem === 0) {
        cur.end = t + 1;
        done += 1;
        events.push({
          kind: 'finish',
          text: `${cur.id} finalizó en T.F.=${t + 1}.`,
        });
        cur = null;
        slice = 0;
      }

      if (events.length === 0) {
        events.push({
          kind: 'idle',
          text: `${runningId} continúa ejecutándose en CPU.`,
        });
      }

      ticks.push({ t, id: runningId, colorIdx: runningColor, ready: waiting, events });
    } else {
      events.push({ kind: 'idle', text: 'CPU inactiva (IDLE): sin procesos listos.' });
      ticks.push({ t, id: null, colorIdx: -1, ready: [], events });
    }

    t += 1;
  }

  const segments: CpuSegment[] = [];
  let switches = 0;
  let lastProc: string | null = null;
  for (const tk of ticks) {
    if (tk.id && lastProc && tk.id !== lastProc) switches += 1;
    if (tk.id) lastProc = tk.id;
    const prev = segments[segments.length - 1];
    if (prev && prev.id === tk.id) prev.end = tk.t + 1;
    else segments.push({ id: tk.id, colorIdx: tk.colorIdx, start: tk.t, end: tk.t + 1 });
  }

  const totalTime = ticks.length;
  const busyTime = ticks.filter((x) => x.id !== null).length;
  const results: CpuProcessResult[] = procs.map((p) => {
    const tr = (p.end ?? totalTime) - p.arrival;
    const te = tr - p.burst;
    const resp = (p.start ?? p.arrival) - p.arrival;
    return { ...p, tr, te, resp };
  });

  const sumBurst = results.reduce((s, p) => s + p.burst, 0);
  const sumTR = results.reduce((s, p) => s + p.tr, 0);
  const sumTE = results.reduce((s, p) => s + p.te, 0);

  return {
    ticks,
    segments,
    results,
    totalTime,
    switches,
    sumBurst,
    sumTR,
    sumTE,
    avgTR: n ? sumTR / n : 0,
    avgTE: n ? sumTE / n : 0,
    avgResp: n ? results.reduce((s, p) => s + p.resp, 0) / n : 0,
    cpuUtil: totalTime ? (busyTime / totalTime) * 100 : 0,
  };
}
