import type {
  AllocResult,
  DynamicFitAlgo,
  DynamicJobResult,
  DynamicSnapshot,
  DynamicTemporalConfig,
  DynamicTemporalResult,
  DynamicTransition,
  MemSchedPolicy,
  MemoryBlock,
  MemoryJobInput,
  SimEvent,
} from '../types/simulation';

export function fromAllocated(
  totalMem: number,
  list: Array<{ name: string; base: number; size: number; colorIdx?: number }>
): MemoryBlock[] {
  const sorted = [...list].sort((a, b) => a.base - b.base);
  const blocks: MemoryBlock[] = [];
  let cur = 0;

  sorted.forEach((p, idx) => {
    if (p.base > cur) {
      blocks.push({
        name: 'Libre',
        base: cur,
        size: p.base - cur,
        status: 'free',
        colorIdx: -1,
      });
    }
    blocks.push({
      ...p,
      status: 'allocated',
      colorIdx: p.colorIdx ?? idx,
    });
    cur = p.base + p.size;
  });

  if (cur < totalMem) {
    blocks.push({
      name: 'Libre',
      base: cur,
      size: totalMem - cur,
      status: 'free',
      colorIdx: -1,
    });
  }

  return blocks;
}

export function coalesce(blocks: MemoryBlock[]): MemoryBlock[] {
  const out: MemoryBlock[] = [];
  for (const b of blocks) {
    const prev = out[out.length - 1];
    if (prev && prev.status === 'free' && b.status === 'free') {
      prev.size += b.size;
    } else {
      out.push({ ...b });
    }
  }
  return out;
}

export function compact(
  blocks: MemoryBlock[],
  totalMem: number
): { blocks: MemoryBlock[]; ptr: number } {
  let cur = 0;
  const out: MemoryBlock[] = blocks
    .filter((b) => b.status === 'allocated')
    .map((b) => {
      const nb: MemoryBlock = { ...b, base: cur, isNew: false };
      cur += b.size;
      return nb;
    });

  if (cur < totalMem) {
    out.push({
      name: 'Libre',
      base: cur,
      size: totalMem - cur,
      status: 'free',
      colorIdx: -1,
    });
  }

  return { blocks: out, ptr: totalMem > 0 ? cur % totalMem : 0 };
}

export function allocate(
  blocks: MemoryBlock[],
  totalMem: number,
  ptr: number,
  algo: DynamicFitAlgo,
  name: string,
  size: number,
  colorIdx: number,
  jobId: number | null = null
): AllocResult {
  const frees: number[] = [];
  blocks.forEach((b, i) => {
    if (b.status === 'free' && b.size >= size) frees.push(i);
  });

  if (!frees.length) return { ok: false, blocks, ptr };

  let chosen = frees[0];
  if (algo === 'best') {
    chosen = frees.reduce((a, b) => (blocks[b].size < blocks[a].size ? b : a), frees[0]);
  } else if (algo === 'worst') {
    chosen = frees.reduce((a, b) => (blocks[b].size > blocks[a].size ? b : a), frees[0]);
  } else if (algo === 'next') {
    chosen = frees.find((i) => blocks[i].base >= ptr) ?? frees[0];
  }

  const hole = blocks[chosen];
  const placedBase = hole.base;
  const rem = hole.size - size;
  const next: MemoryBlock[] = blocks.map((b) => ({ ...b, isNew: false }));

  const inserted: MemoryBlock[] = [
    {
      name,
      base: placedBase,
      size,
      status: 'allocated',
      colorIdx,
      isNew: true,
      jobId,
    },
  ];
  if (rem > 0) {
    inserted.push({
      name: 'Libre',
      base: placedBase + size,
      size: rem,
      status: 'free',
      colorIdx: -1,
    });
  }
  next.splice(chosen, 1, ...inserted);

  return {
    ok: true,
    placedBase,
    rem,
    blocks: coalesce(next),
    ptr: totalMem > 0 ? (placedBase + size) % totalMem : 0,
  };
}

