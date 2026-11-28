/** "1993/94" → 1993 */
export const startYear = (season: string) => Number.parseInt(season.slice(0, 4), 10);

/** 1993 → "1993/94", 1999 → "1999/00" */
export const seasonLabel = (year: number) => `${year}/${String((year + 1) % 100).padStart(2, "0")}`;

/** Tick label: 1993 → "93/94" */
export const seasonTick = (year: number) => `${String(year % 100).padStart(2, "0")}/${String((year + 1) % 100).padStart(2, "0")}`;

/** About `want` evenly spaced season ticks within [first, last], always including the ends when they fit. */
export function seasonTicks(first: number, last: number, want: number): number[] {
  const span = last - first;
  if (span <= 0) return [first];
  const step = Math.max(1, Math.ceil(span / Math.max(1, want - 1)));
  const out: number[] = [];
  for (let y = first; y <= last; y += step) out.push(y);
  if (out.at(-1) !== last && last - (out.at(-1) ?? first) >= step / 2) out.push(last);
  else if (out.at(-1) !== last) out[out.length - 1] = last;
  return out;
}
