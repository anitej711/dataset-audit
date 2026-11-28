// Plain-English wording for figures. Every phrase is a rounding of the number shown next to it, never a new claim.
import { against, type CiLike } from "./text";

const POINT_WORDS: [number, string][] = [
  [0.1, "about a tenth of a point"],
  [0.2, "about a fifth of a point"],
  [0.25, "about a quarter of a point"],
  [1 / 3, "about a third of a point"],
  [0.5, "about half a point"],
  [2 / 3, "about two-thirds of a point"],
  [0.75, "about three-quarters of a point"],
  [0.9, "nearly a point"],
  [1, "about a point"],
];

/**
 * 0.55 → "about half a point"; 1.34 → "about 1.3 points"; 0.02 → "almost nothing". Below one point the nearest
 * familiar fraction (never more than 1/12 of a point off); above, one decimal. Sign is ignored (the sentence says
 * which way).
 */
export function pointsWords(v: number): string {
  const a = Math.abs(v);
  if (a < 0.05) return "almost nothing";
  if (a >= 1.05) return `about ${a.toFixed(1)} points`;
  let best = POINT_WORDS[0]!;
  for (const w of POINT_WORDS) if (Math.abs(w[0] - a) < Math.abs(best[0] - a)) best = w;
  return best[1];
}

/** How a club figure compares with its league in plain words, using the club's 95% interval when it has one. */
export function vsLeaguePlain(ci: CiLike, league: number, theLeague: string): string {
  switch (against(ci, league)) {
    case "inside":
      return `about normal for ${theLeague}`;
    case "above":
      return `clearly more than is usual in ${theLeague}`;
    case "below":
      return `clearly less than is usual in ${theLeague}`;
    default:
      return `too few games to compare fairly with ${theLeague}`;
  }
}

/** Strength of a correlation in plain words. */
export function linkPlain(r: number): string {
  const a = Math.abs(r);
  if (a < 0.1) return "hardly at all";
  if (a < 0.3) return "only slightly";
  if (a < 0.5) return "moderately";
  return "strongly";
}

/** "about half a point better at home" / "about a third of a point better away" / "no better at home than away". */
export function edgeWords(e: number): string {
  if (e >= 0.05) return `${pointsWords(e)} better at home`;
  if (e <= -0.05) return `${pointsWords(e)} better away`;
  return "no better at home than away";
}

/** How big a gap between two shares is, in words (for win rates and the like). */
export function gapWords(d: number): string {
  const a = Math.abs(d);
  if (a < 0.05) return "almost no difference";
  if (a < 0.15) return "a small difference";
  if (a < 0.3) return "a clear difference";
  return "a big difference";
}

/** "more" / "fewer" / "about the same number of" for counts per game (5% tolerance). */
export function moreFewer(after: number, before: number): "more" | "fewer" | "about the same number of" {
  if (Math.abs(after - before) <= 0.05 * Math.max(Math.abs(before), 0.01)) return "about the same number of";
  return after > before ? "more" : "fewer";
}

export const pctPlain = (n: number) => `${Math.round(n * 100)}%`;
/** +12% / −8% / 0% from a fraction (0.12). */
export const signedPct = (n: number) => {
  const r = Math.round(n * 100);
  return `${r > 0 ? "+" : r < 0 ? "−" : ""}${Math.abs(r)}%`;
};
export const oneDp = (n: number) => n.toFixed(1);
export const whole = (n: number) => Math.round(n).toLocaleString("en-GB");
