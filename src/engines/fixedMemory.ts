import type {
  FixedConfig,
  FixedFitAlgo,
  FixedJobResult,
  FixedPartitionSchedule,
  FixedSimResult,
  FixedSnapshot,
  FixedTransition,
  MemSchedPolicy,
  MemoryJobInput,
  SimEvent,
} from '../types/simulation';

interface InternalPartition extends FixedPartitionSchedule {
  active: { job: FixedJobResult; slice: number } | null;
  queue: FixedJobResult[];
}

function pickPartition(
  parts: InternalPartition[],
  size: number,
  fit: FixedFitAlgo,
  onlyFree: boolean
): number {
  const candidates = parts
    .map((p, idx) => ({ p, idx }))
    .filter(({ p }) => p.size >= size && (!onlyFree || !p.active));

  if (!candidates.length) return -1;
  if (fit === 'first') return candidates[0].idx;
  if (fit === 'best') {
    candidates.sort((a, b) => a.p.size - b.p.size || a.idx - b.idx);
    return candidates[0].idx;
  }
  candidates.sort((a, b) => b.p.size - a.p.size || a.idx - b.idx);
  return candidates[0].idx;
}

function sortQueue(q: FixedJobResult[], sched: MemSchedPolicy): void {
  if (sched === 'SJF') {
    q.sort((a, b) => a.durDeci - b.durDeci || a.arrDeci - b.arrDeci || a.ord - b.ord);
  } else if (sched === 'SRTF') {
    q.sort((a, b) => a.remaining - b.remaining || a.arrDeci - b.arrDeci || a.ord - b.ord);
  } else if (sched === 'FCFS') {
    q.sort((a, b) => a.arrDeci - b.arrDeci || a.ord - b.ord);
  }
}

