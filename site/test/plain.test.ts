// Plain-English wording must be a fair rounding of the number next to it, never a new claim.
import { describe, expect, it } from "vitest";
import { linkPlain, pointsWords, vsLeaguePlain } from "../src/story/plain";
import { GLOSSARY } from "../src/story/Term";

describe("plain wording", () => {
  it("rounds points to familiar fractions", () => {
    expect(pointsWords(0.55)).toBe("about half a point");
    expect(pointsWords(-0.5)).toBe("about half a point");
    expect(pointsWords(0.26)).toBe("about a quarter of a point");
    expect(pointsWords(0.33)).toBe("about a third of a point");
    expect(pointsWords(0.7)).toBe("about two-thirds of a point");
    expect(pointsWords(0.76)).toBe("about three-quarters of a point");
    expect(pointsWords(0.98)).toBe("about a point");
    expect(pointsWords(0.86)).toBe("nearly a point");
    expect(pointsWords(1.34)).toBe("about 1.3 points");
    expect(pointsWords(0.12)).toBe("about a tenth of a point");
    expect(pointsWords(0.02)).toBe("almost nothing");
    expect(pointsWords(2.6)).toBe("about 2.6 points");
  });

  it("never rounds by more than a twelfth of a point below one point", () => {
    const values: Record<string, number> = {
      "a tenth of a point": 0.1, "a fifth of a point": 0.2, "a quarter of a point": 0.25, "a third of a point": 1 / 3,
      "half a point": 0.5, "two-thirds of a point": 2 / 3, "three-quarters of a point": 0.75, "nearly a point": 0.9,
      "a point": 1,
    };
    for (let v = 0.05; v < 1.05; v += 0.005) {
      const said = values[pointsWords(v).replace(/^about /, "")]!;
      expect(Math.abs(said - v), `${v} → ${pointsWords(v)}`).toBeLessThanOrEqual(0.0834);
    }
  });

  it("compares with the league only as far as the interval allows", () => {
    expect(vsLeaguePlain([0.43, 0.69], 0.5, "the Premier League")).toBe("about normal for the Premier League");
    expect(vsLeaguePlain([0.6, 0.9], 0.5, "La Liga")).toBe("clearly more than is usual in La Liga");
    expect(vsLeaguePlain([0.1, 0.3], 0.5, "La Liga")).toBe("clearly less than is usual in La Liga");
    expect(vsLeaguePlain(null, 0.5, "La Liga")).toBe("too few games to compare fairly with La Liga");
  });

  it("describes link strength", () => {
    expect([0.07, -0.2, 0.4, 0.8].map(linkPlain)).toEqual(["hardly at all", "only slightly", "moderately", "strongly"]);
  });

  it("has a definition for every term", () => {
    for (const [k, v] of Object.entries(GLOSSARY)) expect(v.length, k).toBeGreaterThan(30);
  });
});
