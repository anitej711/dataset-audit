// League-wide numbers for the home page, computed from the league files (never typed in by hand), so they stay
// right after every weekly data refresh. Tested in test/home.test.ts.
import type { LeagueFile } from "../data/types";

export interface HomeSummary {
  leagues: number;
  clubs: number;
  /** Games in completed seasons, all leagues. */
  matches: number;
  /** Fewest and most completed seasons in any one league. */
  minSeasons: number;
  maxSeasons: number;
  firstSeason: string;
  /** Leagues whose data starts after `firstSeason` (by name). */
  lateStarters: string[];
  homePpg: number;
  awayPpg: number;
  /** Home minus away points per game, all games. */
  gap: number;
  /** The same, leaving out 2019/20 and 2020/21 (curtailed and empty-stadium seasons). */
  normalGap: number;
  /** All leagues together in 2020/21, played mostly in empty stadiums; null if the data has no 2020/21. */
  gap2021: number | null;
  /** The season with the smallest home edge, all leagues together. */
  lowest: { season: string; gap: number };
}

export function summarise(files: LeagueFile[], clubs: number): HomeSummary {
  const rows = files.flatMap((f) => f.season_baseline);
  const w =(pick: (r: (typeof rows)[number]) => number, rs = rows) => {
    const m = rs.reduce((s, r) => s + r.matches, 0) || 1;
    return rs.reduce((s, r) => s + r.matches * pick(r), 0) / m;
  };
  const homePpg = w((r) => r.home_ppg);
  const awayPpg = w((r) => r.away_ppg);
  const normal = rows.filter((r) => r.season !== "2019/20" && r.season !== "2020/21");

  const bySeason = new Map<string, typeof rows>();
  for (const r of rows) bySeason.set(r.season, [...(bySeason.get(r.season) ?? []), r]);
  const seasonGaps = [...bySeason.entries()].map(([season, rs]) => ({ season, gap: w((r) => r.pts_gap, rs) }));
  const lowest = seasonGaps.reduce((a, b) => (b.gap < a.gap ? b : a), seasonGaps[0] ?? { season: "", gap: 0 });
  const s2021 = bySeason.get("2020/21");
  const counts = files.map((f) => f.season_baseline.length);
  const firstSeason = [...bySeason.keys()].sort()[0] ?? "";

  return {
    leagues: files.length,
    clubs,
    matches: rows.reduce((s, r) => s + r.matches, 0),
    minSeasons: Math.min(...counts),
    maxSeasons: Math.max(...counts),
    firstSeason,
    lateStarters: files.filter((f) => (f.season_baseline[0]?.season ?? firstSeason) > firstSeason).map((f) => f.league.name),
    homePpg,
    awayPpg,
    gap: homePpg - awayPpg,
    normalGap: w((r) => r.pts_gap, normal),
    gap2021: s2021 ? w((r) => r.pts_gap, s2021) : null,
    lowest,
  };
}
