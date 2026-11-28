// Shared by the story-*.test.tsx files (split so vitest runs them in parallel).
// Renders every step of chapters 1–10 for every club (server-side, fixed chart size) and fails on any crash or on
// NaN / undefined / Infinity reaching the SVG or the text.
import { describe, expect, it } from "vitest";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { renderToString } from "react-dom/server";
import type { ClubFile, LeagueFile } from "../src/data/types";
import { Story } from "../src/story/Story";
import { StaticRender } from "../src/story/Scrolly";

const DATA = join(__dirname, "..", "public", "data");
const leagues = readdirSync(DATA, { withFileTypes: true })
  .filter((d) => d.isDirectory())
  .map((d) => d.name);

const read = <T,>(...p: string[]) => JSON.parse(readFileSync(join(DATA, ...p), "utf8")) as T;

function problemsIn(html: string): string[] {
  const out: string[] = [];
  const attrs = html.match(/="[^"]*(NaN|undefined|Infinity)[^"]*"/g);
  if (attrs) out.push(...attrs.slice(0, 3));
  const text = html.match(/>[^<]*(NaN|undefined|Infinity)[^<]*</g);
  if (text) out.push(...text.slice(0, 3));
  return out;
}

/**
 * `part` 0 or 1 renders every other league, so each sweep runs as two files in parallel.
 * `every` > 1 renders only every n-th club (used for the no-league-file sweep, whose league-dependent code paths are
 * few: the grey cloud, Elo league lines, opponent badges and display names).
 */
export function sweep({ w, h, withLeague, part, every = 1 }: { w: number; h: number; withLeague: boolean; part: 0 | 1; every?: number }) {
  describe.each(leagues.filter((_, i) => i % 2 === part))(`story renders at ${w}×${h}${withLeague ? "" : " without the league file"}: %s`, (league) => {
    const lf = read<LeagueFile>(league, "league.json");
    const clubs = readdirSync(join(DATA, league))
      .filter((f) => f !== "league.json")
      .map((f) => read<ClubFile>(league, f))
      .filter((c) => c.hero.status !== "not_available") // those pages show a chapter list, not the story
      .filter((_, i) => i % every === 0);

    it("every step of every club", () => {
      const problems: string[] = [];
      let steps = 0;
      for (const data of clubs) {
        let html: string;
        try {
          html = renderToString(
            <StaticRender.Provider value={{ width: w, height: h }}>
              <Story data={data} league={withLeague ? lf : null} />
            </StaticRender.Provider>,
          );
        } catch (e) {
          problems.push(`${data.club.slug}: threw ${(e as Error).message}`);
          continue;
        }
        steps += (html.match(/data-step=/g) ?? []).length;
        // every chapter and extra leads with a plain question, available or not
        const plainHeads = (html.match(/chapter__title--plain/g) ?? []).length;
        if (plainHeads !== 15) problems.push(`${data.club.slug}: ${plainHeads} plain headlines, expected 15`);
        for (const p of problemsIn(html)) problems.push(`${data.club.slug}: ${p}`);
      }
      expect(problems).toEqual([]);
      expect(steps).toBeGreaterThan(clubs.length); // every club drew at least one chapter step
    }, 180_000);
  });
}
