import type { ChapterKey } from "../data/types";

/** Story order and labels. A1–A10 of the notebook at club level, then extras. */
export const CHAPTERS: { key: ChapterKey; label: string; title: string; short: string }[] = [
  { key: "ch1", label: "1", title: "Home advantage", short: "Home edge" },
  { key: "ch2", label: "2", title: "Crowds: closed doors vs fans back", short: "Crowds" },
  { key: "ch3", label: "3", title: "Cards and fouls, home vs away", short: "Cards" },
  { key: "ch4", label: "4", title: "The 2023/24 stoppage-time rule", short: "2023/24 rule" },
  { key: "ch5", label: "5", title: "Goals scored and conceded", short: "Goals" },
  { key: "ch6", label: "6", title: "Half-time to full-time", short: "Half-time" },
  { key: "ch7", label: "7", title: "Shots", short: "Shots" },
  { key: "ch8", label: "8", title: "Corners, shots on target and the result", short: "Corners" },
  { key: "ch9", label: "9", title: "Season by season", short: "Seasons" },
  { key: "ch10", label: "10", title: "Expected vs actual points (Elo + form)", short: "Model" },
  { key: "e1", label: "E1", title: "Elo rating history", short: "Elo" },
  { key: "e2", label: "E2", title: "Head-to-head", short: "Head-to-head" },
  { key: "e3", label: "E3", title: "Goal minutes, 2025/26", short: "Goal minutes" },
  { key: "e4", label: "E4", title: "Season race", short: "Race" },
  { key: "e5", label: "E5", title: "Records and runs", short: "Records" },
];

export const STORY = CHAPTERS.slice(0, 10);
export const EXTRAS = CHAPTERS.slice(10);
export const chapterMeta = (key: ChapterKey) => CHAPTERS.find((c) => c.key === key)!;

export const STATUS_LABEL = {
  ok: "Ready",
  small_sample: "Small sample",
  not_available: "Not available",
} as const;
