import { useSyncExternalStore } from "react";
import { CHAPTER_KEYS, type ChapterKey } from "./data/types";

// Hash routes: #/ · #/<league> · #/<league>/<club> · #/<league>/<club>/<chapter>
//              #/compare · #/compare/<league>/<club> · #/compare/<league>/<club>/vs/<league>/<club>
export interface ClubRef {
  league: string;
  club: string;
}

export type Route =
  | { name: "home" }
  | { name: "league"; league: string }
  | { name: "club"; league: string; club: string; chapter?: ChapterKey }
  | { name: "compare"; a?: ClubRef; b?: ClubRef }
  | { name: "not_found"; path: string };

const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const isChapter = (s: string): s is ChapterKey => (CHAPTER_KEYS as readonly string[]).includes(s);

export function parseHash(hash: string): Route {
  const raw = hash.replace(/^#/, "");
  let path: string;
  try {
    path = decodeURIComponent(raw);
  } catch {
    return { name: "not_found", path: raw };
  }
  const parts = path.split(/[?]/)[0]!.split("/").filter(Boolean);
  if (parts.length === 0) return { name: "home" };
  if (!parts.every((p) => SLUG.test(p))) return { name: "not_found", path };
  if (parts[0] === "compare") {
    const r = parts.slice(1);
    if (r.length === 0) return { name: "compare" };
    if (r.length === 2) return { name: "compare", a: { league: r[0]!, club: r[1]! } };
    if (r.length === 5 && r[2] === "vs")
      return { name: "compare", a: { league: r[0]!, club: r[1]! }, b: { league: r[3]!, club: r[4]! } };
    return { name: "not_found", path };
  }
  if (parts.length === 1) return { name: "league", league: parts[0]! };
  if (parts.length === 2) return { name: "club", league: parts[0]!, club: parts[1]! };
  if (parts.length === 3 && isChapter(parts[2]!)) return { name: "club", league: parts[0]!, club: parts[1]!, chapter: parts[2] };
  return { name: "not_found", path };
}

export const href = {
  home: () => "#/",
  league: (league: string) => `#/${league}`,
  club: (league: string, club: string) => `#/${league}/${club}`,
  chapter: (league: string, club: string, chapter: ChapterKey) => `#/${league}/${club}/${chapter}`,
  compare: (a?: ClubRef, b?: ClubRef) =>
    !a ? "#/compare" : !b ? `#/compare/${a.league}/${a.club}` : `#/compare/${a.league}/${a.club}/vs/${b.league}/${b.club}`,
};

export function routeKey(r: Route): string {
  switch (r.name) {
    case "home":
      return "home";
    case "league":
      return `league:${r.league}`;
    case "club":
      // The chapter is not part of the key: moving between chapters scrolls within the page, it isn't a new page.
      return `club:${r.league}/${r.club}`;
    case "compare":
      // One page: choosing or swapping clubs updates it in place.
      return "compare";
    case "not_found":
      return `404:${r.path}`;
  }
}

function subscribe(onChange: () => void) {
  window.addEventListener("hashchange", onChange);
  return () => window.removeEventListener("hashchange", onChange);
}

export function useRoute(): Route {
  const hash = useSyncExternalStore(subscribe, () => window.location.hash, () => "");
  return parseHash(hash);
}
