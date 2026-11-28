// League cards, flags and the crest / league-logo folder manifests.
import { describe, expect, it } from "vitest";
import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { renderToString } from "react-dom/server";
import type { SiteIndex } from "../src/data/types";
import { Flag } from "../src/components/Flag";
import { LeagueCard } from "../src/pages/LeaguePicker";
import logos from "virtual:league-logos";
import crests from "virtual:crests";
import { readCrests } from "../vite.config";

const DATA = join(__dirname, "..", "public", "data");
const index = JSON.parse(readFileSync(join(DATA, "index.json"), "utf8")) as SiteIndex;

describe("folder manifests", () => {
  it("lists one file per slug and prefers SVG, then WebP, then PNG", () => {
    const dir = mkdtempSync(join(tmpdir(), "crests-"));
    const files = ["arsenal.png", "arsenal.svg", "arsenal.webp", "hull.png", "hull.webp", "leeds.png", "notes.txt", "SOURCES.json"];
    for (const f of files) writeFileSync(join(dir, f), "");
    expect(readCrests(dir)).toEqual({ arsenal: "arsenal.svg", hull: "hull.webp", leeds: "leeds.png" });
    expect(readCrests(join(dir, "missing"))).toEqual({});
  });

  it("only knows logos for leagues and clubs that exist", () => {
    const leagues = new Set(index.leagues.map((l) => l.slug));
    for (const slug of Object.keys(logos)) expect(leagues.has(slug), slug).toBe(true);
    const clubs = new Set<string>();
    for (const l of index.leagues) {
      const file = JSON.parse(readFileSync(join(DATA, l.slug, "league.json"), "utf8")) as { clubs: { slug: string }[] };
      for (const c of file.clubs) clubs.add(c.slug);
    }
    for (const slug of Object.keys(crests)) expect(clubs.has(slug), slug).toBe(true);
  });
});

describe("league cards", () => {
  it("has a flag for every league's country", () => {
    for (const l of index.leagues) expect(renderToString(<Flag country={l.country} />), l.country).toContain("<svg");
  });

  it("leads with the league name and country, without the data-file code", () => {
    for (const l of index.leagues) {
      const html = renderToString(<LeagueCard l={l} />);
      expect(html).toContain(l.name.replace(/&/g, "&amp;"));
      expect(html).toContain(l.country);
      expect(html).not.toMatch(new RegExp(`\\b${l.code}\\b`));
      // A logo when there is a file for it, otherwise the initials plate.
      expect(html).toContain(logos[l.slug] ? `leagues/${logos[l.slug]}` : "league-card__mono");
    }
  });
});
