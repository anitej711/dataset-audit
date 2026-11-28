// Types for the precomputed JSON in public/data (written by build_club_data.py, schema_version 1).
// Chapters 1–10 and extras E1–E5 are typed field by field (test/story-*.test.tsx render every one of them for every
// club file).

export type Status = "ok" | "small_sample" | "not_available";

export interface LeagueSummary {
  code: string;
  slug: string;
  name: string;
  country: string;
  clubs: number;
  current_clubs: number;
}

export interface SiteIndex {
  schema_version: 1;
  generated: string;
  freshness: string;
  leagues: LeagueSummary[];
}

export interface ClubColours {
  primary: string;
  secondary: string;
  monogram: string;
}

export interface LeagueClub extends ClubColours {
  fd_name: string;
  slug: string;
  name: string;
  n_seasons: number;
  /** [first, last] completed season in this league; empty if none completed yet. */
  seasons: [string, string] | [];
  in_current_season: boolean;
  first_places: number;
}

export interface LeagueFile {
  schema_version: 1;
  league: {
    code: string;
    slug: string;
    name: string;
    country: string;
    format: string;
    rules_2023: boolean;
  };
  seasons: string[];
  current_season: string;
  coverage: Record<string, string[]>;
  /** Season label → why it was short (curtailed or cancelled). */
  short_seasons: Record<string, string>;
  crowd_windows: { from: string; to: string; label: "closed" | "limited" | "crowds"; note: string }[];
  season_baseline: { season: string; matches: number; home_ppg: number; away_ppg: number; pts_gap: number; goals: number }[];
  /** Median and top end-of-season Elo in the league (the last entry is the season in progress). */
  elo: { season: string; median: number; max: number }[];
  /** Every club-season in the league (fd_name in `team`): the grey cloud behind a club. */
  team_seasons: { season: string; team: string; ppg: number; home_edge: number; pos: number }[];
  clubs: LeagueClub[];
  [key: string]: unknown;
}

export interface Hero {
  status: Status;
  seasons: string[];
  n_seasons: number;
  matches: number;
  in_current_season: boolean;
  record: { W: number; D: number; L: number };
  home_ppg: number | null;
  away_ppg: number | null;
  home_edge: number | null;
  home_edge_ci: [number, number] | null;
  league_home_edge: number | null;
  home_edge_rank: number | null;
  home_edge_rank_of: number;
  first_places: number;
  first_places_note: string;
  best_season: { season: string; pts: number; ppg: number; pos: number; P: number } | null;
}

export interface Chapter {
  status: Status;
  reason?: string;
  [key: string]: unknown;
}

export interface Source {
  name: string;
  url: string;
  role: string;
  licence: string;
  attribution: string;
}


/** A chapter either has data (ok / small_sample) or says why not. */
export type Avail<T> = ({ status: "ok" | "small_sample" } & T) | { status: "not_available"; reason: string };

type CI = [number, number] | null;
/** Proportions of matches won / drawn / lost; absent when n = 0. */
export interface WDLShare {
  n: number;
  won?: number;
  drew?: number;
  lost?: number;
}
export interface Rate {
  rate: number | null;
  ci: CI;
  k: number;
  n: number;
}

export interface Ch1 {
  by_season: {
    season: string;
    home_ppg: number | null;
    away_ppg: number | null;
    edge: number | null;
    n_home: number;
    league_edge: number;
    short_season: boolean;
  }[];
  overall: {
    home_ppg: number;
    away_ppg: number;
    edge: number;
    edge_ci: CI;
    goal_edge: number;
    league_edge: number;
    league_goal_edge: number;
    home: { W: number; D: number; L: number };
    away: { W: number; D: number; L: number };
  };
}

interface CrowdSide {
  edge: number;
  n_home: number;
  n_away: number;
  home_ppg: number;
  away_ppg: number;
}
export interface Ch2 {
  club: { closed: CrowdSide; crowds: CrowdSide; change: number; change_ci: CI };
  league: { closed_edge: number; crowds_edge: number; change: number; n_closed: number; n_crowds: number };
  closed_seasons: string[];
  baseline_seasons: string[];
  cards?: Record<"closed" | "crowds", { home_yellows: number | null; away_yellows: number | null }>;
  note?: string;
}

export interface CardSide {
  home_yellows: number;
  away_yellows: number;
  home_opp_yellows: number;
  away_opp_yellows: number;
  home_reds: number;
  away_reds: number;
  home_yellow_per_foul?: number;
  away_yellow_per_foul?: number;
  home_fouls?: number;
  away_fouls?: number;
}
export interface Ch3 {
  seasons: string[];
  club: CardSide;
  league: CardSide;
  by_season: { season: string; home_yellows: number | null; away_yellows: number | null }[];
  away_minus_home_yellows: number;
  /** Either bound can be null when the bootstrap had too little to work with. */
  away_minus_home_ci: [number | null, number | null] | null;
}

interface RulePeriod {
  matches: number;
  goals_per_match: number;
  second_half_share: number | null;
  yellows_per_match: number;
}
export interface Ch4 {
  club: { before: RulePeriod & { seasons: string[] }; after: RulePeriod & { seasons: string[] }; goals_ratio: number; goals_ratio_ci: CI };
  league: { before: RulePeriod; after: RulePeriod; goals_ratio: number };
}

export interface GoalDist {
  scored: number[];
  conceded: number[];
  league_scored: number[];
  league_conceded: number[];
  mean_scored: number;
  mean_conceded: number;
  league_mean_scored: number;
  league_mean_conceded: number;
  clean_sheets: number;
  failed_to_score: number;
  n: number;
}
export interface Ch5 {
  labels: string[];
  home: GoalDist;
  away: GoalDist;
}

