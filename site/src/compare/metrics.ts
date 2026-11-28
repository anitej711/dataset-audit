// What the comparison page compares. Each metric reads one club file and returns the club's value, its 95% interval
// when the data has one, and the club's own league figure over the same seasons (shown in grey). Pure functions:
// test/compare.test.tsx runs every metric on every club.
import type { ChapterKey, ClubFile, Status } from "../data/types";
import { fmt2, fmtInt, fmtSigned, ordinal } from "../lib/format";

export interface MetricValue {
  v: number | null;
  ci?: readonly [number, number] | null;
  /** The club's own league over the same seasons. */
  league?: number | null;
  status: Status;
  /** Why there is no value. */
  reason?: string;
}

export interface Metric {
  key: string;
  chapter: ChapterKey | "hero";
  label: string;
  help: string;
  format: (v: number) => string;
  /** Draw the zero line when the axis crosses 0. */
  signed?: boolean;
  /** Text only, no mini chart (e.g. positions in leagues of different sizes). */
  noChart?: boolean;
  /** Only meaningful within one league (Elo ratings are league-specific). */
  sameLeagueOnly?: boolean;
  /** Show the value as is instead of counting up (e.g. positions). */
  noCount?: boolean;
  /** Where the count-up starts (default 0). */
  countFrom?: number;
  get: (c: ClubFile) => MetricValue;
}

const pct = (n: number) => `${Math.round(n * 100)}%`;
const times = (r: number) => `×${r.toFixed(2)}`;
const num = (x: unknown): number | null => (typeof x === "number" && Number.isFinite(x) ? x : null);
const ci2 = (c: readonly [number | null, number | null] | null | undefined): readonly [number, number] | null =>
  c && typeof c[0] === "number" && typeof c[1] === "number" ? [c[0], c[1]] : null;

type Ch = { status: Status; reason?: string };
const missing = (ch: Ch): MetricValue => ({ v: null, status: "not_available", reason: ch.reason ?? "No data for this club." });

