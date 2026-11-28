import { useRef } from "react";
import { scaleBand, scaleLinear } from "d3-scale";
import { m } from "motion/react";
import { inset, type Size } from "./core";
import { useEntrance } from "../anim/react";

/**
 * Goals per match as shares: scored above the axis, conceded below. Club bars in the club colour,
 * the league's share for the same bin as a grey bar marker.
 */
export function MirrorHist({
  size,
  labels,
  scored,
  conceded,
  leagueScored,
  leagueConceded,
  max,
}: {
  size: Size;
  labels: string[];
  scored: number[];
  conceded: number[];
  leagueScored: number[];
  leagueConceded: number[];
  /** Shared scale top, so home and away steps are comparable. */
  max: number;
}) {
  const box = inset(size, 26, 14, 26, 14);
  const x = scaleBand<string>().domain(labels).range([box.x0, box.x1]).paddingInner(0.22).paddingOuter(0.1);
  const mid = (box.y0 + box.y1) / 2;
  const h = scaleLinear().domain([0, max]).range([0, mid - box.y0 - 18]);
  const bw = x.bandwidth();
  const pct = (v: number) => `${Math.round(v * 100)}%`;

  const root = useRef<SVGGElement>(null);
  useEntrance(root, [{ sel: ".c-bar--club", how: "up" }, { sel: ".c-bar--club-soft", how: "down" }], false);

  return (
    <g className="mirror" ref={root}>
      <text x={box.x0} y={box.y0 - 10} className="c-axis-label">
        Goals scored ↑ (share of games)
      </text>
      <text x={box.x0} y={box.y1 + 18} className="c-axis-label">
        Goals let in ↓
      </text>
      {labels.map((lab, i) => {
        const x0 = x(lab) ?? 0;
        const s = scored[i] ?? 0;
        const c = conceded[i] ?? 0;
        const ls = leagueScored[i] ?? 0;
        const lc = leagueConceded[i] ?? 0;
        return (
          <g key={lab}>
            <m.rect initial={false} animate={{ y: mid - 9 - h(s), height: h(s) }} x={x0} width={bw} rx={3} className="c-bar c-bar--club" />
            <m.rect initial={false} animate={{ height: h(c) }} y={mid + 9} x={x0} width={bw} rx={3} className="c-bar c-bar--club-soft" />
            <m.line initial={false} animate={{ y1: mid - 9 - h(ls), y2: mid - 9 - h(ls) }} x1={x0 - 3} x2={x0 + bw + 3} className="c-mark c-mark--league" />
            <m.line initial={false} animate={{ y1: mid + 9 + h(lc), y2: mid + 9 + h(lc) }} x1={x0 - 3} x2={x0 + bw + 3} className="c-mark c-mark--league" />
            <m.text initial={false} animate={{ y: mid - 15 - Math.max(h(s), h(ls)) }} x={x0 + bw / 2} textAnchor="middle" className="c-val c-val--club c-val--sm">
              {s >= 0.005 ? pct(s) : ""}
            </m.text>
            <m.text initial={false} animate={{ y: mid + 22 + Math.max(h(c), h(lc)) }} x={x0 + bw / 2} textAnchor="middle" className="c-tick">
              {c >= 0.005 ? pct(c) : ""}
            </m.text>
            <text x={x0 + bw / 2} y={mid} dy="0.34em" textAnchor="middle" className="c-bin">
              {lab}
            </text>
          </g>
        );
      })}
    </g>
  );
}
