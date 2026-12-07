import { useEffect, useId, useMemo, useRef, useState } from 'react';
import {
  Hand,
  ImageDown,
  Maximize2,
  Search,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { CPU_POLICIES } from '../../../engines/cpuScheduler';
import type { CpuAlgo, CpuSimResult } from '../../../types/simulation';
import { getCpuProcessPalette } from '../../../utils/colors';

interface CpuGantt2DProps {
  algo: CpuAlgo;
  quantum: number;
  sim: CpuSimResult;
  currentTime: number;
  onSeekTime: (t: number) => void;
  onNotify?: (msg: string) => void;
}

interface Viewport {
  x0: number;
  x1: number;
  y0: number;
  y1: number;
}

type InteractionMode = 'none' | 'zoom-box' | 'pan';

const LEFT_AXIS_W = 74;
const RIGHT_PAD = 24;
const TOP_PAD = 18;
const BOTTOM_AXIS_H = 30;
const QUEUE_TOP_AXIS_H = 22;
const QUEUE_ROW_H = 24;

function useResolvedDarkTheme(): boolean {
  const [dark, setDark] = useState<boolean>(() => {
    if (typeof document === 'undefined') return false;
    const meta = document.querySelector<HTMLMetaElement>('meta[name="color-scheme"]')?.content;
    if (meta === 'dark') return true;
    if (meta === 'light') return false;
    return window.matchMedia?.('(prefers-color-scheme: dark)').matches ?? false;
  });

  useEffect(() => {
    const compute = () => {
      const meta = document.querySelector<HTMLMetaElement>('meta[name="color-scheme"]')?.content;
      if (meta === 'dark') return setDark(true);
      if (meta === 'light') return setDark(false);
      setDark(window.matchMedia?.('(prefers-color-scheme: dark)').matches ?? false);
    };

    const metaEl = document.querySelector('meta[name="color-scheme"]');
    const observer = metaEl
      ? new MutationObserver(compute)
      : null;
    if (metaEl && observer) {
      observer.observe(metaEl, { attributes: true, attributeFilter: ['content'] });
    }

    const mq = window.matchMedia?.('(prefers-color-scheme: dark)');
    mq?.addEventListener?.('change', compute);

    return () => {
      observer?.disconnect();
      mq?.removeEventListener?.('change', compute);
    };
  }, []);

  return dark;
}

function buildTimeTicks(x0: number, x1: number): number[] {
  const span = Math.max(1, x1 - x0);
  const step = span <= 26 ? 1 : span <= 48 ? 2 : 5;
  const start = Math.max(0, Math.ceil(x0));
  const end = Math.floor(x1);
  if (end < start) return [];

  const ticks: number[] = [];
  for (let t = start; t <= end; t += 1) {
    if (t % step === 0) ticks.push(t);
  }
  if (!ticks.includes(start) && (ticks.length === 0 || ticks[0] - start >= Math.max(1, step * 0.4))) {
    ticks.unshift(start);
  }
  if (!ticks.includes(end) && (ticks.length === 0 || end - ticks[ticks.length - 1] >= Math.max(1, step * 0.4))) {
    ticks.push(end);
  }
  return ticks;
}

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

export function CpuGantt2D({
  algo,
  quantum,
  sim,
  currentTime,
  onSeekTime,
  onNotify,
}: CpuGantt2DProps) {
  const isDark = useResolvedDarkTheme();
  const clipGanttId = `gantt-clip-${useId().replace(/:/g, '')}`;
  const clipQueueId = `queue-clip-${useId().replace(/:/g, '')}`;

  const plotContainerRef = useRef<HTMLDivElement | null>(null);
  const [boxWidth, setBoxWidth] = useState(760);

  const nProcs = Math.max(1, sim.results.length);
  const xMax = Math.max(
    1,
    sim.totalTime,
    ...sim.results.map((r) => r.arrival + r.burst)
  );
  const yMax = nProcs;

  const [view, setView] = useState<Viewport>({ x0: 0, x1: xMax, y0: 0, y1: yMax });
  const [interactionMode, setInteractionMode] = useState<InteractionMode>('none');
  const [zoomBox, setZoomBox] = useState<{ x0: number; y0: number; x1: number; y1: number } | null>(null);
  const [isDragging, setIsDragging] = useState(false);

  const dragRef = useRef<{
    active: boolean;
    kind: 'zoom-box' | 'pan';
    startClientX: number;
    startClientY: number;
    startDataX: number;
    startDataY: number;
    startView: Viewport;
  } | null>(null);

  useEffect(() => {
    setView({ x0: 0, x1: xMax, y0: 0, y1: yMax });
    setZoomBox(null);
  }, [xMax, yMax]);

  useEffect(() => {
    const el = plotContainerRef.current;
    if (!el || typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver((entries) => {
      const w = entries[0]?.contentRect?.width;
      if (w && w > 120) setBoxWidth(Math.round(w));
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const clampViewport = (next: Viewport): Viewport => {
    const minSpanX = Math.min(xMax, 6);
    const minSpanY = Math.min(yMax, 3);
    const spanX = clamp(next.x1 - next.x0, minSpanX, xMax);
    const spanY = clamp(next.y1 - next.y0, minSpanY, yMax);
    const nx0 = clamp(next.x0, 0, xMax - spanX);
    const ny0 = clamp(next.y0, 0, yMax - spanY);
    return { x0: nx0, x1: nx0 + spanX, y0: ny0, y1: ny0 + spanY };
  };

  const innerW = Math.max(240, boxWidth - LEFT_AXIS_W - RIGHT_PAD);
  const plotH = Math.min(400, Math.max(176, nProcs * (nProcs <= 10 ? 32 : 24)));
  const ganttSvgH = TOP_PAD + plotH + BOTTOM_AXIS_H;

  const spanX = Math.max(0.5, view.x1 - view.x0);
  const spanY = Math.max(0.5, view.y1 - view.y0);
  const pxPerUnit = innerW / spanX;
  const pxPerRow = plotH / spanY;

  const xToPx = (x: number) => LEFT_AXIS_W + ((x - view.x0) / spanX) * innerW;
  const yToPx = (y: number) => TOP_PAD + ((y - view.y0) / spanY) * plotH;

  const pxToData = (clientX: number, clientY: number, rect: DOMRect) => {
    const localX = clientX - rect.left;
    const localY = clientY - rect.top;
    const dataX = view.x0 + ((localX - LEFT_AXIS_W) / innerW) * spanX;
    const dataY = view.y0 + ((localY - TOP_PAD) / plotH) * spanY;
    return {
      dataX: clamp(dataX, view.x0, view.x1),
      dataY: clamp(dataY, view.y0, view.y1),
    };
  };

  const handleZoomStep = (factor: number, centerX?: number, centerY?: number) => {
    setView((prev) => {
      const cx = centerX ?? (prev.x0 + prev.x1) / 2;
      const cy = centerY ?? (prev.y0 + prev.y1) / 2;
      const nextSpanX = (prev.x1 - prev.x0) * factor;
      const nextSpanY = (prev.y1 - prev.y0) * factor;
      const ratioX = (cx - prev.x0) / Math.max(0.001, prev.x1 - prev.x0);
      const ratioY = (cy - prev.y0) / Math.max(0.001, prev.y1 - prev.y0);
      return clampViewport({
        x0: cx - ratioX * nextSpanX,
        x1: cx + (1 - ratioX) * nextSpanX,
        y0: cy - ratioY * nextSpanY,
        y1: cy + (1 - ratioY) * nextSpanY,
      });
    });
  };

  const handleResetView = () => {
    setView({ x0: 0, x1: xMax, y0: 0, y1: yMax });
    setZoomBox(null);
    setInteractionMode('none');
  };

  const isZoomedX = spanX < xMax - 0.05;
  const isZoomedY = spanY < yMax - 0.05;
  const isZoomed = isZoomedX || isZoomedY;

  const procRowMap = useMemo(() => {
    const map = new Map<string, number>();
    sim.results.forEach((p, idx) => map.set(p.id, idx));
    return map;
  }, [sim.results]);

  const timeTicks = useMemo(() => buildTimeTicks(view.x0, view.x1), [view.x0, view.x1]);

  const gridIntegerTicks = useMemo(() => {
    const start = Math.max(0, Math.ceil(view.x0));
    const end = Math.floor(view.x1);
    if (end - start <= 32) {
      const arr: number[] = [];
      for (let t = start; t <= end; t += 1) arr.push(t);
      return arr;
    }
    return timeTicks;
  }, [view.x0, view.x1, timeTicks]);

  // Queue sizing
  const maxReadyObserved = useMemo(() => {
    let m = 1;
    const lim = Math.min(currentTime, sim.ticks.length);
    for (let i = 0; i < lim; i += 1) {
      if (sim.ticks[i].ready.length > m) m = sim.ticks[i].ready.length;
    }
    return m;
  }, [sim.ticks, currentTime]);

  const maxQueueCap = nProcs <= 10 ? 5 : 4;
  const visibleQueueRows = currentTime === 0 ? 1 : Math.min(maxQueueCap, Math.max(1, maxReadyObserved));
  const queueSvgH = QUEUE_TOP_AXIS_H + (1 + visibleQueueRows) * QUEUE_ROW_H + 10;

  // Colors adapting cleanly to resolved light/dark theme
  const axisColor = isDark ? '#F87171' : '#C62828';
  const plusColor = isDark ? '#FB7185' : '#D32F2F';
  const clockColor = isDark ? '#60A5FA' : '#2563EB';
  const gridColor = isDark ? '#334155' : '#CBD5E1';
  const rowLineColor = isDark ? '#1E293B' : '#E2E8F0';
  const mutedTextColor = isDark ? '#94A3B8' : '#64748B';
  const policyMeta = CPU_POLICIES.find((p) => p.key === algo);

  // Pointer handlers for Gantt SVG
  const handleSvgPointerDown = (e: React.PointerEvent<SVGSVGElement>) => {
    const isRightOrMiddle = e.button === 1 || e.button === 2;
    const activeKind: 'zoom-box' | 'pan' | null = isRightOrMiddle
      ? 'pan'
      : interactionMode === 'zoom-box'
      ? 'zoom-box'
      : interactionMode === 'pan'
      ? 'pan'
      : null;

    if (!activeKind) return;

    const rect = e.currentTarget.getBoundingClientRect();
    const { dataX, dataY } = pxToData(e.clientX, e.clientY, rect);
    e.currentTarget.setPointerCapture(e.pointerId);
    setIsDragging(true);

    dragRef.current = {
      active: true,
      kind: activeKind,
      startClientX: e.clientX,
      startClientY: e.clientY,
      startDataX: dataX,
      startDataY: dataY,
      startView: { ...view },
    };

    if (activeKind === 'zoom-box') {
      setZoomBox({ x0: dataX, y0: dataY, x1: dataX, y1: dataY });
    }
  };

  const handleSvgPointerMove = (e: React.PointerEvent<SVGSVGElement>) => {
    const d = dragRef.current;
    if (!d || !d.active) return;

    const rect = e.currentTarget.getBoundingClientRect();
    if (d.kind === 'zoom-box') {
      const { dataX, dataY } = pxToData(e.clientX, e.clientY, rect);
      setZoomBox({
        x0: Math.min(d.startDataX, dataX),
        y0: Math.min(d.startDataY, dataY),
        x1: Math.max(d.startDataX, dataX),
        y1: Math.max(d.startDataY, dataY),
      });
    } else {
      const dxPx = e.clientX - d.startClientX;
      const dyPx = e.clientY - d.startClientY;
      const dxData = (dxPx / innerW) * (d.startView.x1 - d.startView.x0);
      const dyData = (dyPx / plotH) * (d.startView.y1 - d.startView.y0);
      setView(
        clampViewport({
          x0: d.startView.x0 - dxData,
          x1: d.startView.x1 - dxData,
          y0: d.startView.y0 - dyData,
          y1: d.startView.y1 - dyData,
        })
      );
    }
  };

  const handleSvgPointerUp = (e: React.PointerEvent<SVGSVGElement>) => {
    const d = dragRef.current;
    if (!d || !d.active) return;
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }

    if (d.kind === 'zoom-box' && zoomBox) {
      if (zoomBox.x1 - zoomBox.x0 >= 0.8 && zoomBox.y1 - zoomBox.y0 >= 0.6) {
        setView(clampViewport(zoomBox));
      }
      setZoomBox(null);
    }

    dragRef.current = null;
    setIsDragging(false);
  };

  const handleWheelZoom = (e: React.WheelEvent<SVGSVGElement>) => {
    if (!e.ctrlKey && interactionMode !== 'zoom-box') return;
    e.preventDefault();
    const rect = e.currentTarget.getBoundingClientRect();
    const { dataX, dataY } = pxToData(e.clientX, e.clientY, rect);
    const factor = e.deltaY < 0 ? 0.82 : 1.22;
    handleZoomStep(factor, dataX, dataY);
  };

  // High-resolution PNG export on pure white background
  const handleExportPng = () => {
    const scale = 2;
    const width = 1240;
    const leftM = 84;
    const rightM = 34;
    const gTop = 76;
    const rowH = nProcs <= 12 ? 32 : 24;
    const gPlotH = Math.max(170, nProcs * rowH);
    const qTop = gTop + gPlotH + 46;
    const qQueueRows = Math.min(6, Math.max(1, maxReadyObserved));
    const qRowH = 24;
    const footerH = 44;
    const height = qTop + 26 + (1 + qQueueRows) * qRowH + footerH;

    const canvas = document.createElement('canvas');
    canvas.width = width * scale;
    canvas.height = height * scale;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.scale(scale, scale);
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, width, height);

    const drawW = width - leftM - rightM;
    const unitW = drawW / Math.max(1, sim.totalTime);
    const mapX = (t: number) => leftM + t * unitW;
    const boxH = nProcs <= 12 ? 0.68 : nProcs <= 18 ? 0.64 : 0.6;

    // Header
    ctx.fillStyle = '#0F172A';
    ctx.font = 'bold 17px "Plus Jakarta Sans", system-ui, sans-serif';
    ctx.fillText(
      `Planificación de CPU — ${policyMeta?.label ?? algo}${algo === 'RR' ? ` (q=${quantum})` : ''}`,
      leftM,
      30
    );
    ctx.fillStyle = '#475569';
    ctx.font = '12px "JetBrains Mono", monospace';
    ctx.fillText(
      `#P = ${nProcs}   |   Σ T.S. = ${sim.sumBurst} u.t.   |   TR̄ = ${sim.avgTR.toFixed(2)} u.t.   |   TĒ = ${sim.avgTE.toFixed(2)} u.t.`,
      leftM,
      52
    );

    // Grid
    const pngTicks = buildTimeTicks(0, sim.totalTime);
    ctx.strokeStyle = '#CBD5E1';
    ctx.lineWidth = 1;
    ctx.setLineDash([3, 3]);
    for (let t = 0; t <= sim.totalTime; t += 1) {
      if (sim.totalTime > 32 && !pngTicks.includes(t)) continue;
      const x = mapX(t);
      ctx.beginPath();
      ctx.moveTo(x, gTop);
      ctx.lineTo(x, gTop + gPlotH);
      ctx.stroke();
    }
    ctx.setLineDash([]);

    // Y rows & labels
    sim.results.forEach((p, idx) => {
      const cy = gTop + (idx + 0.5) * rowH;
      const pal = getCpuProcessPalette(p.colorIdx);
      ctx.strokeStyle = '#E2E8F0';
      ctx.beginPath();
      ctx.moveTo(leftM, gTop + (idx + 1) * rowH);
      ctx.lineTo(leftM + drawW, gTop + (idx + 1) * rowH);
      ctx.stroke();

      ctx.fillStyle = pal.stroke;
      ctx.font = 'bold 12px "JetBrains Mono", monospace';
      ctx.textAlign = 'right';
      ctx.textBaseline = 'middle';
      ctx.fillText(p.id, leftM - 10, cy);
    });

    // Blocks
    sim.ticks.forEach((tk) => {
      if (!tk.id) return;
      const rowIdx = procRowMap.get(tk.id);
      if (rowIdx === undefined) return;
      const pal = getCpuProcessPalette(tk.colorIdx);
      const bx = mapX(tk.t + 0.08);
      const bw = Math.max(2, unitW * 0.84);
      const bh = rowH * boxH;
      const by = gTop + (rowIdx + 0.5) * rowH - bh / 2;

      ctx.fillStyle = pal.fill;
      ctx.strokeStyle = pal.stroke;
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.roundRect(bx, by, bw, bh, 3);
      ctx.fill();
      ctx.stroke();
    });

    // Red '+' at T.F.
    sim.results.forEach((p, idx) => {
      if (p.end === null) return;
      const bh = rowH * boxH;
      const by = gTop + (idx + 0.5) * rowH - bh / 2;
      ctx.fillStyle = '#D32F2F';
      ctx.font = 'bold 16px "JetBrains Mono", monospace';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillText('+', mapX(p.end) + 2, by + 1);
    });

    // Cartesian Red Axes
    ctx.strokeStyle = '#C62828';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(leftM, gTop);
    ctx.lineTo(leftM, gTop + gPlotH);
    ctx.lineTo(leftM + drawW, gTop + gPlotH);
    ctx.stroke();

    // Vertical label "Proceso"
    ctx.save();
    ctx.translate(22, gTop + gPlotH / 2);
    ctx.rotate(-Math.PI / 2);
    ctx.fillStyle = '#C62828';
    ctx.font = 'bold 12px "Plus Jakarta Sans", system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('Proceso', 0, 0);
    ctx.restore();

    // X Ticks
    ctx.fillStyle = '#C62828';
    ctx.font = 'bold 11px "JetBrains Mono", monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    pngTicks.forEach((t) => {
      ctx.fillText(String(t), mapX(t), gTop + gPlotH + 7);
    });

    // Queue Section
    ctx.fillStyle = '#0F172A';
    ctx.font = 'bold 12px "Plus Jakarta Sans", system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
    ctx.fillText('Cola de Procesos por Unidad de Tiempo', leftM, qTop - 6);

    const qAxisY = qTop + 18;
    ctx.fillStyle = '#C62828';
    ctx.font = 'bold 10px "JetBrains Mono", monospace';
    ctx.textAlign = 'center';
    pngTicks.forEach((t) => {
      ctx.fillText(String(t), mapX(t), qTop + 10);
    });

    ctx.strokeStyle = '#CBD5E1';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(leftM, qAxisY);
    ctx.lineTo(leftM + drawW, qAxisY);
    ctx.stroke();

    ctx.fillStyle = '#334155';
    ctx.font = 'bold 11px "Plus Jakarta Sans", system-ui, sans-serif';
    ctx.textAlign = 'right';
    ctx.textBaseline = 'middle';
    ctx.fillText('CPU', leftM - 10, qAxisY + qRowH * 0.5);
    ctx.fillStyle = '#64748B';
    ctx.fillText('Cola', leftM - 10, qAxisY + qRowH * 1.5);

    sim.ticks.forEach((tk) => {
      const cx = mapX(tk.t + 0.5);
      const pillW = Math.min(unitW * 0.84, 38);
      if (tk.id) {
        const pal = getCpuProcessPalette(tk.colorIdx);
        ctx.fillStyle = pal.fill;
        ctx.strokeStyle = pal.stroke;
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.roundRect(cx - pillW / 2, qAxisY + 3, pillW, qRowH - 6, 4);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = '#0F172A';
        ctx.font = `bold ${unitW < 24 ? 9 : 10}px "JetBrains Mono", monospace`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(tk.id, cx, qAxisY + qRowH * 0.5);
      } else {
        ctx.fillStyle = '#94A3B8';
        ctx.font = '11px "JetBrains Mono", monospace';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('–', cx, qAxisY + qRowH * 0.5);
      }

      const cap = qQueueRows;
      const showOverflow = tk.ready.length > cap;
      const slots = showOverflow ? tk.ready.slice(0, cap - 1) : tk.ready.slice(0, cap);
      slots.forEach((pid, sIdx) => {
        const rIdx = procRowMap.get(pid) ?? 0;
        const pal = getCpuProcessPalette(rIdx);
        const ry = qAxisY + (sIdx + 1) * qRowH;
        ctx.fillStyle = pal.fill;
        ctx.strokeStyle = pal.stroke;
        ctx.lineWidth = 0.9;
        ctx.beginPath();
        ctx.roundRect(cx - pillW / 2, ry + 3, pillW, qRowH - 6, 4);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = '#0F172A';
        ctx.font = `600 ${unitW < 24 ? 8 : 9}px "JetBrains Mono", monospace`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(pid, cx, ry + qRowH * 0.5);
      });
      if (showOverflow) {
        const ry = qAxisY + cap * qRowH;
        ctx.fillStyle = '#475569';
        ctx.font = 'bold 9px "JetBrains Mono", monospace';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(`+${tk.ready.length - (cap - 1)}`, cx, ry + qRowH * 0.5);
      }
    });

    // Footer legend
    ctx.fillStyle = '#475569';
    ctx.font = '11px "Plus Jakarta Sans", system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
    ctx.fillText(
      'Leyenda: T.LL = Llegada | T.S. = Servicio | T.F. (+) = Finalización | T.R. = T.F. − T.LL | T.E. = T.R. − T.S.',
      leftM,
      height - 16
    );

    canvas.toBlob((blob) => {
      if (!blob) return;
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `gantt_cpu_${algo.toLowerCase()}.png`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      onNotify?.(`Imagen PNG (${algo}) exportada en alta resolución`);
    }, 'image/png');
  };

  const cursorClass =
    interactionMode === 'zoom-box'
      ? 'cursor-crosshair'
      : interactionMode === 'pan' || isDragging
      ? isDragging
        ? 'cursor-grabbing'
        : 'cursor-grab'
      : 'cursor-default';

  const boxHeightRatio = nProcs <= 12 ? 0.68 : nProcs <= 18 ? 0.64 : 0.6;
  const visibleRows = sim.results
    .map((p, idx) => ({ p, idx }))
    .filter(({ idx }) => idx + 1 >= view.y0 && idx <= view.y1);

  const firstVisibleTick = Math.max(0, Math.floor(view.x0));
  const lastVisibleTick = Math.min(sim.totalTime - 1, Math.ceil(view.x1) - 1);

  return (
    <div className="bg-surface border border-hairline rounded-2xl p-4 space-y-3.5">
      {/* Cabecera contextual y barra de herramientas */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <span className="font-bold text-ink">
            Plano de Gantt Cartesiano 2D
          </span>
          <span className="px-2 py-0.5 rounded-md bg-subtle border border-hairline font-mono text-[11px] font-semibold text-ink">
            {policyMeta?.shortLabel ?? algo}
            {algo === 'RR' ? ` (q=${quantum})` : ''}
          </span>
          <span className="font-mono text-[11px] text-muted">
            #P={nProcs} · Σ T.S.={sim.sumBurst} u.t.
          </span>
          <span
            className={`px-2 py-0.5 rounded-full font-mono text-[11px] font-semibold border ${
              currentTime === 0
                ? 'border-amber-500/40 bg-amber-500/10 text-fe'
                : currentTime >= sim.totalTime
                ? 'border-free/40 bg-free/10 text-free'
                : 'border-occ/40 bg-occ/10 text-occ'
            }`}
          >
            {currentTime === 0
              ? 'Vista previa (t=0)'
              : currentTime >= sim.totalTime
              ? `Completado (t=${sim.totalTime} u.t.)`
              : `Reloj t = ${currentTime} / ${sim.totalTime} u.t.`}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-1.5 no-print">
          <button
            type="button"
            onClick={() => handleZoomStep(0.75)}
            title="Acercar (Zoom +)"
            aria-label="Acercar gráfico"
            className="inline-flex items-center gap-1 px-2 py-1 rounded-lg border border-hairline text-[11px] font-semibold text-ink hover:bg-subtle transition-colors"
          >
            <ZoomIn className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Zoom +</span>
          </button>

          <button
            type="button"
            onClick={() => handleZoomStep(1.33)}
            disabled={!isZoomed}
            title="Alejar (Zoom −)"
            aria-label="Alejar gráfico"
            className="inline-flex items-center gap-1 px-2 py-1 rounded-lg border border-hairline text-[11px] font-semibold text-ink hover:bg-subtle disabled:opacity-40 transition-colors"
          >
            <ZoomOut className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Zoom −</span>
          </button>

          <button
            type="button"
            aria-pressed={interactionMode === 'zoom-box'}
            onClick={() =>
              setInteractionMode((m) => (m === 'zoom-box' ? 'none' : 'zoom-box'))
            }
            title="Lupa rectangular: arrastra sobre el plano para acercar esa zona"
            className={`inline-flex items-center gap-1 px-2 py-1 rounded-lg border text-[11px] font-semibold transition-colors ${
              interactionMode === 'zoom-box'
                ? 'bg-accent text-white border-accent'
                : 'border-hairline text-ink hover:bg-subtle'
            }`}
          >
            <Search className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Lupa</span>
          </button>

          <button
            type="button"
            aria-pressed={interactionMode === 'pan'}
            onClick={() =>
              setInteractionMode((m) => (m === 'pan' ? 'none' : 'pan'))
            }
            title="Modo Mover: arrastra con clic izquierdo (o usa clic derecho/central en cualquier momento)"
            className={`inline-flex items-center gap-1 px-2 py-1 rounded-lg border text-[11px] font-semibold transition-colors ${
              interactionMode === 'pan'
                ? 'bg-accent text-white border-accent'
                : 'border-hairline text-ink hover:bg-subtle'
            }`}
          >
            <Hand className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Mover</span>
          </button>

          <button
            type="button"
            onClick={handleResetView}
            disabled={!isZoomed && interactionMode === 'none'}
            title="Restablecer vista al 100%"
            className="inline-flex items-center gap-1 px-2 py-1 rounded-lg border border-hairline text-[11px] font-semibold text-ink hover:bg-subtle disabled:opacity-40 transition-colors"
          >
            <Maximize2 className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Restablecer</span>
          </button>

          <button
            type="button"
            onClick={handleExportPng}
            title="Exportar plano de Gantt y cola en PNG de alta resolución"
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-subtle border border-hairline text-[11px] font-semibold text-ink hover:border-accent hover:text-accent transition-colors"
          >
            <ImageDown className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Exportar PNG</span>
          </button>
        </div>
      </div>

      {/* Área principal Gantt + Scrollbar vertical + Cola sincronizada + Scrollbar horizontal */}
      <div className="space-y-2">
        <div className="flex items-stretch gap-1.5">
          <div ref={plotContainerRef} className="flex-1 min-w-0 select-none">
            <svg
              width={boxWidth}
              height={ganttSvgH}
              viewBox={`0 0 ${boxWidth} ${ganttSvgH}`}
              role="img"
              aria-label={`Plano de Gantt cartesiano 2D para ${policyMeta?.shortLabel ?? algo}`}
              onPointerDown={handleSvgPointerDown}
              onPointerMove={handleSvgPointerMove}
              onPointerUp={handleSvgPointerUp}
              onPointerCancel={handleSvgPointerUp}
              onWheel={handleWheelZoom}
              onContextMenu={(e) => e.preventDefault()}
              className={`block w-full rounded-xl border border-hairline bg-surface ${cursorClass}`}
            >
              <defs>
                <clipPath id={clipGanttId}>
                  <rect
                    x={LEFT_AXIS_W}
                    y={TOP_PAD - 6}
                    width={innerW + RIGHT_PAD - 4}
                    height={plotH + 10}
                  />
                </clipPath>
              </defs>

              {/* Grilla vertical punteada y separadores horizontales */}
              <g clipPath={`url(#${clipGanttId})`}>
                {gridIntegerTicks.map((t) => {
                  const gx = xToPx(t);
                  return (
                    <line
                      key={`g-${t}`}
                      x1={gx}
                      x2={gx}
                      y1={TOP_PAD}
                      y2={TOP_PAD + plotH}
                      stroke={gridColor}
                      strokeWidth={1}
                      strokeDasharray="3 3"
                    />
                  );
                })}

                {visibleRows.map(({ idx }) => {
                  const ly = yToPx(idx + 1);
                  return (
                    <line
                      key={`row-${idx}`}
                      x1={LEFT_AXIS_W}
                      x2={LEFT_AXIS_W + innerW}
                      y1={ly}
                      y2={ly}
                      stroke={rowLineColor}
                      strokeWidth={1}
                    />
                  );
                })}

                {/* Vista previa en t=0 */}
                {currentTime === 0 &&
                  visibleRows.map(({ p, idx }) => {
                    const pal = getCpuProcessPalette(p.colorIdx);
                    const fill = isDark ? pal.darkFill : pal.fill;
                    const stroke = isDark ? pal.darkStroke : pal.stroke;
                    const xStart = xToPx(p.arrival);
                    const xEnd = xToPx(p.arrival + p.burst);
                    const bh = pxPerRow * boxHeightRatio;
                    const by = yToPx(idx + 0.5) - bh / 2;
                    return (
                      <g key={`prev-${p.id}`}>
                        <rect
                          x={xStart}
                          y={by}
                          width={Math.max(4, xEnd - xStart)}
                          height={bh}
                          rx={4}
                          fill={fill}
                          fillOpacity={0.35}
                          stroke={stroke}
                          strokeWidth={1.4}
                          strokeDasharray="5 3"
                        >
                          <title>{`${p.id} (Vista previa) · T.LL=${p.arrival} · T.S.=${p.burst}`}</title>
                        </rect>
                        <circle
                          cx={xStart}
                          cy={yToPx(idx + 0.5)}
                          r={4.2}
                          fill={stroke}
                        />
                      </g>
                    );
                  })}

                {/* Bloques unitarios [t, t+1] durante simulación o finalizado */}
                {currentTime > 0 &&
                  sim.ticks.slice(0, currentTime).map((tk) => {
                    if (!tk.id) return null;
                    if (tk.t + 1 < view.x0 || tk.t > view.x1) return null;
                    const rowIdx = procRowMap.get(tk.id);
                    if (rowIdx === undefined) return null;
                    if (rowIdx + 1 < view.y0 || rowIdx > view.y1) return null;

                    const pal = getCpuProcessPalette(tk.colorIdx);
                    const fill = isDark ? pal.darkFill : pal.fill;
                    const stroke = isDark ? pal.darkStroke : pal.stroke;
                    const proc = sim.results[rowIdx];

                    const bx = xToPx(tk.t + 0.08);
                    const bw = Math.max(2, pxPerUnit * 0.84);
                    const bh = pxPerRow * boxHeightRatio;
                    const by = yToPx(rowIdx + 0.5) - bh / 2;

                    return (
                      <g
                        key={`blk-${tk.t}-${tk.id}`}
                        onClick={() => {
                          if (interactionMode === 'none') onSeekTime(tk.t + 1);
                        }}
                        className={interactionMode === 'none' ? 'cursor-pointer' : undefined}
                      >
                        <rect
                          x={bx}
                          y={by}
                          width={bw}
                          height={bh}
                          rx={3}
                          fill={fill}
                          stroke={stroke}
                          strokeWidth={1.4}
                        >
                          <title>{`${tk.id} · t=[${tk.t}, ${tk.t + 1}] · T.LL=${proc?.arrival ?? 0} · T.S.=${proc?.burst ?? 0} (clic para ir a t=${tk.t + 1})`}</title>
                        </rect>
                        {bw >= 24 && bh >= 16 && (
                          <text
                            x={bx + bw / 2}
                            y={by + bh / 2 + 1}
                            textAnchor="middle"
                            dominantBaseline="middle"
                            fill={stroke}
                            fontSize={bw >= 34 ? 10 : 9}
                            fontWeight={700}
                            fontFamily="var(--font-mono)"
                            pointerEvents="none"
                          >
                            {tk.id}
                          </text>
                        )}
                      </g>
                    );
                  })}

                {/* Marca roja '+' al finalizar cada proceso (T.F. <= currentTime) */}
                {currentTime > 0 &&
                  visibleRows.map(({ p, idx }) => {
                    if (p.end === null || p.end > currentTime) return null;
                    if (p.end < view.x0 || p.end > view.x1) return null;
                    const bh = pxPerRow * boxHeightRatio;
                    const yTop = yToPx(idx + 0.5) - bh / 2;
                    return (
                      <text
                        key={`plus-${p.id}`}
                        x={xToPx(p.end) + 2}
                        y={yTop + 1}
                        fill={plusColor}
                        fontSize={16}
                        fontWeight={800}
                        fontFamily="var(--font-mono)"
                        dominantBaseline="middle"
                        pointerEvents="none"
                      >
                        +
                        <title>{`${p.id} finalizó en T.F. = ${p.end}`}</title>
                      </text>
                    );
                  })}

                {/* Línea vertical azul indicando reloj actual durante reproducción */}
                {currentTime > 0 &&
                  currentTime < sim.totalTime &&
                  currentTime >= view.x0 &&
                  currentTime <= view.x1 && (
                    <line
                      x1={xToPx(currentTime)}
                      x2={xToPx(currentTime)}
                      y1={TOP_PAD}
                      y2={TOP_PAD + plotH}
                      stroke={clockColor}
                      strokeWidth={2}
                      pointerEvents="none"
                    />
                  )}

                {/* Rectángulo azul de selección Lupa */}
                {zoomBox && (
                  <rect
                    x={xToPx(zoomBox.x0)}
                    y={yToPx(zoomBox.y0)}
                    width={Math.max(1, xToPx(zoomBox.x1) - xToPx(zoomBox.x0))}
                    height={Math.max(1, yToPx(zoomBox.y1) - yToPx(zoomBox.y0))}
                    fill="rgba(59, 130, 246, 0.18)"
                    stroke="#3B82F6"
                    strokeWidth={1.5}
                    pointerEvents="none"
                  />
                )}
              </g>

              {/* Ejes cartesianos rojos (Izquierdo e Inferior) */}
              <line
                x1={LEFT_AXIS_W}
                x2={LEFT_AXIS_W}
                y1={TOP_PAD}
                y2={TOP_PAD + plotH}
                stroke={axisColor}
                strokeWidth={1.75}
              />
              <line
                x1={LEFT_AXIS_W}
                x2={LEFT_AXIS_W + innerW}
                y1={TOP_PAD + plotH}
                y2={TOP_PAD + plotH}
                stroke={axisColor}
                strokeWidth={1.75}
              />

              {/* Etiqueta eje Y "Proceso" */}
              <text
                x={16}
                y={TOP_PAD + plotH / 2}
                transform={`rotate(-90 16 ${TOP_PAD + plotH / 2})`}
                textAnchor="middle"
                fill={axisColor}
                fontSize={11}
                fontWeight={700}
                fontFamily="var(--font-sans)"
              >
                Proceso
              </text>

              {/* Etiquetas de procesos en Eje Y */}
              {visibleRows.map(({ p, idx }) => {
                const pal = getCpuProcessPalette(p.colorIdx);
                const labelColor = isDark ? pal.darkStroke : pal.stroke;
                const cy = yToPx(idx + 0.5);
                if (cy < TOP_PAD - 4 || cy > TOP_PAD + plotH + 4) return null;
                return (
                  <text
                    key={`ylab-${p.id}`}
                    x={LEFT_AXIS_W - 8}
                    y={cy}
                    textAnchor="end"
                    dominantBaseline="middle"
                    fill={labelColor}
                    fontSize={nProcs > 18 ? 10 : 11.5}
                    fontWeight={700}
                    fontFamily="var(--font-mono)"
                  >
                    {p.id}
                  </text>
                );
              })}

              {/* Ticks numéricos del Eje X */}
              {timeTicks.map((t) => {
                const tx = xToPx(t);
                return (
                  <g key={`xt-${t}`}>
                    <line
                      x1={tx}
                      x2={tx}
                      y1={TOP_PAD + plotH}
                      y2={TOP_PAD + plotH + 4}
                      stroke={axisColor}
                      strokeWidth={1.25}
                    />
                    <text
                      x={tx}
                      y={TOP_PAD + plotH + 17}
                      textAnchor="middle"
                      fill={axisColor}
                      fontSize={11}
                      fontWeight={700}
                      fontFamily="var(--font-mono)"
                    >
                      {t}
                    </text>
                  </g>
                );
              })}
            </svg>
          </div>

          {/* Scrollbar Vertical sincronizado cuando hay zoom en Y */}
          {isZoomedY && (
            <div
              role="scrollbar"
              aria-label="Desplazamiento vertical de procesos"
              aria-orientation="vertical"
              aria-valuemin={0}
              aria-valuemax={Math.round((yMax - spanY) * 10)}
              aria-valuenow={Math.round(view.y0 * 10)}
              className="w-3.5 rounded-full bg-subtle border border-hairline relative cursor-pointer no-print shrink-0"
              style={{ height: `${ganttSvgH}px` }}
              onPointerDown={(e) => {
                const track = e.currentTarget.getBoundingClientRect();
                const ratio = clamp((e.clientY - track.top) / track.height, 0, 1);
                const targetY0 = clamp(ratio * yMax - spanY / 2, 0, yMax - spanY);
                setView((prev) => clampViewport({ ...prev, y0: targetY0, y1: targetY0 + spanY }));
              }}
            >
              <div
                className="absolute inset-x-0.5 rounded-full bg-muted/70 hover:bg-accent transition-colors"
                style={{
                  top: `${(view.y0 / yMax) * 100}%`,
                  height: `${Math.max(12, (spanY / yMax) * 100)}%`,
                }}
              />
            </div>
          )}
        </div>

        {/* Cola de Procesos por Unidad de Tiempo sincronizada 1:1 con [x0, x1] */}
        <div className="space-y-1">
          <div className="flex items-center justify-between text-[11px] px-1">
            <span className="font-bold uppercase tracking-wider text-muted">
              Cola de Procesos por Unidad de Tiempo
            </span>
            <span className="text-muted">
              {pxPerUnit < 20
                ? 'Usa Zoom + o Lupa para inspeccionar cada instante con detalle'
                : 'Sincronizada 1:1 con el eje temporal del Gantt'}
            </span>
          </div>

          <svg
            width={boxWidth}
            height={queueSvgH}
            viewBox={`0 0 ${boxWidth} ${queueSvgH}`}
            role="img"
            aria-label="Cola de procesos en CPU y en espera por unidad de tiempo"
            className="block w-full rounded-xl border border-hairline bg-surface select-none"
          >
            <defs>
              <clipPath id={clipQueueId}>
                <rect
                  x={LEFT_AXIS_W}
                  y={0}
                  width={innerW + RIGHT_PAD - 4}
                  height={queueSvgH}
                />
              </clipPath>
            </defs>

            {/* Eje superior de tiempo */}
            {timeTicks.map((t) => {
              const tx = xToPx(t);
              return (
                <text
                  key={`qt-${t}`}
                  x={tx}
                  y={14}
                  textAnchor="middle"
                  fill={axisColor}
                  fontSize={10}
                  fontWeight={700}
                  fontFamily="var(--font-mono)"
                >
                  {t}
                </text>
              );
            })}

            <line
              x1={LEFT_AXIS_W}
              x2={LEFT_AXIS_W + innerW}
              y1={QUEUE_TOP_AXIS_H}
              y2={QUEUE_TOP_AXIS_H}
              stroke={gridColor}
              strokeWidth={1}
            />

            {/* Etiquetas laterales CPU y Cola */}
            <text
              x={LEFT_AXIS_W - 8}
              y={QUEUE_TOP_AXIS_H + QUEUE_ROW_H * 0.5}
              textAnchor="end"
              dominantBaseline="middle"
              fill={isDark ? '#F1F5F9' : '#0F172A'}
              fontSize={11}
              fontWeight={700}
              fontFamily="var(--font-sans)"
            >
              CPU
            </text>
            <text
              x={LEFT_AXIS_W - 8}
              y={QUEUE_TOP_AXIS_H + QUEUE_ROW_H * 1.5}
              textAnchor="end"
              dominantBaseline="middle"
              fill={mutedTextColor}
              fontSize={11}
              fontWeight={600}
              fontFamily="var(--font-sans)"
            >
              Cola
            </text>

            {/* Celdas unitarias CPU + Cola */}
            <g clipPath={`url(#${clipQueueId})`}>
              {Array.from(
                { length: Math.max(0, lastVisibleTick - firstVisibleTick + 1) },
                (_, k) => firstVisibleTick + k
              ).map((t) => {
                const cx = xToPx(t + 0.5);
                const colX = xToPx(t);
                const pillW = Math.min(Math.max(6, pxPerUnit * 0.82), 42);
                const tk = sim.ticks[t];
                const isEvaluated = t < currentTime && tk !== undefined;

                return (
                  <g key={`qc-${t}`}>
                    <line
                      x1={colX}
                      x2={colX}
                      y1={QUEUE_TOP_AXIS_H}
                      y2={queueSvgH - 4}
                      stroke={rowLineColor}
                      strokeWidth={1}
                    />

                    {isEvaluated && (
                      <>
                        {/* Celda CPU */}
                        {tk.id ? (
                          (() => {
                            const pal = getCpuProcessPalette(tk.colorIdx);
                            const fill = isDark ? pal.darkFill : pal.fill;
                            const stroke = isDark ? pal.darkStroke : pal.stroke;
                            return (
                              <g
                                onClick={() => onSeekTime(t + 1)}
                                className="cursor-pointer"
                              >
                                <rect
                                  x={cx - pillW / 2}
                                  y={QUEUE_TOP_AXIS_H + 3}
                                  width={pillW}
                                  height={QUEUE_ROW_H - 6}
                                  rx={4}
                                  fill={fill}
                                  stroke={stroke}
                                  strokeWidth={1.1}
                                >
                                  <title>{`t=${t}: En CPU ${tk.id} | Cola: ${tk.ready.length ? tk.ready.join(', ') : 'Vacía'}`}</title>
                                </rect>
                                {pillW >= 18 && (
                                  <text
                                    x={cx}
                                    y={QUEUE_TOP_AXIS_H + QUEUE_ROW_H * 0.5 + 0.5}
                                    textAnchor="middle"
                                    dominantBaseline="middle"
                                    fill={isDark ? '#F8FAFC' : '#0F172A'}
                                    fontSize={pillW < 24 ? 8.5 : 10}
                                    fontWeight={700}
                                    fontFamily="var(--font-mono)"
                                    pointerEvents="none"
                                  >
                                    {tk.id}
                                  </text>
                                )}
                              </g>
                            );
                          })()
                        ) : (
                          <text
                            x={cx}
                            y={QUEUE_TOP_AXIS_H + QUEUE_ROW_H * 0.5}
                            textAnchor="middle"
                            dominantBaseline="middle"
                            fill={mutedTextColor}
                            fontSize={11}
                            fontFamily="var(--font-mono)"
                          >
                            –
                          </text>
                        )}

                        {/* Procesos esperando en Cola */}
                        {(() => {
                          const hasOverflow = tk.ready.length > visibleQueueRows;
                          const shown = hasOverflow
                            ? tk.ready.slice(0, visibleQueueRows - 1)
                            : tk.ready.slice(0, visibleQueueRows);

                          return (
                            <>
                              {shown.map((pid, sIdx) => {
                                const rIdx = procRowMap.get(pid) ?? 0;
                                const pal = getCpuProcessPalette(rIdx);
                                const fill = isDark ? pal.darkFill : pal.fill;
                                const stroke = isDark ? pal.darkStroke : pal.stroke;
                                const ry = QUEUE_TOP_AXIS_H + (sIdx + 1) * QUEUE_ROW_H;
                                return (
                                  <g key={`q-${t}-${pid}-${sIdx}`}>
                                    <rect
                                      x={cx - pillW / 2}
                                      y={ry + 3}
                                      width={pillW}
                                      height={QUEUE_ROW_H - 6}
                                      rx={4}
                                      fill={fill}
                                      stroke={stroke}
                                      strokeWidth={0.9}
                                    >
                                      <title>{`t=${t}: ${pid} esperando en cola`}</title>
                                    </rect>
                                    {pillW >= 18 && (
                                      <text
                                        x={cx}
                                        y={ry + QUEUE_ROW_H * 0.5 + 0.5}
                                        textAnchor="middle"
                                        dominantBaseline="middle"
                                        fill={isDark ? '#F8FAFC' : '#0F172A'}
                                        fontSize={pillW < 24 ? 8 : 9}
                                        fontWeight={600}
                                        fontFamily="var(--font-mono)"
                                        pointerEvents="none"
                                      >
                                        {pid}
                                      </text>
                                    )}
                                  </g>
                                );
                              })}
                              {hasOverflow && (
                                <text
                                  x={cx}
                                  y={QUEUE_TOP_AXIS_H + visibleQueueRows * QUEUE_ROW_H + QUEUE_ROW_H * 0.5}
                                  textAnchor="middle"
                                  dominantBaseline="middle"
                                  fill={mutedTextColor}
                                  fontSize={9}
                                  fontWeight={700}
                                  fontFamily="var(--font-mono)"
                                >
                                  +{tk.ready.length - (visibleQueueRows - 1)}
                                  <title>{`En espera (t=${t}): ${tk.ready.join(', ')}`}</title>
                                </text>
                              )}
                            </>
                          );
                        })()}
                      </>
                    )}
                  </g>
                );
              })}
            </g>
          </svg>
        </div>

        {/* Scrollbar Horizontal sincronizado cuando hay zoom en X */}
        {isZoomedX && (
          <div className="flex items-center gap-2 no-print" style={{ paddingLeft: `${LEFT_AXIS_W}px`, paddingRight: `${RIGHT_PAD}px` }}>
            <input
              type="range"
              aria-label="Desplazamiento horizontal del eje de tiempo"
              min={0}
              max={Math.max(0.01, xMax - spanX)}
              step={0.1}
              value={view.x0}
              onChange={(e) => {
                const nextX0 = Number(e.target.value);
                setView((prev) => clampViewport({ ...prev, x0: nextX0, x1: nextX0 + spanX }));
              }}
              className="studio-range flex-1"
            />
          </div>
        )}
      </div>

      {/* Barra fija de leyenda */}
      <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 px-3 py-2 rounded-xl bg-subtle border border-hairline text-[11px] font-mono text-muted">
        <span><strong className="text-ink">#P</strong> = N.º de procesos</span>
        <span><strong className="text-ink">T.LL</strong> = Tiempo de Llegada</span>
        <span><strong className="text-ink">T.S.</strong> = Tiempo de Servicio</span>
        <span>
          <strong className="text-ink">T.F.</strong> (<strong style={{ color: plusColor }}>+</strong>) = Finalización
        </span>
        <span><strong className="text-ink">T.R.</strong> = T.F. − T.LL</span>
        <span><strong className="text-ink">T.E.</strong> = T.R. − T.S.</span>
        {algo === 'RR' && (
          <span><strong className="text-accent">q = {quantum}</strong> u.t.</span>
        )}
      </div>
    </div>
  );
}
