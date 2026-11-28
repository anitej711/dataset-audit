// Small helpers for the chapter copy. Club figures render in the club colour, league figures in grey —
// the same encoding as the charts.
import type { ReactNode } from "react";
import { fmt2, fmtSigned } from "../lib/format";

export const C = ({ children }: { children: ReactNode }) => <strong className="v-club">{children}</strong>;
export const L = ({ children }: { children: ReactNode }) => <strong className="v-league">{children}</strong>;

const dec1 = new Intl.NumberFormat("en-GB", { minimumFractionDigits: 1, maximumFractionDigits: 1 });
export const fmt1 = (n: number) => dec1.format(n);
/** 0.4247 → "42%" */
export const pct = (n: number) => `${Math.round(n * 100)}%`;
/** Percentage points between two shares, signed: 0.61 − 0.54 → "+7 points" */
export const ppts = (a: number, b: number) => {
  const d = Math.round((a - b) * 100);
  return `${d > 0 ? "+" : d < 0 ? "−" : ""}${Math.abs(d)} point${Math.abs(d) === 1 ? "" : "s"}`;
};

export type CiLike = readonly [number | null, number | null] | null | undefined;
export const hasCi = (ci: CiLike): ci is readonly [number, number] =>
  !!ci && typeof ci[0] === "number" && typeof ci[1] === "number";

/** "95% interval +0.43 to +0.69" or "" */
export function ciText(ci: CiLike, f: (n: number) => string = fmtSigned): string {
  return hasCi(ci) ? `95% interval ${f(ci[0])} to ${f(ci[1])}` : "";
}

/** Where a reference value sits against a club's 95% interval. */
export function against(ci: CiLike, ref: number): "above" | "below" | "inside" | "unknown" {
  if (!hasCi(ci)) return "unknown";
  if (ref < ci[0]) return "above"; // club interval entirely above the reference
  if (ref > ci[1]) return "below";
  return "inside";
}

/** Plain-English verdict of a club figure against the league's, using the club's interval when there is one. */
export function verdict(ci: CiLike, league: number, bigger = "bigger", smaller = "smaller"): string {
  switch (against(ci, league)) {
    case "above":
      return `clearly ${bigger} than the league's`;
    case "below":
      return `clearly ${smaller} than the league's`;
    case "inside":
      return "not clearly different from the league's: the interval includes it";
    default:
      return "with too few matches for an interval";
  }
}

export { fmt2, fmtSigned };
