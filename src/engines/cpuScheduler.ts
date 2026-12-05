import type {
  CpuAlgo,
  CpuProcessInput,
  CpuProcessResult,
  CpuSegment,
  CpuSimResult,
  CpuTick,
  PrioDirection,
  SimEvent,
} from '../types/simulation';

interface WorkingProcess extends CpuProcessInput {
  colorIdx: number;
  rem: number;
  start: number | null;
  end: number | null;
}

export function simulateCpu(
  list: CpuProcessInput[],
  algo: CpuAlgo,
  quantum = 2,
  prioDir: PrioDirection = 'low'
): CpuSimResult {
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

  const cmpPrio = (a: WorkingProcess, b: WorkingProcess) =>
    prioDir === 'low' ? a.priority - b.priority : b.priority - a.priority;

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
          text: `Llegó ${p.id} (ráfaga ${p.burst} u.t., prioridad ${p.priority}).`,
        });
      });

    const ready = procs.filter((p) => p.arrival <= t && p.rem > 0);

    if (algo === 'RR') {
      if (cur && cur.rem > 0 && slice >= quantum) {
        events.push({
          kind: 'swap',
          text: `${cur.id} agotó quantum (${quantum} u.t.) y regresa a cola de listos.`,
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
    } else if (algo === 'FCFS') {
      if (!cur && ready.length) {
        cur = [...ready].sort((a, b) => a.arrival - b.arrival || a.colorIdx - b.colorIdx)[0];
      }
    } else if (algo === 'SJF') {
      if (!cur && ready.length) {
        cur = [...ready].sort((a, b) => a.burst - b.burst || a.arrival - b.arrival)[0];
      }
    } else if (algo === 'SRTF') {
      cur = ready.length
        ? [...ready].sort((a, b) => a.rem - b.rem || a.arrival - b.arrival)[0]
        : null;
    } else if (algo === 'PRIO_NP') {
      if (!cur && ready.length) {
        cur = [...ready].sort((a, b) => cmpPrio(a, b) || a.arrival - b.arrival)[0];
      }
    } else if (algo === 'PRIO_P') {
      cur = ready.length
        ? [...ready].sort((a, b) => cmpPrio(a, b) || a.arrival - b.arrival)[0]
        : null;
    } else if (algo === 'HRRN') {
      if (!cur && ready.length) {
        const ratio = (p: WorkingProcess) => (t - p.arrival + p.burst) / p.burst;
        cur = [...ready].sort((a, b) => ratio(b) - ratio(a) || a.arrival - b.arrival)[0];
      }
    }

    if (cur) {
      if (prevId && prevId !== cur.id && algo !== 'RR') {
        events.push({
          kind: 'swap',
          text: `Apropiación: ${cur.id} desplaza a ${prevId} en CPU.`,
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
          : ready.filter((p) => p.id !== cur!.id).map((p) => p.id);

      const runningId = cur.id;
      const runningColor = cur.colorIdx;
      cur.rem -= 1;
      slice += 1;

      if (cur.rem === 0) {
        cur.end = t + 1;
        done += 1;
        events.push({
          kind: 'finish',
          text: `${cur.id} completó su ráfaga al final del tick t=${t + 1}.`,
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

  return {
    ticks,
    segments,
    results,
    totalTime,
    switches,
    avgTR: n ? results.reduce((s, p) => s + p.tr, 0) / n : 0,
    avgTE: n ? results.reduce((s, p) => s + p.te, 0) / n : 0,
    avgResp: n ? results.reduce((s, p) => s + p.resp, 0) / n : 0,
    cpuUtil: totalTime ? (busyTime / totalTime) * 100 : 0,
  };
}
