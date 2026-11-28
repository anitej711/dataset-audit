// Checks the shell against the real data in public/data: every club gets a readable accent and badge,
// every route the pickers link to has a file, and the theme tokens pass contrast.
import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { LEAGUE_GREY, SURFACES, TEXT_CONTRAST, accentFor, contrast, isAchromatic, minSurfaceContrast } from "../src/lib/color";
import { badgeSpec } from "../src/lib/badge";
import { CHAPTER_KEYS, type ClubFile, type LeagueFile, type SiteIndex } from "../src/data/types";

const DATA = path.resolve(__dirname, "../public/data");
const read = <T>(p: string): T => JSON.parse(fs.readFileSync(path.join(DATA, p), "utf8")) as T;

const index = read<SiteIndex>("index.json");
const leagues = index.leagues.map((l) => ({ summary: l, file: read<LeagueFile>(`${l.slug}/league.json`) }));
const clubs = leagues.flatMap(({ summary, file }) => file.clubs.map((c) => ({ league: summary.slug, c })));

describe("data files behind the routes", () => {
  it("index lists the 11 leagues and each has a folder", () => {
    expect(index.schema_version).toBe(1);
    expect(index.leagues.map((l) => l.slug)).toEqual([
      "premier-league", "championship", "league-one", "league-two", "scottish-premiership",
      "bundesliga", "la-liga", "serie-a", "ligue-1", "eredivisie", "primeira-liga",
    ]);
    for (const l of index.leagues) expect(fs.existsSync(path.join(DATA, l.slug, "league.json"))).toBe(true);
  });

  it("index club counts match each league file", () => {
    for (const { summary, file } of leagues) {
      expect(file.clubs.length).toBe(summary.clubs);
      expect(file.clubs.filter((c) => c.in_current_season).length).toBe(summary.current_clubs);
    }
  });

  it("every club in a league file has a club file the router can load", () => {
    expect(clubs.length).toBe(585);
    for (const { league, c } of clubs) {
      expect(fs.existsSync(path.join(DATA, league, `${c.slug}.json`)), `${league}/${c.slug}`).toBe(true);
      expect(c.slug).toMatch(/^[a-z0-9]+(?:-[a-z0-9]+)*$/);
    }
  });

  it("club files match the shape the shell reads", () => {
    for (const { league, c } of clubs) {
      const d = read<ClubFile>(`${league}/${c.slug}.json`);
      expect(d.schema_version).toBe(1);
      expect(d.club.slug).toBe(c.slug);
      expect(d.league.slug).toBe(league);
      expect(["ok", "small_sample", "not_available"]).toContain(d.hero.status);
      for (const k of CHAPTER_KEYS) {
        expect(["ok", "small_sample", "not_available"], `${league}/${c.slug} ${k}`).toContain(d[k].status);
        if (d[k].status === "not_available") expect(typeof d[k].reason, `${league}/${c.slug} ${k} reason`).toBe("string");
      }
      if (d.hero.status !== "not_available") {
        expect(d.hero.home_edge).not.toBeNull();
        expect(d.hero.best_season).not.toBeNull();
      }
    }
  });
});

describe("club colours on the dark theme", () => {
  it(`every club accent is ≥ ${TEXT_CONTRAST}:1 on every surface and never the league grey`, () => {
    const failures: string[] = [];
    for (const { league, c } of clubs) {
      const a = accentFor(c.primary, c.secondary);
      if (a.contrast < TEXT_CONTRAST) failures.push(`${league}/${c.slug} ${a.color} ${a.contrast.toFixed(2)}`);
      // Distinct from the league grey: either it has a hue, or it is the near-white neutral (much lighter than the grey).
      const distinct = a.from === "neutral" ? contrast(a.color, LEAGUE_GREY) >= 2.5 : !isAchromatic(a.color);
      if (!distinct) failures.push(`${league}/${c.slug} ${a.color} reads as grey`);
    }
    expect(failures).toEqual([]);
  });

  it("every generated badge monogram is ≥ 3:1 on its shield", () => {
    for (const { c } of clubs) {
      const s = badgeSpec(c.slug, c.primary, c.secondary, c.monogram);
      expect(contrast(s.ink, s.field), c.slug).toBeGreaterThanOrEqual(3);
      expect(s.monogram.length).toBeGreaterThanOrEqual(2);
    }
  });
});

describe("theme tokens", () => {
  const css = fs.readFileSync(path.resolve(__dirname, "../src/styles/global.css"), "utf8");
  const token = (name: string) => {
    const m = new RegExp(`--${name}:\\s*(#[0-9a-fA-F]{6})`).exec(css);
    if (!m) throw new Error(`--${name} not found`);
    return m[1]!;
  };

  it("surfaces in CSS match the surfaces contrast is checked against", () => {
    expect([token("bg"), token("surface"), token("surface-2")]).toEqual([...SURFACES]);
    expect(token("league")).toBe(LEAGUE_GREY);
  });

  it.each(["text", "muted", "league", "accent", "warn", "danger"])("--%s text is ≥ 4.5:1 on every surface", (name) => {
    expect(minSurfaceContrast(token(name))).toBeGreaterThanOrEqual(TEXT_CONTRAST);
  });
});
