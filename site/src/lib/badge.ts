import { bestOn, contrast } from "./color";

/** Every pattern stays clear of the monogram zone (y ≈ 42–80) so the letters read at 40px. */
export const PATTERNS = ["plain", "chief", "base", "chevron", "pile", "ring", "canton"] as const;
export type Pattern = (typeof PATTERNS)[number];

/** Stable 32-bit FNV-1a hash, so a club always gets the same shield pattern. */
export function hash(s: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

export interface BadgeSpec {
  pattern: Pattern;
  field: string; // shield fill
  trim: string; // border + pattern
  ink: string; // monogram
  monogram: string;
  fontSize: number;
}

/**
 * Original generated shield: field in the primary colour, border and pattern in the secondary,
 * monogram in the secondary when it reads on the primary (≥ 3:1), else in white or near-black.
 */
export function badgeSpec(slug: string, primary: string, secondary: string, monogram: string): BadgeSpec {
  const sameish = contrast(primary, secondary) < 1.25;
  const pattern: Pattern = sameish ? "plain" : PATTERNS[hash(slug) % PATTERNS.length]!;
  const ink = contrast(secondary, primary) >= 3 ? secondary : bestOn(primary, ["#ffffff", "#0b0d12"]);
  const mono = monogram.slice(0, 3).toUpperCase();
  return { pattern, field: primary, trim: secondary, ink, monogram: mono, fontSize: mono.length <= 2 ? 38 : 30 };
}