export const METRICS: Metric[] = [
  {
    key: "home-edge",
    chapter: "hero",
    label: "Extra points per game at home",
    help: "Points per home game minus points per away game",
    format: fmtSigned,
    signed: true,
    get: ({ hero, ch1 }) =>
      hero.status === "not_available" || hero.home_edge === null
        ? missing(ch1)
        : { v: hero.home_edge, ci: hero.home_edge_ci, league: hero.league_home_edge, status: hero.status },
  },
  {
    key: "home-ppg",
    chapter: "hero",
    label: "Points per home game",
    help: "3 for a win, 1 for a draw",
    format: fmt2,
    get: ({ hero, ch1 }) => (hero.home_ppg === null ? missing(ch1) : { v: hero.home_ppg, status: hero.status }),
  },
  {
    key: "away-ppg",
    chapter: "hero",
    label: "Points per away game",
    help: "3 for a win, 1 for a draw",
    format: fmt2,
    get: ({ hero, ch1 }) => (hero.away_ppg === null ? missing(ch1) : { v: hero.away_ppg, status: hero.status }),
  },
  {
    key: "goal-edge",
    chapter: "ch1",
    label: "Extra goal difference per game at home",
    help: "Goals scored minus let in, per game, home minus away",
    format: fmtSigned,
    signed: true,
    get: ({ ch1 }) =>
      ch1.status === "not_available"
        ? missing(ch1)
        : { v: ch1.overall.goal_edge, league: ch1.overall.league_goal_edge, status: ch1.status },
  },
  {
    key: "crowds",
    chapter: "ch2",
    label: "Change in the home boost without fans",
    help: "Empty stadiums minus with fans, points per game",
    format: fmtSigned,
    signed: true,
    get: ({ ch2 }) =>
      ch2.status === "not_available"
        ? missing(ch2)
        : { v: ch2.club.change, ci: ch2.club.change_ci, league: ch2.league.change, status: ch2.status },
  },
  {
    key: "away-yellows",
    chapter: "ch3",
    label: "Extra yellow cards away",
    help: "Yellow cards per away game minus per home game",
    format: fmtSigned,
    signed: true,
    get: ({ ch3 }) =>
      ch3.status === "not_available"
        ? missing(ch3)
        : {
            v: ch3.away_minus_home_yellows,
            ci: ci2(ch3.away_minus_home_ci),
            league: ch3.league.away_yellows - ch3.league.home_yellows,
            status: ch3.status,
          },
  },
  {
    key: "rule-goals",
    chapter: "ch4",
    label: "Goals per game after 2023/24",
    help: "After the change ÷ before, both teams (English leagues only)",
    format: times,
    get: ({ ch4 }) =>
      ch4.status === "not_available"
        ? missing(ch4)
        : { v: ch4.club.goals_ratio, ci: ch4.club.goals_ratio_ci, league: ch4.league.goals_ratio, status: ch4.status },
  },
  {
    key: "home-scored",
    chapter: "ch5",
    label: "Goals per home game",
    help: "Scored, at home",
    format: fmt2,
    get: ({ ch5 }) =>
      ch5.status === "not_available"
        ? missing(ch5)
        : { v: ch5.home.mean_scored, league: ch5.home.league_mean_scored, status: ch5.status },
  },
  {
    key: "home-clean",
    chapter: "ch5",
    label: "Clean sheets at home",
    help: "Share of home games without letting in a goal",
    format: pct,
    get: ({ ch5 }) =>
      ch5.status === "not_available"
        ? missing(ch5)
        : { v: ch5.home.clean_sheets, league: num(ch5.home.league_conceded[0]), status: ch5.status },
  },
  {
    key: "comeback",
    chapter: "ch6",
    label: "Avoided defeat when behind at half-time, at home",
    help: "Share of those matches drawn or won",
    format: pct,
    get: ({ ch6 }) =>
      ch6.status === "not_available"
        ? missing(ch6)
        : {
            v: ch6.home.trailing_avoided_defeat.rate,
            ci: ch6.home.trailing_avoided_defeat.ci,
            league: ch6.home.league_trailing_avoided_defeat.rate,
            status: ch6.status,
          },
  },
  {
    key: "hold",
    chapter: "ch6",
    label: "Won when ahead at half-time, at home",
    help: "Share of those matches won",
    format: pct,
    get: ({ ch6 }) =>
      ch6.status === "not_available"
        ? missing(ch6)
        : {
            v: ch6.home.leading_won.rate,
            ci: ch6.home.leading_won.ci,
            league: ch6.home.league_leading_won.rate,
            status: ch6.status,
          },
  },
  {
    key: "shot-share",
    chapter: "ch7",
    label: "Share of shots at home",
    help: "The club’s shots out of all shots in its home games",
    format: pct,
    get: ({ ch7 }) =>
      ch7.status === "not_available"
        ? missing(ch7)
        : { v: ch7.home.club.shot_share, league: ch7.home.league.shot_share, status: ch7.status },
  },
  {
    key: "finishing",
    chapter: "ch7",
    label: "Goals per shot on target at home",
    help: "Finishing",
    format: pct,
    get: ({ ch7 }) =>
      ch7.status === "not_available"
        ? missing(ch7)
        : { v: ch7.home.club.goals_per_sot, league: ch7.home.league.goals_per_sot, status: ch7.status },
  },
  {
    key: "corners-win",
    chapter: "ch8",
    label: "Won the game when they had more corners",
    help: "Share of those games won",
    format: pct,
    get: ({ ch8 }) =>
      ch8.status === "not_available"
        ? missing(ch8)
        : { v: num(ch8.won_corners.won), league: num(ch8.league_won_corners.won), status: ch8.status },
  },
  {
    key: "ppg",
    chapter: "ch9",
    label: "Points per game, all seasons",
    help: "Total points ÷ total games, finished seasons",
    format: fmt2,
    get: ({ ch9 }) => {
      if (ch9.status === "not_available") return missing(ch9);
      const P = ch9.by_season.reduce((s, r) => s + r.P, 0);
      const pts = ch9.by_season.reduce((s, r) => s + r.Pts, 0);
      return { v: P ? pts / P : null, status: ch9.status };
    },
  },
  {
    key: "best-finish",
    chapter: "ch9",
    label: "Best finish",
    help: "Highest final position in this league",
    format: ordinal,
    noChart: true,
    noCount: true,
    get: ({ ch9 }) =>
      ch9.status === "not_available" ? missing(ch9) : { v: Math.min(...ch9.by_season.map((r) => r.pos)), status: ch9.status },
  },
  {
    key: "vs-model",
    chapter: "ch10",
    label: "Points above expectations, per game",
    help: "Points got minus points a forecasting model expected, 2019/20 on",
    format: fmtSigned,
    signed: true,
    get: ({ ch10 }) => {
      if (ch10.status === "not_available") return missing(ch10);
      const n = ch10.by_season.reduce((s, r) => s + r.matches, 0);
      return { v: n ? (ch10.total.actual - ch10.total.expected) / n : null, status: ch10.status };
    },
  },
  {
    key: "elo-peak",
    chapter: "e1",
    label: "Highest strength rating (Elo)",
    help: "End of a finished season; ratings are league-specific",
    format: (v) => fmtInt(Math.round(v)),
    sameLeagueOnly: true,
    countFrom: 1000,
    get: ({ e1, hero }) => {
      if (e1.status === "not_available") return missing(e1);
      const lastDone = hero.seasons.at(-1);
      const done = e1.by_season.filter((r) => !lastDone || r.season <= lastDone);
      return done.length ? { v: Math.max(...done.map((r) => r.elo)), status: e1.status } : missing({ status: "not_available", reason: "No completed season yet." });
    },
  },
  {
    key: "unbeaten",
    chapter: "e5",
    label: "Longest unbeaten run",
    help: "League games, 2010/11 on",
    format: (v) => `${fmtInt(Math.round(v))} games`,
    get: ({ e5 }) => (e5.status === "not_available" ? missing(e5) : { v: e5.longest_unbeaten.length, status: e5.status }),
  },
];
