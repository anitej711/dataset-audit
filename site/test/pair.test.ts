import { describe, expect, it } from "vitest";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import type { LeagueFile } from "../src/data/types";
import { accentFor, colourDistance, LEAGUE_GREY, minSurfaceContrast, PAIR_FALLBACKS, PAIR_MIN, pairAccents, TEXT_CONTRAST } from "../src/lib/color";

const DATA = join(__dirname, "..", "public", "data");
const clubs = readdirSync(DATA, { withFileTypes: true })
  .filter((d) => d.isDirectory())
  .flatMap((d) => (JSON.parse(readFileSync(join(DATA, d.name, "league.json"), "utf8")) as LeagueFile).clubs);

describe("two clubs side by side (comparison page)", () => {
  it("fallback colours are text-safe", () => {
    for (const c of PAIR_FALLBACKS) expect(minSurfaceContrast(c)).toBeGreaterThanOrEqual(TEXT_CONTRAST);
  });

  it("every pair of clubs gets two distinct, text-safe colours that are never grey", () => {
    let pairs = 0;
    const bad: string[] = [];
    for (const a of clubs)
      for (const b of clubs) {
        const p = pairAccents(a, b);
        pairs++;
        const own = [accentFor(b.primary, b.secondary).color, accentFor(b.secondary, b.primary).color];
        const fromClubOrFallback = own.includes(p.b) || (PAIR_FALLBACKS as readonly string[]).includes(p.b);
        if (colourDistance(p.a, p.b) < PAIR_MIN || minSurfaceContrast(p.b) < TEXT_CONTRAST || !fromClubOrFallback || p.b === LEAGUE_GREY)
          bad.push(`${a.name} / ${b.name}`);
      }
    expect(bad.slice(0, 10)).toEqual([]);
    expect(pairs).toBe(clubs.length ** 2);
  }, 60_000);

  it("keeps each club's own colour when they already differ", () => {
    const ars = clubs.find((c) => c.name === "Arsenal")!;
    const che = clubs.find((c) => c.name === "Chelsea")!;
    const liv = clubs.find((c) => c.name === "Liverpool")!;
    expect(pairAccents(ars, che).bFrom).toBe("own");
    expect(pairAccents(ars, liv).bFrom).not.toBe("own"); // red v red
  });
});
