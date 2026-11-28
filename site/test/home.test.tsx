// Home page: the league-wide numbers it quotes, and that it renders (in its static, reduced-motion form).
import { describe, expect, it } from "vitest";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { renderToString } from "react-dom/server";
import type { LeagueFile, SiteIndex } from "../src/data/types";
import { summarise } from "../src/home/summary";
import HomePage from "../src/home/HomePage";

const DATA = join(__dirname, "..", "public", "data");
const index = JSON.parse(readFileSync(join(DATA, "index.json"), "utf8")) as SiteIndex;
const files = index.leagues.map((l) => JSON.parse(readFileSync(join(DATA, l.slug, "league.json"), "utf8")) as LeagueFile);
const clubs = index.leagues.reduce((s, l) => s + l.clubs, 0);

describe("home page numbers", () => {
  const s = summarise(files, clubs);

  it("adds up the games and clubs", () => {
    const games = files.flatMap((f) => f.season_baseline).reduce((n, r) => n + r.matches, 0);
    expect(s.matches).toBe(games);
    expect(s.clubs).toBe(clubs);
    expect(s.leagues).toBe(readdirSync(DATA, { withFileTypes: true }).filter((d) => d.isDirectory()).length);
  });

  it("weights home and away points per game by games played", () => {
    const rows = files.flatMap((f) => f.season_baseline);
    const n = rows.reduce((a, r) => a + r.matches, 0);
    expect(s.homePpg).toBeCloseTo(rows.reduce((a, r) => a + r.matches * r.home_ppg, 0) / n, 10);
    expect(s.gap).toBeCloseTo(s.homePpg - s.awayPpg, 12);
    expect(s.gap).toBeGreaterThan(0);
  });

  it("only calls 2020/21 the lowest season when it is", () => {
    const by = new Map<string, { n: number; g: number }>();
    for (const r of files.flatMap((f) => f.season_baseline)) {
      const v = by.get(r.season) ?? { n: 0, g: 0 };
      by.set(r.season, { n: v.n + r.matches, g: v.g + r.matches * r.pts_gap });
    }
    const gaps = [...by.entries()].map(([season, v]) => ({ season, gap: v.g / v.n }));
    const min = gaps.reduce((a, b) => (b.gap < a.gap ? b : a));
    expect(s.lowest.season).toBe(min.season);
    expect(s.gap2021).toBeCloseTo(gaps.find((g) => g.season === "2020/21")!.gap, 10);
  });

  it("names the leagues whose data starts later", () => {
    for (const name of s.lateStarters) {
      const f = files.find((x) => x.league.name === name)!;
      expect(f.season_baseline[0]!.season > s.firstSeason).toBe(true);
    }
    expect(files.filter((f) => f.season_baseline[0]!.season === s.firstSeason).length + s.lateStarters.length).toBe(files.length);
  });
});

describe("home page render", () => {
  it("renders the static version with the title and both scenes", () => {
    const html = renderToString(<HomePage />);
    expect(html).toContain("Football analytics");
    expect(html).toContain("home--static");
    expect(html).toContain("scene--pitch");
    expect(html).toContain("scene--balls");
    expect(html).not.toMatch(/NaN|undefined/);
  });
});

describe("ball drawings", () => {
  it("draws six balls from both makers with clean path data", async () => {
    const { BALLS } = await import("../src/home/balls");
    expect(BALLS).toHaveLength(6);
    expect(new Set(BALLS.map((b) => b.maker))).toEqual(new Set(["Adidas", "Nike"]));
    for (const b of BALLS) {
      expect(b.shapes.length, b.key).toBeGreaterThan(5);
      for (const s of b.shapes) expect(s.d, b.key).not.toMatch(/NaN|Infinity|undefined/);
    }
  });

  it("lists every ball in the static (reduced-motion) page", () => {
    const html = renderToString(<HomePage />);
    for (const name of ["Adidas Telstar", "Adidas Tango", "Nike Total 90 Aerow", "Adidas Jabulani", "Adidas Brazuca", "Nike Flight"]) {
      expect(html).toContain(name);
    }
    expect(html).not.toContain("kick me");
  });
});
