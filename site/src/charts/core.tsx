// Shared chart plumbing: measured SVG frame, axes, legend, label spacing. Charts are React SVG; D3 only does maths.
import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { m } from "motion/react";
import type { ScaleLinear } from "d3-scale";

export interface Size {
  width: number;
  height: number;
}

export interface Box {
  x0: number;
  x1: number;
  y0: number;
  y1: number;
}

export const inset = (s: Size, top: number, right: number, bottom: number, left: number): Box => ({
  x0: left,
  x1: Math.max(left + 10, s.width - right),
  y0: top,
  y1: Math.max(top + 10, s.height - bottom),
});

export function useSize<T extends HTMLElement>() {
  const ref = useRef<T>(null);
  const [size, setSize] = useState<Size>({ width: 0, height: 0 });
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const ro = new ResizeObserver(([entry]) => {
      if (!entry) return;
      const width = Math.round(entry.contentRect.width);
      const height = Math.round(entry.contentRect.height);
      setSize((s) => (s.width === width && s.height === height ? s : { width, height }));
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  return [ref, size] as const;
}

/**
 * Test hook: with a size here, charts draw at that size without measuring, and scroll stories draw every step.
 * The test/story-*.test.tsx sweeps use it to render every chart state of every club on the server.
 */
export const StaticRender = createContext<Size | null>(null);

/** Fills its parent; draws once the size is known. */
export function ChartBox({ label, children }: { label: string; children: (s: Size) => ReactNode }) {
  const [ref, measured] = useSize<HTMLDivElement>();
  const fixed = useContext(StaticRender);
  const size = fixed ?? measured;
  return (
    <div ref={ref} className="chartbox">
      {size.width > 0 && size.height > 0 && (
        <svg className="chart" width={size.width} height={size.height} role="img" aria-label={label}>
          {children(size)}
        </svg>
      )}
    </div>
  );
}

/** Horizontal gridlines with labels on the left. */
export function YAxis({
  y,
  box,
  ticks,
  format,
  label,
  zero = false,
}: {
  y: ScaleLinear<number, number>;
  box: Box;
  ticks: number[];
  format: (v: number) => string;
  label?: string;
  zero?: boolean;
}) {
  return (
    <g>
      {ticks.map((t) => (
        <m.g key={t} initial={false} animate={{ y: y(t) }}>
          <line x1={box.x0} x2={box.x1} className={zero && t === 0 ? "c-zero" : "c-grid"} />
          <text x={box.x0 - 8} dy="0.32em" textAnchor="end" className="c-tick">
            {format(t)}
          </text>
        </m.g>
      ))}
      {label && (
        <text x={box.x0} y={box.y0 - 12} className="c-axis-label">
          {label}
        </text>
      )}
    </g>
  );
}

/** Vertical gridlines with labels underneath. */
export function XAxis({
  x,
  box,
  ticks,
  format,
  label,
}: {
  x: ScaleLinear<number, number>;
  box: Box;
  ticks: number[];
  format: (v: number) => string;
  label?: string;
}) {
  return (
    <g>
      {ticks.map((t) => (
        <m.g key={t} initial={false} animate={{ x: x(t) }}>
          <line y1={box.y0} y2={box.y1} className="c-grid" />
          <text y={box.y1 + 18} textAnchor="middle" className="c-tick">
            {format(t)}
          </text>
        </m.g>
      ))}
      {label && (
        <text x={box.x1} y={box.y1 + 36} textAnchor="end" className="c-axis-label">
          {label}
        </text>
      )}
    </g>
  );
}

/** Padded domain around values (optionally always including some values, e.g. 0). */
export function padDomain(values: (number | null | undefined)[], include: number[] = [], padFrac = 0.12, minSpan = 0.2): [number, number] {
  const v = [...values.filter((x): x is number => typeof x === "number" && Number.isFinite(x)), ...include];
  if (v.length === 0) return [0, 1];
  let lo = Math.min(...v);
  let hi = Math.max(...v);
  if (hi - lo < minSpan) {
    const mid = (hi + lo) / 2;
    lo = mid - minSpan / 2;
    hi = mid + minSpan / 2;
  }
  const pad = (hi - lo) * padFrac;
  return [lo - pad, hi + pad];
}

/**
 * Push label positions apart so none are closer than `gap`, keeping their order and staying within [lo, hi].
 * Used for end labels on slope and line charts.
 */
export function spread(ys: number[], gap: number, lo = -Infinity, hi = Infinity): number[] {
  const order = ys.map((y, i) => ({ y, i })).sort((a, b) => a.y - b.y);
  const out = order.map((o) => o.y);
  for (let k = 1; k < out.length; k++) out[k] = Math.max(out[k]!, out[k - 1]! + gap);
  const over = (out.at(-1) ?? 0) - hi;
  if (over > 0) for (let k = 0; k < out.length; k++) out[k] = out[k]! - over;
  for (let k = out.length - 2; k >= 0; k--) out[k] = Math.min(out[k]!, out[k + 1]! - gap);
  if (out.length && out[0]! < lo) {
    const under = lo - out[0]!;
    for (let k = 0; k < out.length; k++) out[k] = out[k]! + under;
  }
  const res = new Array<number>(ys.length);
  order.forEach((o, k) => (res[o.i] = out[k]!));
  return res;
}

/** Shorten a label to fit `width` px (about 6.7 px per character at the row-label size), ending in "…". */
export function fitLabel(label: string, width: number): string {
  const max = Math.max(8, Math.floor(width / 6.7));
  return label.length <= max ? label : `${label.slice(0, max - 1).trimEnd()}…`;
}

/** `spread` over the entries that are not null; null entries come back unchanged (as 0). */
export function spreadSome(ys: (number | null)[], gap: number, lo = -Infinity, hi = Infinity): number[] {
  const idx = ys.map((y, i) => (y === null ? -1 : i)).filter((i) => i >= 0);
  const placed = spread(idx.map((i) => ys[i]!), gap, lo, hi);
  const out = ys.map(() => 0);
  idx.forEach((i, k) => (out[i] = placed[k]!));
  return out;
}

/** A small tooltip drawn inside the SVG, kept within the chart box. */
export function Tip({ x, y, lines, box }: { x: number; y: number; lines: string[]; box: Box }) {
  const w = Math.max(...lines.map((l) => l.length)) * 6.6 + 20;
  const h = lines.length * 17 + 12;
  const left = x + 14 + w > box.x1 ? x - 14 - w : x + 14;
  const top = Math.min(Math.max(box.y0, y - h / 2), box.y1 - h);
  return (
    <g className="c-tip" pointerEvents="none">
      <rect x={left} y={top} width={w} height={h} rx={7} />
      {lines.map((l, i) => (
        <text key={i} x={left + 10} y={top + 20 + i * 17} className={i === 0 ? "c-tip__h" : undefined}>
          {l}
        </text>
      ))}
    </g>
  );
}

export type SwatchKind = "club" | "club-hollow" | "club-dash" | "league" | "league-hollow" | "league-dash" | "band" | "neutral";

export function Legend({ items }: { items: { kind: SwatchKind; label: ReactNode }[] }) {
  return (
    <ul className="legend">
      {items.map((it, i) => (
        <li key={i}>
          <span className={`sw sw--${it.kind}`} aria-hidden="true" />
          {it.label}
        </li>
      ))}
    </ul>
  );
}
