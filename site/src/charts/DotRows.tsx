import { useRef } from "react";
import { scaleLinear } from "d3-scale";
import { AnimatePresence, m } from "motion/react";
import { fitLabel, inset, XAxis, type Size } from "./core";
import { useEntrance } from "../anim/react";

export type MarkStyle = "club" | "club-hollow" | "league" | "league-hollow";

export interface Mark {
  key: string;
  v: number | null;
  ci?: readonly [number, number] | null;
  style: MarkStyle;
}

export interface DotRow {
  key: string;
  label: string;
  marks: Mark[];
  /** Draw a bar between the lowest and highest mark (a dumbbell). */
  connect?: boolean;
}

/**
 * Rows of dots on one shared axis: dumbbells (home vs away), or club-with-interval against the league.
 * Rows enter and leave with a fade, so steps can add or swap rows.
 */
export function DotRows({
  size,
  rows,
  domain,
  ticks,
  format,
  tickFormat = format,
  axisLabel,
  refs = [],
}: {
  size: Size;
  rows: DotRow[];
  domain: [number, number];
  ticks: number[];
  format: (v: number) => string;
  tickFormat?: (v: number) => string;
  axisLabel?: string;
  refs?: { key: string; v: number; label: string }[];
}) {
  const box = inset(size, 18, 40, 44, 40);
  const x = scaleLinear().domain(domain).range([box.x0, box.x1]).clamp(true);
  const rowH = Math.min(78, (box.y1 - box.y0) / Math.max(1, rows.length));
  const top = box.y0 + (box.y1 - box.y0 - rowH * rows.length) / 2;
  const rowY = (i: number) => top + rowH * i + rowH * 0.62;

  const root = useRef<SVGGElement>(null);
  useEntrance(root, [{ sel: ".c-dot", how: "pop" }, { sel: ".c-ci, .c-conn", how: "right" }], false);

  return (
    <g className="dotrows" ref={root}>
      <XAxis x={x} box={box} ticks={ticks} format={tickFormat} label={axisLabel} />
      {refs.map((r) => (
        <m.g key={r.key} initial={false} animate={{ x: x(r.v) }}>
          <line y1={box.y0} y2={box.y1} className="c-ref" />
          <text y={box.y0 - 4} textAnchor="middle" className="c-tick">
            {r.label}
          </text>
        </m.g>
      ))}
      <AnimatePresence initial={false}>
        {rows.map((row, i) => {
          const vals = row.marks.filter((mk) => mk.v !== null) as (Mark & { v: number })[];
          const sorted = [...vals].sort((a, b) => a.v - b.v);
          const lo = sorted[0];
          const hi = sorted.at(-1);
          const edgeOf = (mk: Mark & { v: number }, side: "lo" | "hi") =>
            x(mk.ci ? (side === "lo" ? Math.min(mk.ci[0], mk.v) : Math.max(mk.ci[1], mk.v)) : mk.v);
          return (
            <m.g key={row.key} initial={{ opacity: 0, y: rowY(i) }} animate={{ opacity: 1, y: rowY(i) }} exit={{ opacity: 0 }}>
              <text x={box.x0} y={-17} className="c-rowlabel">
                <title>{row.label}</title>
                {fitLabel(row.label, box.x1 - box.x0 + 30)}
              </text>
              <line x1={box.x0} x2={box.x1} className="c-track" />
              {row.connect && lo && hi && (
                <m.line initial={false} animate={{ x1: x(lo.v), x2: x(hi.v) }} className={`c-conn c-conn--${lo.style.startsWith("league") ? "league" : "club"}`} />
              )}
              {row.marks.map((mk) =>
                mk.ci ? (
                  <m.g key={`${mk.key}-ci`} initial={false} animate={{ opacity: mk.v === null ? 0 : 1 }}>
                    <m.line initial={false} animate={{ x1: x(mk.ci[0]), x2: x(mk.ci[1]) }} className={`c-ci c-ci--${mk.style.startsWith("league") ? "league" : "club"}`} />
                  </m.g>
                ) : null,
              )}
              {row.marks.map((mk) => (
                <m.circle
                  key={mk.key}
                  initial={false}
                  animate={{ cx: x(mk.v ?? domain[0]), opacity: mk.v === null ? 0 : 1 }}
                  r={mk.style.startsWith("league") ? 6 : 7}
                  className={`c-dot c-dot--${mk.style.replace("-hollow", "")}${mk.style.endsWith("hollow") ? " c-dot--hollow" : ""}`}
                />
              ))}
              {lo && hi && sorted.length > 1 && (
                <m.text
                  initial={false}
                  animate={{ x: edgeOf(lo, "lo") - 11 }}
                  dy="0.32em"
                  textAnchor="end"
                  className={`c-val c-val--${lo.style.startsWith("league") ? "league" : "club"}`}
                >
                  {format(lo.v)}
                </m.text>
              )}
              {hi && (
                <m.text initial={false} animate={{ x: edgeOf(hi, "hi") + 11 }} dy="0.32em" className={`c-val c-val--${hi.style.startsWith("league") ? "league" : "club"}`}>
                  {format(hi.v)}
                </m.text>
              )}
            </m.g>
          );
        })}
      </AnimatePresence>
    </g>
  );
}
