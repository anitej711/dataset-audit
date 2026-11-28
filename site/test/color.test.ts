import { describe, expect, it } from "vitest";
import {
  LEAGUE_GREY,
  NEUTRAL_ACCENT,
  TEXT_CONTRAST,
  accentFor,
  contrast,
  fromHsl,
  isAchromatic,
  luminance,
  minSurfaceContrast,
  parseHex,
  toHsl,
} from "../src/lib/color";
import { badgeSpec, PATTERNS } from "../src/lib/badge";

describe("WCAG maths", () => {
  it("matches reference values", () => {
    expect(luminance("#000000")).toBe(0);
    expect(luminance("#ffffff")).toBeCloseTo(1, 6);
    expect(contrast("#ffffff", "#000000")).toBeCloseTo(21, 6);
    expect(contrast("#777777", "#ffffff")).toBeCloseTo(4.48, 2); // the classic "just fails AA" grey
    expect(contrast("#abc", "#aabbcc")).toBe(1);
  });

  it("round-trips HSL", () => {
    for (const hex of ["#ef0107", "#1b458f", "#fff200", "#00a650", "#670e36", "#808080"]) {
      expect(fromHsl(toHsl(hex))).toBe(hex);
    }
  });

  it("rejects malformed colours", () => {
    expect(() => parseHex("red")).toThrow();
  });
});

describe("club accent", () => {
  const cases: [string, string, string, Partial<ReturnType<typeof accentFor>>][] = [
    ["Arsenal red is lightened, hue kept", "#EF0107", "#FFFFFF", { from: "primary", adjusted: true }],
    ["navy is lightened", "#1B458F", "#FFFFFF", { from: "primary", adjusted: true }],
    ["black primary falls back to a coloured secondary", "#000000", "#FFD100", { from: "secondary" }],
    ["white primary falls back to navy secondary", "#FFFFFF", "#263C7E", { from: "secondary", adjusted: true }],
    ["black & white uses the neutral", "#000000", "#FFFFFF", { from: "neutral", color: NEUTRAL_ACCENT }],
    ["bright yellow needs nothing", "#FFF200", "#000000", { from: "primary", adjusted: false }],
  ];
  it.each(cases)("%s", (_, p, s, want) => {
    const a = accentFor(p, s);
    expect(a).toMatchObject(want);
    expect(a.contrast).toBeGreaterThanOrEqual(TEXT_CONTRAST);
  });

  it("keeps the hue when lightening", () => {
    const [h0] = toHsl("#EF0107");
    const [h1] = toHsl(accentFor("#EF0107", "#FFFFFF").color);
    expect(Math.abs(h1 - h0)).toBeLessThan(3);
  });

  it("treats greys as achromatic", () => {
    expect(isAchromatic(LEAGUE_GREY)).toBe(true);
    expect(isAchromatic("#101010")).toBe(true);
    expect(isAchromatic("#EF0107")).toBe(false);
    expect(minSurfaceContrast(NEUTRAL_ACCENT)).toBeGreaterThan(TEXT_CONTRAST);
  });
});

describe("generated badge", () => {
  it("is deterministic per slug", () => {
    expect(badgeSpec("arsenal", "#EF0107", "#FFFFFF", "ARS")).toEqual(badgeSpec("arsenal", "#EF0107", "#FFFFFF", "ARS"));
  });

  it("uses every pattern across slugs", () => {
    const seen = new Set(Array.from({ length: 200 }, (_, i) => badgeSpec(`club-${i}`, "#EF0107", "#FFFFFF", "AB").pattern));
    expect(seen.size).toBe(PATTERNS.length);
  });

  it("falls back to white/near-black ink when the secondary doesn't read on the primary", () => {
    const s = badgeSpec("x", "#1B458F", "#C8102E", "XY");
    expect(contrast(s.ink, s.field)).toBeGreaterThanOrEqual(3);
    expect(["#ffffff", "#0b0d12"]).toContain(s.ink);
  });

  it("goes plain when both colours are the same", () => {
    expect(badgeSpec("anything", "#000000", "#000000", "AB").pattern).toBe("plain");
  });
});
