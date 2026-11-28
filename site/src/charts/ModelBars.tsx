import { useRef } from "react";
import { scaleBand, scaleLinear } from "d3-scale";
import { m } from "motion/react";
import type { Ch10 } from "../data/types";
import { inset, padDomain, YAxis, type Size } from "./core";
import { fmtSigned } from "../lib/format";
import { seasonTick, startYear } from "../lib/season";
import { useEntrance } from "../anim/react";

/**
 * "total": actual points (club colour) against the model's expected points (outline), per season.
 * "venue": actual minus expected, home (solid) and away (soft), around zero.
 */
export function ModelBars({ size, rows, mode }: { size: Size; rows: Ch10["by_season"]; mode: "total" | "venue" }) {
  const box = inset(size, 34, 12, 30, 46);
  const x = scaleBand<string>().domain(rows.map((r) => r.season)).range([box.x0, box.x1]).paddingInner(0.28).paddingOuter(0.15);
  const bw = x.bandwidth();

  const totals = rows.map((r) => ({ act: r.actual_home + r.actual_away, exp: r.expected_home + r.expected_away }));
  const diffs = rows.map((r) => ({ home: r.actual_home - r.expected_home, away: r.actual_away - r.expected_away }));

  const dom: [number, number] =
    mode === "total"
      ? [0, Math.max(10, ...totals.flatMap((t) => [t.act, t.exp])) * 1.12]
      : padDomain(diffs.flatMap((d) => [d.home, d.away]), [0], 0.15, 6);
  const y = scaleLinear().domain(dom).range([box.y1, box.y0]).nice();
  const y0 = y(Math.max(dom[0], 0));
  const bar = (v: number) => ({ y: Math.min(y(v), y(0)), height: Math.abs(y(v) - y(0)) });

  const root = useRef<SVGGElement>(null);
  useEntrance(root, [{ sel: ".c-bar", how: "up" }], false);

  return (
    <g className="modelbars" ref={root}>
      <YAxis
        y={y}
        box={box}
        ticks={y.ticks(5)}
        format={(v) => (mode === "total" ? String(v) : fmtSigned(v).replace(".00", ""))}
        label={mode === "total" ? "Points in the season" : "Points above (+) or below (−) what the model expected"}
        zero={mode === "venue"}
      />
      {rows.map((r, i) => {
        const x0 = x(r.season) ?? 0;
        const t = totals[i]!;
        const d = diffs[i]!;
        const total = mode === "total";
        return (
          <g key={r.season}>
            {/* total mode */}
            <m.rect
              initial={false}
              animate={total ? { y: y(t.exp), height: y0 - y(t.exp), opacity: 1 } : { y: y0, height: 0, opacity: 0 }}
              x={x0}
              width={bw}
              rx={3}
              className="c-bar c-bar--expected"
            />
            <m.rect
              initial={false}
              animate={total ? { y: y(t.act), height: y0 - y(t.act), opacity: 1 } : { y: y0, height: 0, opacity: 0 }}
              x={x0 + bw * 0.2}
              width={bw * 0.6}
              rx={3}
              className="c-bar c-bar--club"
            />
            <m.text
              initial={false}
              animate={{ y: y(Math.max(t.act, t.exp)) - 6, opacity: total && bw > 22 ? 1 : 0 }}
              x={x0 + bw / 2}
              textAnchor="middle"
              className="c-val c-val--club c-val--sm"
            >
              {t.act}
            </m.text>
            {/* venue mode */}
            <m.rect
              initial={false}
              animate={total ? { y: y(0), height: 0, opacity: 0 } : { ...bar(d.home), opacity: 1 }}
              x={x0}
              width={bw / 2 - 1}
              rx={2}
              className="c-bar c-bar--club"
            />
            <m.rect
              initial={false}
              animate={total ? { y: y(0), height: 0, opacity: 0 } : { ...bar(d.away), opacity: 1 }}
              x={x0 + bw / 2 + 1}
              width={bw / 2 - 1}
              rx={2}
              className="c-bar c-bar--club-soft"
            />
            <text x={x0 + bw / 2} y={box.y1 + 18} textAnchor="middle" className="c-tick">
              {bw > 30 ? seasonTick(startYear(r.season)) : `’${String((startYear(r.season) + 1) % 100).padStart(2, "0")}`}
            </text>
          </g>
        );
      })}
    </g>
  );
}
