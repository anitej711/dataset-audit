import { useCallback, useEffect, useState } from "react";
import { CHAPTER_KEYS, type ClubFile, type LeagueFile, type SiteIndex } from "./types";

export type DataErrorKind = "not_found" | "network" | "invalid";

export class DataError extends Error {
  constructor(
    public kind: DataErrorKind,
    message: string,
    public path: string,
  ) {
    super(message);
    this.name = "DataError";
  }
}

const BASE = `${import.meta.env.BASE_URL}data/`;
const cache = new Map<string, Promise<unknown>>();

async function fetchJson(path: string): Promise<unknown> {
  let res: Response;
  try {
    res = await fetch(BASE + path);
  } catch {
    throw new DataError("network", "The data file could not be downloaded. Check your connection and try again.", path);
  }
  if (res.status === 404) throw new DataError("not_found", "No data file at this address.", path);
  if (!res.ok) throw new DataError("network", `The server answered ${res.status} for this data file.`, path);
  // A dev server or SPA host may answer a missing file with index.html (200, text/html): treat as not found.
  if (!(res.headers.get("content-type") ?? "").includes("json")) {
    throw new DataError("not_found", "No data file at this address.", path);
  }
  try {
    return await res.json();
  } catch {
    throw new DataError("invalid", "The data file could not be read (it is not valid JSON).", path);
  }
}

/** Fetch once per path; failures are evicted so Retry fetches again. */
function load<T>(path: string, check: (d: unknown) => d is T): Promise<T> {
  let p = cache.get(path) as Promise<T> | undefined;
  if (!p) {
    p = fetchJson(path).then((d) => {
      if (!check(d)) throw new DataError("invalid", "The data file does not have the expected shape (schema_version 1).", path);
      return d;
    });
    p.catch(() => cache.delete(path));
    cache.set(path, p);
  }
  return p;
}

const isObj = (d: unknown): d is Record<string, unknown> => typeof d === "object" && d !== null;

const isIndex = (d: unknown): d is SiteIndex => isObj(d) && d.schema_version === 1 && Array.isArray(d.leagues);
const isLeague = (d: unknown): d is LeagueFile =>
  isObj(d) && d.schema_version === 1 && isObj(d.league) && Array.isArray(d.clubs) && Array.isArray(d.seasons);
const isClub = (d: unknown): d is ClubFile =>
  isObj(d) &&
  d.schema_version === 1 &&
  isObj(d.club) &&
  isObj(d.hero) &&
  CHAPTER_KEYS.every((k) => isObj(d[k]) && typeof (d[k] as { status?: unknown }).status === "string");

export const api = {
  index: () => load("index.json", isIndex),
  league: (league: string) => load(`${league}/league.json`, isLeague),
  club: (league: string, club: string) => load(`${league}/${club}.json`, isClub),
};

/** Warm the cache (e.g. on hover) without surfacing errors. */
export function prefetch(p: () => Promise<unknown>): void {
  p().catch(() => undefined);
}

export type Resource<T> =
  | { state: "loading" }
  | { state: "error"; error: DataError }
  | { state: "ready"; data: T };

/** Load data for `key`; results for a stale key are ignored. */
export function useResource<T>(key: string, loader: () => Promise<T>): Resource<T> & { retry: () => void } {
  const [attempt, setAttempt] = useState(0);
  const [res, setRes] = useState<{ key: string; value: Resource<T> }>({ key, value: { state: "loading" } });

  useEffect(() => {
    let live = true;
    setRes((r) => (r.key === key && r.value.state === "ready" ? r : { key, value: { state: "loading" } }));
    loader().then(
      (data) => live && setRes({ key, value: { state: "ready", data } }),
      (e: unknown) =>
        live &&
        setRes({
          key,
          value: { state: "error", error: e instanceof DataError ? e : new DataError("invalid", String(e), key) },
        }),
    );
    return () => {
      live = false;
    };
    // `loader` is derived from `key`: re-run on a new key or a retry only.
  }, [key, attempt]);

  const retry = useCallback(() => setAttempt((n) => n + 1), []);
  const value: Resource<T> = res.key === key ? res.value : { state: "loading" };
  return { ...value, retry } as Resource<T> & { retry: () => void };
}
