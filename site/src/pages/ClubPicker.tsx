import { useDeferredValue, useEffect, useMemo, useRef, useState } from "react";
import { api, prefetch, useResource } from "../data/api";
import type { LeagueClub, LeagueFile } from "../data/types";
import { href } from "../router";
import { plural, searchKey, seasonSpan, theLeague } from "../lib/format";
import { Badge } from "../components/Badge";
import { Breadcrumbs, Page } from "../components/Layout";
import { ErrorCard, Loading, NotFound, Skeleton } from "../components/States";
import { loadStory } from "../story/lazy";
import { useStaggerIn } from "../anim/react";

export function ClubPicker({ league }: { league: string }) {
  const res = useResource(`league:${league}`, () => api.league(league));

  if (res.state === "error" && res.error.kind === "not_found") {
    return (
      <Page>
        <NotFound title={`No league called “${league}”`}>
          <p>The address doesn’t match any of the 11 leagues on this site.</p>
        </NotFound>
      </Page>
    );
  }

  return (
    <Page>
      <Breadcrumbs
        items={[{ label: "Leagues", to: href.home() }, { label: res.state === "ready" ? res.data.league.name : "…" }]}
      />
      {res.state === "loading" && (
        <Loading what="clubs">
          <div className="league-head">
            <Skeleton lines={2} className="skeleton--title" />
          </div>
          <ul className="club-grid">
            {Array.from({ length: 12 }, (_, i) => (
              <li key={i} className="card club-card club-card--skeleton">
                <span className="skeleton__badge" />
                <Skeleton lines={2} />
              </li>
            ))}
          </ul>
        </Loading>
      )}
      {res.state === "error" && <ErrorCard error={res.error} onRetry={res.retry} what="this league" />}
      {res.state === "ready" && <ClubList data={res.data} />}
    </Page>
  );
}

const byName = (a: LeagueClub, b: LeagueClub) => a.name.localeCompare(b.name, "en-GB", { sensitivity: "base" });

function ClubList({ data }: { data: LeagueFile }) {
  const { league, clubs, seasons, current_season } = data;
  const [query, setQuery] = useState("");
  const q = searchKey(useDeferredValue(query));
  const input = useRef<HTMLInputElement>(null);
  const lists = useRef<HTMLDivElement>(null);
  useStaggerIn(lists, ".club-card", { step: 22 });
  useStaggerIn(lists, ".club-card .badge", { kind: "settle", step: 22 });

  useEffect(() => {
    document.title = `${league.name} clubs · Football analytics`;
  }, [league.name]);

  // "/" focuses the search box (unless already typing somewhere).
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement | null;
      if (e.key === "/" && !(t && (t.tagName === "INPUT" || t.tagName === "TEXTAREA" || t.isContentEditable))) {
        e.preventDefault();
        input.current?.focus();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const indexed = useMemo(
    () => clubs.map((c) => ({ c, key: searchKey(`${c.name} ${c.fd_name} ${c.monogram}`) })),
    [clubs],
  );
  const shown = q ? indexed.filter((x) => x.key.includes(q)).map((x) => x.c) : clubs;
  const current = shown.filter((c) => c.in_current_season).sort(byName);
  const historic = shown.filter((c) => !c.in_current_season).sort(byName);

  return (
    <>
      <header className="league-head">
        <p className="eyebrow">
          {league.country} · Step 2 of 2 · Pick a club
        </p>
        <h1 className="league-head__title" tabIndex={-1} data-autofocus>
          {league.name}
        </h1>
        <p className="muted">
          {plural(seasons.length, "season")} of data ({seasonSpan(seasons[0], seasons.at(-1))}) ·{" "}
          {plural(clubs.length, "club")}
        </p>
      </header>

      <div className="search" role="search">
        <label htmlFor="club-search" className="search__label">
          Search clubs
        </label>
        <div className="search__box">
          <svg viewBox="0 0 24 24" className="search__icon" aria-hidden="true">
            <circle cx="11" cy="11" r="7" fill="none" stroke="currentColor" strokeWidth="2" />
            <path d="m20 20-4-4" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
          </svg>
          <input
            ref={input}
            id="club-search"
            type="search"
            autoComplete="off"
            spellCheck={false}
            placeholder={`Search ${clubs.length} clubs`}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => e.key === "Escape" && setQuery("")}
          />
          <kbd className="search__kbd" aria-hidden="true">
            /
          </kbd>
        </div>
        <p className="sr-only" role="status" aria-live="polite">
          {q ? `${current.length} current and ${historic.length} former clubs match.` : ""}
        </p>
      </div>

      {shown.length === 0 && (
        <div className="card state">
          <p>
            No club in {theLeague(league.name)} data matches “{query}”.
          </p>
          <div className="state__actions">
            <button type="button" className="btn" onClick={() => setQuery("")}>
              Clear search
            </button>
          </div>
        </div>
      )}

      <div ref={lists}>
      {current.length > 0 && (
        <ClubSection
          id="current"
          title={`In the ${current_season} season`}
          count={current.length}
          clubs={current}
          league={league.slug}
        />
      )}
      {historic.length > 0 && (
        <ClubSection
          id="historic"
          title="Former clubs"
          note={`Played in ${theLeague(league.name)} in an earlier season covered by the data.`}
          count={historic.length}
          clubs={historic}
          league={league.slug}
        />
      )}
      </div>
    </>
  );
}

function ClubSection(props: {
  id: string;
  title: string;
  note?: string;
  count: number;
  clubs: LeagueClub[];
  league: string;
}) {
  return (
    <section className="club-section" aria-labelledby={`h-${props.id}`}>
      <div className="club-section__head">
        <h2 id={`h-${props.id}`}>
          {props.title} <span className="count">{props.count}</span>
        </h2>
        {props.note && <p className="muted small">{props.note}</p>}
      </div>
      <ul className="club-grid">
        {props.clubs.map((c) => (
          <ClubCard key={c.slug} c={c} league={props.league} />
        ))}
      </ul>
    </section>
  );
}

function ClubCard({ c, league }: { c: LeagueClub; league: string }) {
  const warm = () => {
    prefetch(() => api.club(league, c.slug));
    void loadStory().catch(() => undefined); // retried on the club page if this fails
  };
  const [first, last] = c.seasons;
  return (
    <li>
      <a className="card card--link club-card" href={href.club(league, c.slug)} onPointerEnter={warm} onFocus={warm}>
        <Badge slug={c.slug} name={c.name} primary={c.primary} secondary={c.secondary} monogram={c.monogram} size={40} decorative />
        <span className="club-card__text">
          <span className="club-card__name">{c.name}</span>
          <span className="club-card__meta">
            {c.n_seasons > 0 ? (
              <>
                {plural(c.n_seasons, "season")} · <span className="nowrap">{seasonSpan(first, last)}</span>
              </>
            ) : (
              "No completed season here yet"
            )}
          </span>
        </span>
        {c.first_places > 0 && (
          <span className="club-card__firsts" title="Times finished top of the on-pitch table">
            {c.first_places}× 1st
          </span>
        )}
      </a>
    </li>
  );
}
