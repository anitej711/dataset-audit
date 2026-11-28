import { useRef } from "react";
import { scaleLinear } from "d3-scale";
import { AnimatePresence, m } from "motion/react";
import { fitLabel, inset, type Size } from "./core";
import { useEntrance } from "../anim/react";

export interface StackPart {
  key: "W" | "D" | "L";
  v: number;
}

export interface StackRow {
  key: string;
  label: string;
  /** Right-aligned note on the label line, e.g. "598 matches". */
  note?: string;
  kind: "club" | "league" | "model";
  parts: StackPart[];
}

/** 100% bars split into won / drawn / lost. Club rows use the club colour, league rows grey. */
export function StackRows({ size, rows }: { size: Size; rows: StackRow[] }) {
  const box = inset(size, 12, 14, 12, 14);
  const x = scaleLinear().domain([0, 1]).range([box.x0, box.x1]);
  const rowH = Math.min(84, (box.y1 - box.y0) / Math.max(1, rows.length));
  const barH = Math.min(30, rowH * 0.42);
  const narrow = size.width < 460;
  const top = box.y0 + (box.y1 - box.y0 - rowH * rows.length) / 2;

  const root = useRef<SVGGElement>(null);
  useEntrance(root, [{ sel: ".c-seg", how: "right" }], false);

  return (
    <g className="stackrows" ref={root}>
      <AnimatePresence initial={false}>
        {rows.map((row, i) => {
          const total = row.parts.reduce((s, p) => s + p.v, 0) || 1;
          let acc = 0;
          const ry = top + rowH * i + rowH * 0.42;
          return (
            <m.g key={row.key} initial={{ opacity: 0, y: ry }} animate={{ opacity: 1, y: ry }} exit={{ opacity: 0 }}>
              <text x={box.x0} y={-10} className="c-rowlabel">
                <title>{row.label}</title>
                {fitLabel(row.label, (narrow ? box.x1 - box.x0 : box.x1 - box.x0 - 90))}
              </text>
              {row.note && (
                // beside the label when there's room; under the bar on narrow screens so they don't collide
                <text x={box.x1} y={narrow ? barH + 14 : -10} textAnchor="end" className="c-tick">
                  {row.note}
                </text>
              )}
              {row.parts.map((p) => {
                const share = p.v / total;
                const x0 = x(acc);
                acc += share;
                const w = Math.max(0, x(acc) - x0 - 2);
                return (
                  <g key={p.key}>
                    <m.rect
                      initial={false}
                      animate={{ x: x0, width: w }}
                      y={0}
                      height={barH}
                      rx={4}
                      className={`c-seg c-seg--${row.kind} c-seg--${p.key}`}
                    />
                    <m.text
                      initial={false}
                      animate={{ x: x0 + w / 2, opacity: w > 34 ? 1 : 0 }}
                      y={barH / 2}
                      dy="0.34em"
                      textAnchor="middle"
                      className={`c-segval c-segval--${row.kind} c-segval--${p.key}`}
                    >
                      {Math.round(share * 100)}%
                    </m.text>
                  </g>
                );
              })}
            </m.g>
          );
        })}
      </AnimatePresence>
    </g>
  );
}
