const int = new Intl.NumberFormat("en-GB");
const dec2 = new Intl.NumberFormat("en-GB", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

export const fmtInt = (n: number) => int.format(n);
export const fmt2 = (n: number) => dec2.format(n);
/** Signed, two decimals, with a real minus sign: +0.55 / −0.12 / 0.00 */
export const fmtSigned = (n: number) => {
  const s = dec2.format(Math.abs(n));
  return Math.abs(n) < 0.005 ? s : (n > 0 ? "+" : "−") + s;
};

export function ordinal(n: number): string {
  const rem100 = n % 100;
  if (rem100 >= 11 && rem100 <= 13) return `${n}th`;
  return `${n}${({ 1: "st", 2: "nd", 3: "rd" } as Record<number, string>)[n % 10] ?? "th"}`;
}

/** "1993/94–2025/26", or a single season. */
export function seasonSpan(first?: string, last?: string): string {
  if (!first) return "";
  return !last || first === last ? first : `${first}–${last}`;
}

export const plural = (n: number, one: string, many = `${one}s`) => `${fmtInt(n)} ${n === 1 ? one : many}`;

export function fmtDate(iso: string): string {
  const d = new Date(iso);
  return Number.isNaN(d.getTime())
    ? iso
    : d.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
}

/** Case- and accent-insensitive search key: "Mönchengladbach" → "monchengladbach". */
export const searchKey = (s: string) =>
  s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();

/** "the Premier League", but "La Liga", "Serie A", "Ligue 1" (no article in English usage). */
const NO_ARTICLE = new Set(["La Liga", "Serie A", "Ligue 1"]);
export const theLeague = (name: string) => (NO_ARTICLE.has(name) ? name : `the ${name}`);