export interface HtFtSide {
  trailing_avoided_defeat: Rate;
  trailing_won: Rate;
  leading_won: Rate;
  league_trailing_avoided_defeat: Rate;
  league_trailing_won: Rate;
  league_leading_won: Rate;
}
export interface Ch6 {
  seasons: string[];
  home: HtFtSide;
  away: HtFtSide;
  /** rows = half-time W/D/L, cols = full-time W/D/L (home and away together). */
  matrix: { rows_half_time: string[]; cols_full_time: string[]; counts: number[][] };
}

export interface ShotSide {
  shot_share: number;
  sot_share: number;
  goals_per_sot: number | null;
  opp_goals_per_sot: number | null;
  shots_per_match: number;
  sot_per_match: number;
  n: number;
}
export interface Ch7 {
  seasons: string[];
  home: { club: ShotSide; league: ShotSide };
  away: { club: ShotSide; league: ShotSide };
  by_season: { season: string; home_shot_share: number | null; away_shot_share: number | null }[];
}

export interface Ch8 {
  won_corners: WDLShare;
  lost_corners: WDLShare;
  league_won_corners: WDLShare;
  corners_per_match: number;
  league_corners_per_match: number;
  won_sot?: WDLShare;
  lost_sot?: WDLShare;
  league_won_sot?: WDLShare;
}

export interface TableRow {
  season: string;
  pos: number;
  teams: number;
  P: number;
  W: number;
  D: number;
  L: number;
  GF: number;
  GA: number;
  Pts: number;
  ppg: number;
  home_ppg: number;
  away_ppg: number;
  home_edge: number;
  /** Football-Data name of the club that finished top. */
  champion: string;
  champion_pts: number;
  short_season: boolean;
}
export interface Ch9 {
  by_season: TableRow[];
  note: string;
  current?: { season: string; pos: number; P: number; Pts: number; ppg: number; teams: number };
}

export interface Fixture {
  date: string;
  /** Football-Data names. */
  home: string;
  away: string;
  pH: number;
  pD: number;
  pA: number;
}
export interface Ch10 {
  model: string;
  by_season: { season: string; matches: number; expected_home: number; actual_home: number; expected_away: number; actual_away: number }[];
  total: { expected: number; actual: number; expected_home: number; actual_home: number; expected_away: number; actual_away: number };
  next?: Fixture[];
  next_as_of?: string;
}

export interface StoryChapters {
  ch1: Avail<Ch1>;
  ch2: Avail<Ch2>;
  ch3: Avail<Ch3>;
  ch4: Avail<Ch4>;
  ch5: Avail<Ch5>;
  ch6: Avail<Ch6>;
  ch7: Avail<Ch7>;
  ch8: Avail<Ch8>;
  ch9: Avail<Ch9>;
  ch10: Avail<Ch10>;
}


export interface E1 {
  /** End-of-season Elo; the last entry can be the season in progress. */
  by_season: { season: string; elo: number }[];
  note: string;
}

export interface H2H {
  /** Football-Data name. */
  opp: string;
  P: number;
  W: number;
  D: number;
  L: number;
  GF: number;
  GA: number;
  ppg: number;
  home_ppg: number | null;
  away_ppg: number | null;
  last_season: string;
}
export interface E2 {
  opponents: H2H[];
}

export interface E3 {
  season: string;
  bins: string[];
  scored: number[];
  conceded: number[];
  league_avg_per_team: number[];
  check: { matches: number; used: number; season_matches: number };
  partial: boolean;
  source: string;
}

/** [date, opponent (Football-Data name), "H" | "A", goals for, goals against] */
export type RaceMatch = [string, string, "H" | "A", number, number];
export interface RaceSeason {
  season: string;
  current: boolean;
  /** Cumulative points after each match. */
  points: number[];
  match_fields: string[];
  matches: RaceMatch[];
  /** The champions' cumulative points, when it isn't this club and all their results agree between sources. */
  champion?: { team: string; points: number[] };
}
export interface E4 {
  seasons: RaceSeason[];
  skipped: { season: string; reason: string }[];
  source: string;
}

export interface RecordMatch {
  season: string;
  date: string;
  opp: string;
  venue: "home" | "away";
  gf: number;
  ga: number;
}
export interface Run {
  length: number;
  from: string | null;
  to: string | null;
}
export interface E5 {
  from_season: string;
  biggest_home_win: RecordMatch | null;
  biggest_away_win: RecordMatch | null;
  heaviest_defeat: RecordMatch | null;
  highest_scoring: RecordMatch | null;
  longest_unbeaten: Run;
  longest_winning: Run;
  longest_winless: Run;
  longest_home_unbeaten: Run;
  excluded_results: number;
  source: string;
}

export interface ExtraChapters {
  e1: Avail<E1>;
  e2: Avail<E2>;
  e3: Avail<E3>;
  /** not_available can still list skipped seasons. */
  e4: Avail<E4> | { status: "not_available"; reason: string; skipped?: E4["skipped"] };
  e5: Avail<E5>;
}

export const CHAPTER_KEYS = [
  "ch1", "ch2", "ch3", "ch4", "ch5", "ch6", "ch7", "ch8", "ch9", "ch10",
  "e1", "e2", "e3", "e4", "e5",
] as const;
export type ChapterKey = (typeof CHAPTER_KEYS)[number];

export type ClubFile = {
  schema_version: 1;
  generated: string;
  freshness: string;
  club: ClubColours & {
    fd_name: string;
    slug: string;
    name: string;
    known: boolean;
    openfootball_names: string[];
  };
  league: { code: string; slug: string; name: string };
  hero: Hero;
  sources: Source[];
} & StoryChapters &
  ExtraChapters;
