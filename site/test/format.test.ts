import { describe, expect, it } from "vitest";
import { fmtSigned, ordinal, searchKey, seasonSpan, theLeague } from "../src/lib/format";

describe("formatting", () => {
  it("folds accents and punctuation for search", () => {
    expect(searchKey("Borussia Mönchengladbach")).toBe("borussia monchengladbach");
    expect(searchKey("Atlético Madrid")).toContain("atletico");
    expect(searchKey("Brighton & Hove Albion")).toBe("brighton hove albion");
  });

  it("uses the article only where English does", () => {
    expect(theLeague("Premier League")).toBe("the Premier League");
    expect(theLeague("Bundesliga")).toBe("the Bundesliga");
    expect(theLeague("La Liga")).toBe("La Liga");
    expect(theLeague("Serie A")).toBe("Serie A");
    expect(theLeague("Ligue 1")).toBe("Ligue 1");
  });

  it("formats ordinals, signs and season spans", () => {
    expect([1, 2, 3, 4, 11, 12, 13, 21, 22, 101, 111].map(ordinal)).toEqual([
      "1st", "2nd", "3rd", "4th", "11th", "12th", "13th", "21st", "22nd", "101st", "111th",
    ]);
    expect(fmtSigned(0.553)).toBe("+0.55");
    expect(fmtSigned(-0.12)).toBe("−0.12");
    expect(fmtSigned(0.001)).toBe("0.00");
    expect(seasonSpan("1993/94", "2025/26")).toBe("1993/94–2025/26");
    expect(seasonSpan("2006/07", "2006/07")).toBe("2006/07");
    expect(seasonSpan(undefined, undefined)).toBe("");
  });
});