export function simulateFixedMemory(
  config: FixedConfig & { jobsInput: MemoryJobInput[] }
): FixedSimResult {
  const { osSize, partSizes, jobsInput, queueMode, fitAlgo, schedPolicy, quantumDeci } = config;

  let base = osSize;
  const parts: InternalPartition[] = partSizes.map((sz, i) => {
    const obj: InternalPartition = {
      index: i,
      name: `P${i + 1}`,
      size: sz,
      base,
      active: null,
      queue: [],
      schedule: [],
    };
    base += sz;
    return obj;
  });

  const totalMem = Math.max(1, base);
  const maxPart = Math.max(...partSizes, 0);

  const jobs: FixedJobResult[] = jobsInput.map((j, i) => ({
    ...j,
    ord: i,
    colorIdx: i,
    remaining: j.durDeci,
    assignedPart: null,
    firstStartDeci: null,
    endDeci: null,
    rejected: j.size > maxPart,
  }));

  const valid = jobs.filter((j) => !j.rejected);
  const singleQ: FixedJobResult[] = [];
  const arrived = new Set<number>();
  const snapshots: FixedSnapshot[] = [];

  let t = 0;
  while (t <= 450) {
    const events: SimEvent[] = [];

    if (t === 0) {
      jobs
        .filter((j) => j.rejected)
        .forEach((j) => {
          events.push({
            kind: 'block',
            text: `T${j.id} (${j.size}K) rechazado: excede la partición máxima (${maxPart}K).`,
          });
        });
    }

    // 1. Fin de ejecución o desalojo por quantum en Round Robin
    parts.forEach((p) => {
      if (!p.active) return;
      const { job, slice } = p.active;
      if (job.remaining <= 0) {
        job.endDeci = t;
        p.active = null;
        events.push({
          kind: 'finish',
          text: `T${job.id} (${job.size}K) finalizó y liberó ${p.name} (${p.size}K).`,
        });
      } else if (schedPolicy === 'RR' && slice >= quantumDeci) {
        const hasWait = queueMode === 'per_partition' ? p.queue.length > 0 : singleQ.length > 0;
        if (hasWait) {
          p.active = null;
          if (queueMode === 'per_partition') p.queue.push(job);
          else singleQ.push(job);
          events.push({
            kind: 'swap',
            text: `T${job.id} agotó quantum (${(quantumDeci / 10).toFixed(1)}s) y vuelve a la cola.`,
          });
        } else {
          p.active.slice = 0;
        }
      }
    });

    // 2. Llegadas en el instante t
    valid
      .filter((j) => j.arrDeci <= t && !arrived.has(j.id))
      .sort((a, b) => a.arrDeci - b.arrDeci || a.ord - b.ord)
      .forEach((j) => {
        arrived.add(j.id);
        events.push({
          kind: 'arrive',
          text: `Llegó T${j.id} (${j.size}K, estancia ${(j.durDeci / 10).toFixed(1)}s).`,
        });
        if (queueMode === 'per_partition') {
          const idx = pickPartition(parts, j.size, fitAlgo, false);
          if (idx !== -1) {
            j.assignedPart = idx;
            parts[idx].queue.push(j);
          }
        } else {
          singleQ.push(j);
        }
      });

    // 3. Despacho de procesos hacia particiones libres
    if (queueMode === 'per_partition') {
      parts.forEach((p) => {
        if (!p.active && p.queue.length) {
          sortQueue(p.queue, schedPolicy);
          const job = p.queue.shift()!;
          if (job.firstStartDeci === null) job.firstStartDeci = t;
          const fi = p.size - job.size;
          p.active = { job, slice: 0 };
          p.schedule.push({
            jobId: job.id,
            size: job.size,
            startDeci: t,
            endDeci: t,
            colorIdx: job.colorIdx,
            fi,
          });
          events.push({
            kind: 'alloc',
            text: `T${job.id} (${job.size}K) → ${p.name} (${p.size}K) · FI: ${fi}K.`,
          });
        }
      });
    } else {
      sortQueue(singleQ, schedPolicy);
      let moved = true;
      while (moved) {
        moved = false;
        for (let i = 0; i < singleQ.length; i++) {
          const job = singleQ[i];
          const idx = pickPartition(parts, job.size, fitAlgo, true);
          if (idx !== -1) {
            singleQ.splice(i, 1);
            job.assignedPart = idx;
            if (job.firstStartDeci === null) job.firstStartDeci = t;
            const part = parts[idx];
            const fi = part.size - job.size;
            part.active = { job, slice: 0 };
            part.schedule.push({
              jobId: job.id,
              size: job.size,
              startDeci: t,
              endDeci: t,
              colorIdx: job.colorIdx,
              fi,
            });
            events.push({
              kind: 'alloc',
              text: `T${job.id} (${job.size}K) → ${part.name} (${part.size}K) · FI: ${fi}K.`,
            });
            moved = true;
            break;
          }
        }
      }
    }

    // 3b. Expulsión SRTF si un trabajo listo tiene menor tiempo restante que uno en ejecución
    if (schedPolicy === 'SRTF') {
      if (queueMode === 'per_partition') {
        parts.forEach((p) => {
          if (!p.active || !p.queue.length) return;
          sortQueue(p.queue, 'SRTF');
          if (p.queue[0].remaining < p.active.job.remaining) {
            const best = p.queue.shift()!;
            const victim = p.active.job;
            p.queue.push(victim);
            if (best.firstStartDeci === null) best.firstStartDeci = t;
            const fi = p.size - best.size;
            p.active = { job: best, slice: 0 };
            p.schedule.push({
              jobId: best.id,
              size: best.size,
              startDeci: t,
              endDeci: t,
              colorIdx: best.colorIdx,
              fi,
            });
            events.push({
              kind: 'swap',
              text: `SRTF: T${best.id} (${(best.remaining / 10).toFixed(1)}s rest.) expulsa a T${victim.id} (${(victim.remaining / 10).toFixed(1)}s rest.) en ${p.name}.`,
            });
          }
        });
      } else {
        let swapped = true;
        while (swapped && singleQ.length > 0) {
          swapped = false;
          sortQueue(singleQ, 'SRTF');
          for (let i = 0; i < singleQ.length; i++) {
            const cand = singleQ[i];
            const victims = parts
              .filter((p) => p.active && p.size >= cand.size && p.active.job.remaining > cand.remaining)
              .sort((a, b) => {
                const remDiff = b.active!.job.remaining - a.active!.job.remaining;
                if (remDiff !== 0) return remDiff;
                if (fitAlgo === 'best') return a.size - b.size || a.index - b.index;
                if (fitAlgo === 'worst') return b.size - a.size || a.index - b.index;
                return a.index - b.index;
              });

            if (victims.length) {
              const part = victims[0];
              const victim = part.active!.job;
              singleQ.splice(i, 1);
              victim.assignedPart = null;
              singleQ.push(victim);
              cand.assignedPart = part.index;
              if (cand.firstStartDeci === null) cand.firstStartDeci = t;
              const fi = part.size - cand.size;
              part.active = { job: cand, slice: 0 };
              part.schedule.push({
                jobId: cand.id,
                size: cand.size,
                startDeci: t,
                endDeci: t,
                colorIdx: cand.colorIdx,
                fi,
              });
              events.push({
                kind: 'swap',
                text: `SRTF: T${cand.id} (${(cand.remaining / 10).toFixed(1)}s rest.) expulsa a T${victim.id} (${(victim.remaining / 10).toFixed(1)}s rest.) en ${part.name}.`,
              });
              swapped = true;
              break;
            }
          }
        }
      }
    }

    // 4. Snapshot exacto (K y %)
    let fi = 0;
    let freeMem = 0;
    let jobsMem = 0;

    const partStates = parts.map((p) => {
      if (p.active) {
        const j = p.active.job;
        const f = p.size - j.size;
        fi += f;
        jobsMem += j.size;
        return {
          name: p.name,
          size: p.size,
          base: p.base,
          jobId: j.id,
          jobSize: j.size,
          colorIdx: j.colorIdx,
          fi: f,
          q: p.queue.map((x) => x.id),
        };
      }
      freeMem += p.size;
      return {
        name: p.name,
        size: p.size,
        base: p.base,
        jobId: null,
        jobSize: 0,
        colorIdx: -1,
        fi: 0,
        q: p.queue.map((x) => x.id),
      };
    });

    const waitCnt =
      queueMode === 'per_partition'
        ? parts.reduce((s, p) => s + p.queue.length, 0)
        : singleQ.length;
    const fe = waitCnt > 0 ? freeMem : 0;
    const occ = osSize + jobsMem;

    if (fe > 0) {
      events.push({
        kind: 'block',
        text: `Fragmentación externa: ${fe}K libres sin poder alojar ${waitCnt} trabajo(s) en cola.`,
      });
    }

    if (events.length === 0) {
      events.push({
        kind: 'idle',
        text: 'Ejecución en curso sin cambios de asignación en este instante.',
      });
    }

    snapshots.push({
      tDeci: t,
      partStates,
      singleQ: singleQ.map((x) => x.id),
      waitCnt,
      occ,
      occPct: (occ / totalMem) * 100,
      freeMem,
      freePct: (freeMem / totalMem) * 100,
      fi,
      fiPct: (fi / totalMem) * 100,
      fe,
      fePct: (fe / totalMem) * 100,
      events,
    });

    if (valid.every((j) => j.endDeci !== null && j.endDeci <= t)) break;

    parts.forEach((p) => {
      if (p.active) {
        p.active.job.remaining -= 1;
        p.active.slice += 1;
        const seg = p.schedule[p.schedule.length - 1];
        if (seg) seg.endDeci = t + 1;
      }
    });
    t += 1;
  }

  const transitions: FixedTransition[] = [];
  for (const s of snapshots) {
    const sig =
      s.partStates.map((p) => p.jobId ?? '-').join('|') + '#' + (s.waitCnt > 0 ? 1 : 0);
    const prev = transitions[transitions.length - 1];
    if (!prev || prev.sig !== sig) {
      if (prev) prev.endDeci = s.tDeci;
      transitions.push({ startDeci: s.tDeci, endDeci: s.tDeci, snap: s, sig });
    }
  }
  if (transitions.length) {
    transitions[transitions.length - 1].endDeci = snapshots[snapshots.length - 1].tDeci;
  }

  const done = valid.filter((j) => j.endDeci !== null);
  const avgReturn =
    done.length ? done.reduce((s, j) => s + (j.endDeci! - j.arrDeci), 0) / done.length / 10 : 0;
  const avgWait =
    done.length
      ? done.reduce((s, j) => s + (j.endDeci! - j.arrDeci - j.durDeci), 0) / done.length / 10
      : 0;
  const act = snapshots.length > 1 ? snapshots.slice(0, -1) : snapshots;
  const avg = (fn: (x: FixedSnapshot) => number) =>
    act.reduce((s, x) => s + fn(x), 0) / act.length;

  return {
    osSize,
    totalMem,
    parts: parts.map(({ index, name, size, base: pBase, schedule }) => ({
      index,
      name,
      size,
      base: pBase,
      schedule,
    })),
    jobs,
    snapshots,
    transitions,
    maxDeci: snapshots[snapshots.length - 1].tDeci,
    avgReturn,
    avgWait,
    avgOcc: avg((x) => x.occ),
    avgOccPct: avg((x) => x.occPct),
    avgFI: avg((x) => x.fi),
    avgFIPct: avg((x) => x.fiPct),
    avgFE: avg((x) => x.fe),
    avgFEPct: avg((x) => x.fePct),
    queueMode,
  };
}
