import { type PointerEvent as ReactPointerEvent, useRef, useState } from "react";
import { scaleLinear } from "d3-scale";
import { line } from "d3-shape";
import { AnimatePresence, m } from "motion/react";
import { inset, Tip, XAxis, YAxis, type Size } from "./core";
import { seasonTick, seasonTicks } from "../lib/season";
import { useEntrance } from "../anim/react";

export interface SeasonPoint {
  year: number;
  v: number | null;
  /** Short or curtailed season: drawn hollow. */
  hollow?: boolean;
  /** Extra emphasis, e.g. a first place. */
  ring?: boolean;
}

export interface SeasonSeries {
  key: string;
  kind: "club" | "club-alt" | "league" | "league-alt";
  points: SeasonPoint[];
  dots?: boolean;
}

export interface Callout {
  key: string;
  year: number;
  v: number;
  text: string;
  kind?: "club" | "league";
}

/**
 * Seasons on x (gaps where the club wasn't in the league), one or more series on y.
 * Lines break across missing seasons instead of joining them.
 */
export function SeasonChart({
  size,
  years,
  series,
  domain,
  invert = false,
  yTicks,
  yFormat,
  yLabel,
  refs = [],
  callouts = [],
  zero = false,
  tip,
}: {
  size: Size;
  years: [number, number];
  series: SeasonSeries[];
  domain: [number, number];
  invert?: boolean;
  yTicks: number[];
  yFormat: (v: number) => string;
  yLabel: string;
  refs?: { key: string; v: number; label: string }[];
  callouts?: Callout[];
  zero?: boolean;
  /** Hover details for a season (start year); enables a hover guide. */
  tip?: (year: number) => string[] | null;
}) {
  const [hover, setHover] = useState<{ year: number; py: number } | null>(null);
  const box = inset(size, 34, 20, 30, 46);
  const [first, last] = years;
  const pad = first === last ? 1 : 0.5;
  const x = scaleLinear().domain([first - pad, last + pad]).range([box.x0, box.x1]);
  const y = scaleLinear().domain(domain).range(invert ? [box.y0, box.y1] : [box.y1, box.y0]);
  const xt = seasonTicks(first, last, Math.max(2, Math.floor((box.x1 - box.x0) / 78)));

  const path = (pts: SeasonPoint[]) => {
    const byYear = new Map(pts.map((p) => [p.year, p.v]));
    const full = [];
    for (let yr = first; yr <= last; yr++) full.push({ year: yr, v: byYear.get(yr) ?? null });
    return (
      line<{ year: number; v: number | null }>()
        .defined((p) => p.v !== null)
        .x((p) => x(p.year))
        .y((p) => y(p.v ?? 0))(full) ?? ""
    );
  };

  // Hover with a mouse, tap or drag on a touch screen.
  const track = (e: ReactPointerEvent<SVGRectElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    const yr = Math.round(x.invert(box.x0 + e.clientX - r.left));
    setHover({ year: Math.min(last, Math.max(first, yr)), py: box.y0 + e.clientY - r.top });
  };

  const root = useRef<SVGGElement>(null);
  useEntrance(root, [{ sel: ".c-dot", how: "pop" }], true);

  return (
    <g className="seasonchart" ref={root}>
      <YAxis y={y} box={box} ticks={yTicks} format={yFormat} label={yLabel} zero={zero} />
      <XAxis x={x} box={box} ticks={xt} format={seasonTick} />
      {refs.map((r) => (
        <m.g key={r.key} initial={false} animate={{ y: y(r.v) }}>
          <line x1={box.x0} x2={box.x1} className="c-ref" />
          <text x={box.x1} dy="-0.5em" textAnchor="end" className="c-tick c-tick--league">
            {r.label}
          </text>
        </m.g>
      ))}
      <AnimatePresence initial={false}>
        {series.map((s) => {
          const cls = s.kind.startsWith("league") ? "league" : "club";
          const alt = s.kind.endsWith("-alt");
          return (
            <m.g key={s.key} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
              <m.path
                initial={false}
                animate={{ d: path(s.points) }}
                className={`c-line c-line--${cls}${alt ? " c-line--dash" : ""}`}
              />
              {s.dots !== false &&
                s.points.map((p) =>
                  p.v === null ? null : (
                    <m.circle
                      key={p.year}
                      initial={false}
                      animate={{ cx: x(p.year), cy: y(p.v) }}
                      r={p.ring ? 6 : 4.5}
                      className={`c-dot c-dot--${cls}${p.hollow || alt ? " c-dot--hollow" : ""}${p.ring ? " c-dot--ring" : ""}`}
                    />
                  ),
                )}
            </m.g>
          );
        })}
      </AnimatePresence>
      <AnimatePresence initial={false}>
        {callouts.map((c) => {
          const cx = x(c.year);
          const anchor = cx > (box.x0 + box.x1) / 2 ? "end" : "start";
          const above = invert ? y(c.v) - box.y0 > 30 : y(c.v) - box.y0 > 30;
          return (
            <m.g key={c.key} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
              <circle cx={cx} cy={y(c.v)} r={9} className={`c-halo c-halo--${c.kind ?? "club"}`} />
              <text
                x={cx + (anchor === "start" ? 10 : -10)}
                y={y(c.v) + (above ? -14 : 22)}
                textAnchor={anchor}
                className={`c-callout c-callout--${c.kind ?? "club"}`}
              >
                {c.text}
              </text>
            </m.g>
          );
        })}
      </AnimatePresence>
      {tip && (
        <>
          <rect
            x={box.x0}
            y={box.y0}
            width={box.x1 - box.x0}
            height={box.y1 - box.y0}
            fill="transparent"
            onPointerMove={track}
            onPointerDown={track}
            onPointerLeave={() => setHover(null)}
          />
          {hover &&
            (() => {
              const lines = tip(hover.year);
              if (!lines) return null;
              return (
                <g pointerEvents="none">
                  <line x1={x(hover.year)} x2={x(hover.year)} y1={box.y0} y2={box.y1} className="c-guide" />
                  <Tip x={x(hover.year)} y={hover.py} lines={lines} box={box} />
                </g>
              );
            })()}
        </>
      )}
    </g>
  );
}
