import { useRef } from "react";
import { scaleLinear } from "d3-scale";
import { m } from "motion/react";
import { inset, padDomain, spreadSome, type Size } from "./core";
import { useEntrance } from "../anim/react";

export type SlopeKind = "club" | "club-alt" | "league";

export interface SlopeSeries {
  key: string;
  kind: SlopeKind;
  a: number | null;
  b: number | null;
  show: boolean;
}

/** Two-column before/after chart. Values are labelled at both ends, so there is no y axis. */
export function SlopeChart({
  size,
  left,
  right,
  series,
  format,
  unit,
  include = [],
}: {
  size: Size;
  left: string;
  right: string;
  series: SlopeSeries[];
  format: (v: number) => string;
  unit: string;
  include?: number[];
}) {
  const box = inset(size, 58, 12, 20, 12);
  const w = box.x1 - box.x0;
  const xa = box.x0 + w * 0.26;
  const xb = box.x0 + w * 0.74;
  const shown = series.filter((s) => s.show);
  const y = scaleLinear()
    .domain(padDomain(shown.flatMap((s) => [s.a, s.b]), include, 0.12, 0.3))
    .range([box.y1, box.y0]);
  const [lo, hi] = y.domain() as [number, number];
  const showZero = lo < 0 && hi > 0;

  const pos = (v: number | null) => (v === null ? (box.y0 + box.y1) / 2 : y(v));
  const labA = spreadSome(series.map((s) => (s.show ? pos(s.a) : null)), 18, box.y0, box.y1);
  const labB = spreadSome(series.map((s) => (s.show ? pos(s.b) : null)), 18, box.y0, box.y1);

  const root = useRef<SVGGElement>(null);
  useEntrance(root, [{ sel: ".c-dot", how: "pop" }], true);

  return (
    <g className="slope" ref={root}>
      <text x={box.x0} y={16} className="c-axis-label">
        {unit}
      </text>
      <text x={xa} y={box.y0 - 22} textAnchor="middle" className="c-col">
        {left}
      </text>
      <text x={xb} y={box.y0 - 22} textAnchor="middle" className="c-col">
        {right}
      </text>
      <line x1={xa} x2={xa} y1={box.y0 - 8} y2={box.y1} className="c-grid" />
      <line x1={xb} x2={xb} y1={box.y0 - 8} y2={box.y1} className="c-grid" />
      {showZero && (
        <m.g initial={false} animate={{ y: y(0) }}>
          <line x1={box.x0 + 14} x2={box.x1} className="c-zero" />
          <text x={box.x0} dy="0.32em" className="c-tick">
            0
          </text>
        </m.g>
      )}
      {series.map((s, i) => {
        const ok = s.show && s.a !== null && s.b !== null;
        const cls = s.kind === "league" ? "league" : "club";
        return (
          <m.g key={s.key} initial={false} animate={{ opacity: ok ? 1 : 0 }}>
            <m.line
              initial={false}
              animate={{ x1: xa, x2: xb, y1: pos(s.a), y2: pos(s.b) }}
              className={`c-line c-line--${cls}${s.kind === "club-alt" ? " c-line--dash" : ""}`}
            />
            <m.circle initial={false} animate={{ cx: xa, cy: pos(s.a) }} r={6} className={`c-dot c-dot--${cls}${s.kind === "club-alt" ? " c-dot--hollow" : ""}`} />
            <m.circle initial={false} animate={{ cx: xb, cy: pos(s.b) }} r={6} className={`c-dot c-dot--${cls}${s.kind === "club-alt" ? " c-dot--hollow" : ""}`} />
            <m.text initial={false} animate={{ x: xa - 14, y: labA[i] }} dy="0.32em" textAnchor="end" className={`c-val c-val--${cls}`}>
              {s.a !== null ? format(s.a) : ""}
            </m.text>
            <m.text initial={false} animate={{ x: xb + 14, y: labB[i] }} dy="0.32em" className={`c-val c-val--${cls}`}>
              {s.b !== null ? format(s.b) : ""}
            </m.text>
          </m.g>
        );
      })}
    </g>
  );
}
