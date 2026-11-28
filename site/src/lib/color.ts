// Colour maths for club theming: WCAG 2.x relative luminance and contrast,
// plus the rule that turns a club's kit colours into a text-safe accent on the dark theme.

export type RGB = [number, number, number];

/** The theme surfaces an accent can sit on (keep in sync with --bg / --surface / --surface-2 in global.css). */
export const SURFACES = ["#0b0d12", "#12151c", "#181c25"] as const;
/** Minimum contrast for accent text (WCAG AA, normal text). */
export const TEXT_CONTRAST = 4.5;
/** League average is always this grey; the accent must never collapse into it. */
export const LEAGUE_GREY = "#8b919c";
/** Accent used when both kit colours are black/white/grey. */
export const NEUTRAL_ACCENT = "#eef0f4";

export function parseHex(hex: string): RGB {
  const m = /^#?([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(hex.trim());
  if (!m) throw new Error(`Not a hex colour: ${hex}`);
  let h = m[1]!;
  if (h.length === 3) h = [...h].map((c) => c + c).join("");
  return [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16)) as RGB;
}

export function toHex([r, g, b]: RGB): string {
  return "#" + [r, g, b].map((v) => Math.round(Math.min(255, Math.max(0, v))).toString(16).padStart(2, "0")).join("");
}

export function luminance(hex: string): number {
  const [r, g, b] = parseHex(hex).map((v) => {
    const c = v / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  }) as RGB;
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

export function contrast(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x) as [number, number];
  return (hi + 0.05) / (lo + 0.05);
}

/** Lowest contrast of a colour against every theme surface. */
export function minSurfaceContrast(hex: string): number {
  return Math.min(...SURFACES.map((s) => contrast(hex, s)));
}

type HSL = [number, number, number];

export function toHsl(hex: string): HSL {
  const [r, g, b] = parseHex(hex).map((v) => v / 255) as RGB;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const l = (max + min) / 2;
  if (max === min) return [0, 0, l];
  const d = max - min;
  const s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
  const h = max === r ? (g - b) / d + (g < b ? 6 : 0) : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return [h * 60, s, l];
}

export function fromHsl([h, s, l]: HSL): string {
  const k = (n: number) => (n + h / 30) % 12;
  const a = s * Math.min(l, 1 - l);
  const f = (n: number) => l - a * Math.max(-1, Math.min(k(n) - 3, Math.min(9 - k(n), 1)));
  return toHex([f(0) * 255, f(8) * 255, f(4) * 255]);
}

/** Black, white and greys (and near-black navies that read as black on screen) carry no hue to theme with. */
export function isAchromatic(hex: string): boolean {
  const [, s, l] = toHsl(hex);
  return s < 0.15 || l < 0.06 || l > 0.96;
}

export interface Accent {
  /** Text-safe accent: ≥ 4.5:1 against every dark surface. */
  color: string;
  /** Which kit colour it came from. */
  from: "primary" | "secondary" | "neutral";
  /** True if the kit colour had to be lightened to reach the contrast target. */
  adjusted: boolean;
  /** Worst-case contrast against the theme surfaces. */
  contrast: number;
}

/** Raise HSL lightness in small steps (hue and saturation kept) until the colour passes on every surface. */
export function lightenToContrast(hex: string, target = TEXT_CONTRAST): string {
  if (minSurfaceContrast(hex) >= target) return hex;
  const [h, s, l0] = toHsl(hex);
  for (let l = l0; l <= 1.0001; l += 0.01) {
    const c = fromHsl([h, s, Math.min(1, l)]);
    if (minSurfaceContrast(c) >= target) return c;
  }
  return NEUTRAL_ACCENT;
}

/**
 * Club accent on the dark theme:
 * 1. use the primary kit colour if it has a hue, otherwise the secondary if that has one;
 * 2. if both are black/white/grey, use a near-white neutral (never the league grey);
 * 3. lighten the chosen colour (same hue) until text in it is ≥ 4.5:1 on every surface.
 */
const accentCache = new Map<string, Accent>();

export function accentFor(primary: string, secondary: string): Accent {
  const key = `${primary}|${secondary}`;
  const hit = accentCache.get(key);
  if (hit) return hit;
  const out = computeAccent(primary, secondary);
  accentCache.set(key, out);
  return out;
}

function computeAccent(primary: string, secondary: string): Accent {
  let base: string;
  let from: Accent["from"];
  if (!isAchromatic(primary)) [base, from] = [primary, "primary"];
  else if (!isAchromatic(secondary)) [base, from] = [secondary, "secondary"];
  else [base, from] = [NEUTRAL_ACCENT, "neutral"];
  const color = lightenToContrast(base);
  return { color, from, adjusted: color.toLowerCase() !== base.toLowerCase(), contrast: minSurfaceContrast(color) };
}

/** Of the candidates, the one with the highest contrast against `bg`. */
export function bestOn(bg: string, candidates: string[]): string {
  return candidates.reduce((best, c) => (contrast(c, bg) > contrast(best, bg) ? c : best));
}

export function rgbTriplet(hex: string): string {
  return parseHex(hex).join(" ");
}

/** Rough perceptual distance between two colours ("redmean" weighted RGB; 0 to about 765). */
export function colourDistance(a: string, b: string): number {
  const [r1, g1, b1] = parseHex(a);
  const [r2, g2, b2] = parseHex(b);
  const rm = (r1 + r2) / 2;
  const dr = r1 - r2;
  const dg = g1 - g2;
  const db = b1 - b2;
  return Math.sqrt((2 + rm / 256) * dr * dr + 4 * dg * dg + (2 + (255 - rm) / 256) * db * db);
}

/** Minimum distance between the two clubs' colours on the comparison page. */
export const PAIR_MIN = 150;
/** Used for club B when neither of its kit colours is distinct from club A: sky, then amber (both text-safe). */
export const PAIR_FALLBACKS = ["#7dd3fc", "#fcd34d"] as const;

/**
 * Accents for two clubs shown side by side. Club A keeps its usual accent; club B uses its own accent, then its other
 * kit colour, then a fallback, whichever is first to be clearly different from A. (Every candidate is already distinct
 * from the league grey: accentFor never returns a grey, and the fallbacks are saturated.)
 */
export function pairAccents(
  a: { primary: string; secondary: string },
  b: { primary: string; secondary: string },
): { a: string; b: string; bFrom: "own" | "other-kit" | "fallback" } {
  const ca = accentFor(a.primary, a.secondary).color;
  const own = accentFor(b.primary, b.secondary).color;
  const other = accentFor(b.secondary, b.primary).color;
  const ok = (c: string) => colourDistance(c, ca) >= PAIR_MIN;
  if (ok(own)) return { a: ca, b: own, bFrom: "own" };
  if (ok(other)) return { a: ca, b: other, bFrom: "other-kit" };
  const fb = PAIR_FALLBACKS.find(ok) ?? PAIR_FALLBACKS[0];
  return { a: ca, b: fb, bFrom: "fallback" };
}
