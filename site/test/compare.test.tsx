// Comparison page: every metric on every club gives a finite number or an explained gap, and the comparison renders
// for every club against a club from its own league and one from another league, with no NaN/undefined in the output.
import { describe, expect, it } from "vitest";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { renderToString } from "react-dom/server";
import type { ClubFile } from "../src/data/types";
import { Comparison } from "../src/compare/Comparison";
import { METRICS } from "../src/compare/metrics";
import { StaticRender } from "../src/charts/core";

const DATA = join(__dirname, "..", "public", "data");
const leagues = readdirSync(DATA, { withFileTypes: true })
  .filter((d) => d.isDirectory())
  .map((d) => d.name);
const byLeague = new Map(
  leagues.map((l) => [
    l,
    readdirSync(join(DATA, l))
      .filter((f) => f !== "league.json")
      .map((f) => JSON.parse(readFileSync(join(DATA, l, f), "utf8")) as ClubFile),
  ]),
);
const all = [...byLeague.values()].flat();
const finite = (x: unknown) => typeof x === "number" && Number.isFinite(x);

describe("comparison metrics", () => {
  it("give a finite value, or no value with a reason, for every club", () => {
    const bad: string[] = [];
    for (const c of all)
      for (const m of METRICS) {
        const r = m.get(c);
        const where = `${c.league.slug}/${c.club.slug} ${m.key}`;
        if (r.v === null) {
          if (!r.reason && r.status === "not_available") bad.push(`${where}: missing reason`);
          continue;
        }
        if (!finite(r.v)) bad.push(`${where}: v=${r.v}`);
        if (r.league !== undefined && r.league !== null && !finite(r.league)) bad.push(`${where}: league=${r.league}`);
        if (r.ci && !(finite(r.ci[0]) && finite(r.ci[1]))) bad.push(`${where}: ci=${r.ci}`);
        if (!["ok", "small_sample", "not_available"].includes(r.status)) bad.push(`${where}: status=${r.status}`);
        if (r.v !== null && r.status === "not_available") bad.push(`${where}: value but not_available`);
      }
    expect(bad.slice(0, 10)).toEqual([]);
  });

  it("matches the club pages for a known club", () => {
    const ars = byLeague.get("premier-league")!.find((c) => c.club.slug === "arsenal")!;
    const get = (k: string) => METRICS.find((m) => m.key === k)!.get(ars);
    expect(get("home-edge").v).toBe(ars.hero.home_edge);
    expect(get("crowds").v).toBe(ars.ch2.status === "not_available" ? null : ars.ch2.club.change);
    expect(get("best-finish").v).toBe(1);
  });
});

describe.each(leagues)("comparison renders: %s", (league) => {
  it("each club against its league neighbour and a club from another league", () => {
    const clubs = byLeague.get(league)!;
    const other = byLeague.get(leagues[(leagues.indexOf(league) + 1) % leagues.length]!)!;
    const problems: string[] = [];
    clubs.forEach((a, i) => {
      for (const b of [clubs[(i + 1) % clubs.length]!, other[i % other.length]!]) {
        let html: string;
        try {
          html = renderToString(
            <StaticRender.Provider value={{ width: 320, height: 46 }}>
              <Comparison a={a} b={b} />
            </StaticRender.Provider>,
          );
        } catch (e) {
          problems.push(`${a.club.slug} v ${b.club.slug}: threw ${(e as Error).message}`);
          continue;
        }
        const hits = html.match(/(="[^"]*|>[^<]*)(NaN|undefined|Infinity)[^"<]*/g);
        if (hits) problems.push(`${a.club.slug} v ${b.club.slug}: ${hits.slice(0, 2).join(" ")}`);
      }
    });
    expect(problems).toEqual([]);
  }, 60_000);

  it("says so when both sides are the same club", () => {
    const c = byLeague.get(league)![0]!;
    expect(renderToString(<Comparison a={c} b={c} />)).toContain("Pick a different club");
  });
});
