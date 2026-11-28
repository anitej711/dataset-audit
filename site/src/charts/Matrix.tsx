import { useRef } from "react";
import { inset, type Size } from "./core";
import { useEntrance } from "../anim/react";

/** Half-time state (rows) against full-time result (columns); each cell shows its count and share of the row. */
export function Matrix({
  size,
  rows,
  cols,
  counts,
}: {
  size: Size;
  rows: string[];
  cols: string[];
  counts: number[][];
}) {
  const box = inset(size, 40, 8, 8, size.width < 440 ? 80 : 110);
  const cw = (box.x1 - box.x0) / cols.length;
  const ch = Math.min(96, (box.y1 - box.y0) / rows.length);
  const top = box.y0 + (box.y1 - box.y0 - ch * rows.length) / 2;
  const root = useRef<SVGGElement>(null);
  useEntrance(root, [{ sel: ".c-cell", how: "pop" }], false);

  return (
    <g className="matrix" ref={root}>
      <text x={box.x0} y={top - 26} className="c-axis-label">
        How the game ended →
      </text>
      <text x={box.x0 - 10} y={top - 8} textAnchor="end" className="c-axis-label">
        At half-time ↓
      </text>
      {cols.map((c, j) => (
        <text key={c} x={box.x0 + cw * (j + 0.5)} y={top - 8} textAnchor="middle" className="c-col">
          {c}
        </text>
      ))}
      {rows.map((r, i) => {
        const row = counts[i] ?? [];
        const total = row.reduce((a, b) => a + b, 0);
        return (
          <g key={r}>
            <text x={box.x0 - 10} y={top + ch * (i + 0.5) - 6} textAnchor="end" className="c-rowlabel">
              {r}
            </text>
            <text x={box.x0 - 10} y={top + ch * (i + 0.5) + 12} textAnchor="end" className="c-tick">
              {total.toLocaleString("en-GB")} matches
            </text>
            {cols.map((c, j) => {
              const k = row[j] ?? 0;
              const share = total ? k / total : 0;
              return (
                <g key={c}>
                  <rect
                    x={box.x0 + cw * j + 3}
                    y={top + ch * i + 3}
                    width={cw - 6}
                    height={ch - 6}
                    rx={8}
                    className="c-cell"
                    style={{ fillOpacity: 0.08 + 0.8 * share }}
                  />
                  <text
                    x={box.x0 + cw * (j + 0.5)}
                    y={top + ch * (i + 0.5) - 4}
                    textAnchor="middle"
                    className={`c-cellval${share > 0.5 ? " c-cellval--on" : ""}`}
                  >
                    {total ? `${Math.round(share * 100)}%` : "–"}
                  </text>
                  <text
                    x={box.x0 + cw * (j + 0.5)}
                    y={top + ch * (i + 0.5) + 14}
                    textAnchor="middle"
                    className={`c-cellsub${share > 0.5 ? " c-cellval--on" : ""}`}
                  >
                    {k.toLocaleString("en-GB")}
                  </text>
                </g>
              );
            })}
          </g>
        );
      })}
    </g>
  );
}
