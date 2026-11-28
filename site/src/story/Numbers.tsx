import type { ReactNode } from "react";

/**
 * "The numbers": a collapsible table with every figure a chart draws, for keyboard and screen-reader users (chart
 * hovers are pointer-only) and for anyone who wants the exact values.
 */
export function Numbers({
  caption,
  head,
  rows,
  summary = "The numbers behind the chart",
}: {
  caption: string;
  head: string[];
  rows: ReactNode[][];
  summary?: string;
}) {
  return (
    <details className="season-table numbers">
      <summary>{summary}</summary>
      <div className="table-scroll" tabIndex={0} role="region" aria-label={caption}>
        <table>
          <caption className="sr-only">{caption}</caption>
          <thead>
            <tr>
              {head.map((h, i) => (
                <th key={i} scope="col" className={i === 0 ? "left" : undefined}>
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((r, i) => (
              <tr key={i}>
                {r.map((c, j) =>
                  j === 0 ? (
                    <th key={j} scope="row">
                      {c}
                    </th>
                  ) : (
                    <td key={j}>{c}</td>
                  ),
                )}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </details>
  );
}

/** "–" for missing values. */
export const or = (v: number | null | undefined, f: (n: number) => string) => (typeof v === "number" ? f(v) : "–");