function sortWaitQueue(q: DynamicJobResult[], schedPolicy: MemSchedPolicy): void {
  if (schedPolicy === 'SJF') {
    q.sort((a, b) => a.durDeci - b.durDeci || a.arrDeci - b.arrDeci || a.ord - b.ord);
  } else if (schedPolicy === 'SRTF') {
    q.sort((a, b) => a.remaining - b.remaining || a.arrDeci - b.arrDeci || a.ord - b.ord);
  } else if (schedPolicy === 'FCFS') {
    q.sort((a, b) => a.arrDeci - b.arrDeci || a.ord - b.ord);
  }
}

export function simulateDynamicTemporal(
  config: DynamicTemporalConfig & { jobsInput: MemoryJobInput[] }
): DynamicTemporalResult {
  const { totalMem, osSize, jobsInput, fitAlgo, schedPolicy, autoCompact, quantumDeci } = config;
  const userMem = Math.max(1, totalMem - osSize);

  let blocks: MemoryBlock[] = [];
  if (osSize > 0) {
    blocks.push({
      name: 'S.O.',
      base: 0,
      size: osSize,
      status: 'allocated',
      colorIdx: -1,
      isOS: true,
    });
  }
  blocks.push({
    name: 'Libre',
    base: osSize,
    size: totalMem - osSize,
    status: 'free',
    colorIdx: -1,
  });

  let ptr = totalMem > 0 ? osSize % totalMem : 0;
  let compactions = 0;

  const jobs: DynamicJobResult[] = jobsInput.map((j, i) => ({
    ...j,
    ord: i,
    colorIdx: i,
    remaining: j.durDeci,
    inMem: false,
    slice: 0,
    firstStartDeci: null,
    endDeci: null,
    rejected: j.size > userMem,
  }));

  const valid = jobs.filter((j) => !j.rejected);
  const waitQ: DynamicJobResult[] = [];
  const arrived = new Set<number>();
  const snapshots: DynamicSnapshot[] = [];

  const freeJob = (id: number) => {
    blocks = coalesce(
      blocks.map((b) =>
        b.jobId === id
          ? { name: 'Libre', base: b.base, size: b.size, status: 'free', colorIdx: -1 }
          : b
      )
    );
  };

  let t = 0;
  while (t <= 450) {
    const notes: string[] = [];
    const events: SimEvent[] = [];

    if (t === 0) {
      jobs
        .filter((j) => j.rejected)
        .forEach((j) => {
          events.push({
            kind: 'block',
            text: `T${j.id} (${j.size}K) rechazado: supera memoria de usuario (${userMem}K).`,
          });
        });
    }

    // 1. Finalizaciones o swap RR
    valid.forEach((j) => {
      if (!j.inMem) return;
      if (j.remaining <= 0) {
        j.inMem = false;
        j.endDeci = t;
        freeJob(j.id);
        notes.push(`T${j.id} salió (-${j.size}K)`);
        events.push({
          kind: 'finish',
          text: `T${j.id} finalizó y liberó ${j.size}K (huecos adyacentes fusionados).`,
        });
      } else if (schedPolicy === 'RR' && j.slice >= quantumDeci && waitQ.length) {
        j.inMem = false;
        j.slice = 0;
        freeJob(j.id);
        waitQ.push(j);
        notes.push(`T${j.id} swap RR`);
        events.push({
          kind: 'swap',
          text: `T${j.id} agotó quantum (${(quantumDeci / 10).toFixed(1)}s) y salió a cola de espera.`,
        });
      }
    });

    // 2. Llegadas
    valid
      .filter((j) => j.arrDeci <= t && !arrived.has(j.id))
      .sort((a, b) => a.arrDeci - b.arrDeci || a.ord - b.ord)
      .forEach((j) => {
        arrived.add(j.id);
        waitQ.push(j);
        events.push({
          kind: 'arrive',
          text: `Llegó T${j.id} (${j.size}K, ${(j.durDeci / 10).toFixed(1)}s).`,
        });
      });

    // 3. Asignación con algoritmo elegido y auto-compactación opcional
    const allocatedThisTick = new Set<number>();
    sortWaitQueue(waitQ, schedPolicy);
    let moved = true;
    while (moved && waitQ.length) {
      moved = false;
      for (let i = 0; i < waitQ.length; i++) {
        const job = waitQ[i];
        let res = allocate(blocks, totalMem, ptr, fitAlgo, `T${job.id}`, job.size, job.colorIdx, job.id);
        const totalFree = blocks
          .filter((b) => b.status === 'free')
          .reduce((s, b) => s + b.size, 0);

        if (!res.ok && autoCompact && totalFree >= job.size) {
          const c = compact(blocks, totalMem);
          blocks = c.blocks;
          ptr = c.ptr;
          compactions++;
          notes.push(`Compactación para T${job.id}`);
          events.push({
            kind: 'compact',
            text: `Compactación ejecutada: ${totalFree}K consolidados al final para alojar T${job.id}.`,
          });
          res = allocate(blocks, totalMem, ptr, fitAlgo, `T${job.id}`, job.size, job.colorIdx, job.id);
        }

        if (res.ok) {
          blocks = res.blocks;
          ptr = res.ptr;
          job.inMem = true;
          job.slice = 0;
          if (job.firstStartDeci === null) job.firstStartDeci = t;
          waitQ.splice(i, 1);
          allocatedThisTick.add(job.id);
          notes.push(`T${job.id} → ${res.placedBase}K`);
          events.push({
            kind: 'alloc',
            text: `T${job.id} (${job.size}K) asignado en ${res.placedBase}K (hueco restante ${res.rem}K).`,
          });
          moved = true;
          break;
        }
      }
    }

    // 3b. Expulsión SRTF: si no hubo hueco libre, hacer swap-out del residente con mayor tiempo restante
    if (schedPolicy === 'SRTF' && waitQ.length > 0) {
      let preempted = true;
      while (preempted && waitQ.length > 0) {
        preempted = false;
        sortWaitQueue(waitQ, 'SRTF');
        for (let i = 0; i < waitQ.length; i++) {
          const cand = waitQ[i];
          if (allocatedThisTick.has(cand.id)) continue;

          const evictable = valid
            .filter(
              (j) =>
                j.inMem &&
                !allocatedThisTick.has(j.id) &&
                j.remaining > cand.remaining
            )
            .sort((a, b) => b.remaining - a.remaining || b.ord - a.ord);

          if (!evictable.length) continue;

          let simBlocks = blocks.map((b) => ({ ...b }));
          const victims: DynamicJobResult[] = [];
          let canFit = false;

          for (const v of evictable) {
            victims.push(v);
            simBlocks = coalesce(
              simBlocks.map((b) =>
                b.jobId === v.id
                  ? { name: 'Libre', base: b.base, size: b.size, status: 'free', colorIdx: -1 }
                  : b
              )
            );
            const testAlloc = allocate(
              simBlocks,
              totalMem,
              ptr,
              fitAlgo,
              `T${cand.id}`,
              cand.size,
              cand.colorIdx,
              cand.id
            );
            if (testAlloc.ok) {
              canFit = true;
              break;
            }
            if (autoCompact) {
              const simFree = simBlocks
                .filter((b) => b.status === 'free')
                .reduce((s, b) => s + b.size, 0);
              if (simFree >= cand.size) {
                canFit = true;
                break;
              }
            }
          }

          if (canFit && victims.length > 0) {
            victims.forEach((v) => {
              v.inMem = false;
              v.slice = 0;
              freeJob(v.id);
              waitQ.push(v);
              allocatedThisTick.add(v.id);
              notes.push(`T${v.id} swap SRTF`);
              events.push({
                kind: 'swap',
                text: `SRTF: T${cand.id} (${(cand.remaining / 10).toFixed(1)}s rest.) expulsa a T${v.id} (${(v.remaining / 10).toFixed(1)}s rest.) a cola de espera.`,
              });
            });

            let res = allocate(
              blocks,
              totalMem,
              ptr,
              fitAlgo,
              `T${cand.id}`,
              cand.size,
              cand.colorIdx,
              cand.id
            );
            if (!res.ok && autoCompact) {
              const totalFree = blocks
                .filter((b) => b.status === 'free')
                .reduce((s, b) => s + b.size, 0);
              if (totalFree >= cand.size) {
                const c = compact(blocks, totalMem);
                blocks = c.blocks;
                ptr = c.ptr;
                compactions++;
                notes.push(`Compactación para T${cand.id}`);
                events.push({
                  kind: 'compact',
                  text: `Compactación ejecutada: ${totalFree}K consolidados al final para alojar T${cand.id}.`,
                });
                res = allocate(
                  blocks,
                  totalMem,
                  ptr,
                  fitAlgo,
                  `T${cand.id}`,
                  cand.size,
                  cand.colorIdx,
                  cand.id
                );
              }
            }

            if (res.ok) {
              blocks = res.blocks;
              ptr = res.ptr;
              cand.inMem = true;
              cand.slice = 0;
              if (cand.firstStartDeci === null) cand.firstStartDeci = t;
              waitQ.splice(i, 1);
              allocatedThisTick.add(cand.id);
              notes.push(`T${cand.id} → ${res.placedBase}K`);
              events.push({
                kind: 'alloc',
                text: `T${cand.id} (${cand.size}K) asignado en ${res.placedBase}K (hueco restante ${res.rem}K).`,
              });
              preempted = true;
              break;
            }
          }
        }
      }
    }

    const holes = blocks.filter((b) => b.status === 'free');
    const freeMem = holes.reduce((s, b) => s + b.size, 0);
    const occ = totalMem - freeMem;
    const maxHole = holes.length ? Math.max(...holes.map((b) => b.size)) : 0;
    const blocked = waitQ.some((j) => j.size <= freeMem && j.size > maxHole);
    const fe = blocked ? freeMem : holes.length > 1 ? freeMem - maxHole : 0;

    if (blocked) {
      events.push({
        kind: 'block',
        text: `Bloqueo por fragmentación externa: ${freeMem}K libres totales, pero el hueco mayor mide ${maxHole}K.`,
      });
    }

    if (events.length === 0) {
      events.push({
        kind: 'idle',
        text: 'Memoria estable sin asignaciones ni liberaciones en este instante.',
      });
    }

    snapshots.push({
      tDeci: t,
      blocks: blocks.map((b) => ({ ...b })),
      ptr,
      wait: waitQ.map((j) => ({
        id: j.id,
        size: j.size,
        blocked: j.size <= freeMem && j.size > maxHole,
      })),
      holeCount: holes.length,
      blocked,
      occ,
      occPct: (occ / totalMem) * 100,
      freeMem,
      freePct: (freeMem / totalMem) * 100,
      fi: 0,
      fiPct: 0,
      fe,
      fePct: (fe / totalMem) * 100,
      note: notes.join(' · ') || 'Estable',
      events,
    });

    if (valid.every((j) => j.endDeci !== null && j.endDeci <= t)) break;

    valid.forEach((j) => {
      if (j.inMem) {
        j.remaining -= 1;
        j.slice += 1;
      }
    });
    t += 1;
  }

  const transitions: DynamicTransition[] = [];
  for (const s of snapshots) {
    const sig =
      s.blocks.map((b) => `${b.name}@${b.base}:${b.size}`).join('|') + '#' + s.wait.length;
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
  const act = snapshots.length > 1 ? snapshots.slice(0, -1) : snapshots;
  const avg = (fn: (x: DynamicSnapshot) => number) =>
    act.reduce((s, x) => s + fn(x), 0) / act.length;

  return {
    totalMem,
    osSize,
    jobs,
    snapshots,
    transitions,
    compactions,
    maxDeci: snapshots[snapshots.length - 1].tDeci,
    avgReturn,
    avgOcc: avg((x) => x.occ),
    avgOccPct: avg((x) => x.occPct),
    avgFE: avg((x) => x.fe),
    avgFEPct: avg((x) => x.fePct),
  };
}
