import { Suspense, useEffect, useRef, type ReactNode } from "react";
import { api, useResource } from "../data/api";
import type { ChapterKey, ClubFile, Hero, LeagueFile } from "../data/types";
import { href } from "../router";
import { CHAPTERS } from "../lib/chapters";
import { fmt2, fmtInt, fmtSigned, ordinal, plural, seasonSpan, theLeague } from "../lib/format";
import { clubTheme } from "../lib/theme";
import { Badge } from "../components/Badge";
import { Breadcrumbs, Page } from "../components/Layout";
import { EdgeVsLeague, PpgDumbbell, RecordBar } from "../components/HeroCharts";
import { ErrorCard, Loading, NotFound, Skeleton, StatusChip } from "../components/States";
import { LazyStory } from "../story/lazy";
import { Count, useStaggerIn, Words } from "../anim/react";

export function ClubPage({ league, club, chapter }: { league: string; club: string; chapter?: ChapterKey }) {
  const res = useResource(`club:${league}/${club}`, () => api.club(league, club));
  // League file is optional context (country, current season); the page never waits on it.
  const lg = useResource(`league:${league}`, () => api.league(league));
  const leagueFile = lg.state === "ready" ? lg.data : null;

  if (res.state === "error" && res.error.kind === "not_found") {
    const leagueKnown = lg.state === "ready";
    return (
      <Page>
        <NotFound
          title={leagueKnown ? `No club “${club}” in ${theLeague(lg.data.league.name)}` : `Nothing at “${league}/${club}”`}
          back={
            leagueKnown ? (
              <a className="btn btn--primary" href={href.league(league)}>
                {lg.data.league.name} clubs
              </a>
            ) : undefined
          }
        >
          <p>
            {leagueKnown
              ? "That club has no data file for this league. It may have played in a different league."
              : "The address doesn’t match a league and club on this site."}
          </p>
        </NotFound>
      </Page>
    );
  }

  return (
    <Page>
      <Breadcrumbs
        items={[
          { label: "Leagues", to: href.home() },
          {
            label: res.state === "ready" ? res.data.league.name : (leagueFile?.league.name ?? (res.state === "error" ? league : "…")),
            to: href.league(league),
          },
          { label: res.state === "ready" ? res.data.club.name : res.state === "error" ? club : "…" },
        ]}
      />
      {res.state === "loading" && (
        <Loading what="the club">
          <div className="hero hero--skeleton">
            <span className="skeleton__badge skeleton__badge--lg" />
            <Skeleton lines={3} className="skeleton--title" />
          </div>
          <div className="stat-grid">
            {Array.from({ length: 6 }, (_, i) => (
              <div key={i} className="card stat">
                <Skeleton lines={3} />
              </div>
            ))}
          </div>
        </Loading>
      )}
      {res.state === "error" && <ErrorCard error={res.error} onRetry={res.retry} what="this club" />}
      {res.state === "ready" && <ClubStory data={res.data} league={leagueFile} chapter={chapter} />}
    </Page>
  );
}

function ClubStory({ data, league, chapter }: { data: ClubFile; league: LeagueFile | null; chapter?: ChapterKey }) {
  const { club, hero } = data;
  const leagueName = data.league.name;

  useEffect(() => {
    document.title = `${club.name} · ${leagueName} · Football analytics`;
  }, [club.name, leagueName]);

  return (
    <article className="club" style={clubTheme(club.primary, club.secondary)}>
      <div className="club__glow" aria-hidden="true" />
      <HeroHead data={data} league={league} />
      {hero.status === "small_sample" && (
        <div className="notice notice--warn" role="note">
          <strong>Small sample.</strong> {club.name} {hero.matches === 1 ? "has" : "have"} only{" "}
          {plural(hero.matches, "completed match", "completed matches")} in {theLeague(leagueName)} data. The numbers are
          real but can swing a lot with a few results, so read them with care.
        </div>
      )}
      {hero.status === "not_available" ? (
        <section className="card state">
          <h2 className="state__title">Nothing to measure yet</h2>
          <p className="muted">
            {hero.in_current_season
              ? `${club.name} are playing the ${league?.current_season ?? "current"} ${leagueName} season, which is still in progress. Every figure here uses completed seasons only, so the story starts once this one ends. Each chapter below says what it needs.`
              : data.ch1.status === "not_available"
                ? data.ch1.reason
                : "No completed seasons in this league."}
          </p>
        </section>
      ) : (
        <HeroStats hero={hero} leagueName={leagueName} />
      )}
      {hero.status === "not_available" ? (
        <ChapterIndex
          data={data}
          keys={CHAPTERS.map((c) => c.key)}
          title="The story"
          note="Every chapter needs at least one completed season. Status comes from the data file."
        />
      ) : (
        <>
          <Suspense
            fallback={
              <Loading what="the story">
                <div className="story-loading">
                  <Skeleton lines={3} className="skeleton--title" />
                  <div className="card story-loading__chart" />
                </div>
              </Loading>
            }
          >
            <LazyStory data={data} league={league} chapter={chapter} />
          </Suspense>
        </>
      )}
      <ClubSources data={data} />
    </article>
  );
}

function HeroHead({ data, league }: { data: ClubFile; league: LeagueFile | null }) {
  const { club, hero } = data;
  const seasons = hero.seasons;
  const lastHere = seasons.at(-1);
  const head = useRef<HTMLElement>(null);
  useStaggerIn(head, ".hero__badge", { kind: "settle" });
  return (
    <header className="hero" ref={head}>
      <Badge
        slug={club.slug}
        name={club.name}
        primary={club.primary}
        secondary={club.secondary}
        monogram={club.monogram}
        size={132}
        className="hero__badge"
      />
      <div className="hero__text">
        <p className="eyebrow">
          <a href={href.league(data.league.slug)}>{data.league.name}</a>
          {league && <> · {league.league.country}</>}
        </p>
        <h1 className="hero__name" tabIndex={-1} data-autofocus>
          <Words text={club.name} by="letter" />
        </h1>
        <p className="hero__sub">
          {hero.n_seasons > 0 ? (
            <>
              {plural(hero.n_seasons, "finished season")} in {theLeague(data.league.name)}
              {seasons.length > 0 && <> · {seasonSpan(seasons[0], lastHere)}</>}
            </>
          ) : (
            <>No finished season in {theLeague(data.league.name)} yet</>
          )}
        </p>
        <p className="hero__tags">
          {hero.in_current_season ? (
            <span className="tag tag--accent">In the {league?.current_season ?? "current"} season</span>
          ) : (
            lastHere && <span className="tag">Last season here: {lastHere}</span>
          )}
          {hero.status !== "ok" && <StatusChip status={hero.status} />}
        </p>
        <p className="hero__actions">
          <a className="btn" href={href.compare({ league: data.league.slug, club: club.slug })}>
            Compare with another club
          </a>
        </p>
      </div>
    </header>
  );
}

function Stat({ label, value, children, wide }: { label: string; value?: ReactNode; children?: ReactNode; wide?: boolean }) {
  return (
    <section className={`card stat${wide ? " stat--wide" : ""}`}>
      <h2 className="stat__label">{label}</h2>
      {value !== undefined && <p className="stat__value">{value}</p>}
      {children}
    </section>
  );
}

function HeroStats({ hero, leagueName }: { hero: Hero; leagueName: string }) {
  const { home_ppg, away_ppg, home_edge, home_edge_ci, league_home_edge, best_season } = hero;
  return (
    <>
      <div className="stat-grid">
        {home_edge !== null && (
          <Stat
            label="Extra points per game at home"
            value={
              <>
                <Count value={home_edge} format={fmtSigned} /> <span className="stat__unit">home minus away</span>
              </>
            }
            wide
          >
            <EdgeVsLeague edge={home_edge} ci={home_edge_ci} league={league_home_edge} />
            <p className="stat__note">
              {home_edge_ci && (
                <>
                  Likely range (95% interval) {fmtSigned(home_edge_ci[0])} to {fmtSigned(home_edge_ci[1])}.{" "}
                </>
              )}
              {league_home_edge !== null && (
                <>
                  <span className="league-text">League average {fmtSigned(league_home_edge)}</span> in the same
                  seasons.
                </>
              )}
            </p>
          </Stat>
        )}

        {home_ppg !== null && away_ppg !== null && (
          <Stat label="Points per game">
            <dl className="pair">
              <div>
                <dt>Home</dt>
                <dd className="stat__value">
                  <Count value={home_ppg} format={fmt2} />
                </dd>
              </div>
              <div>
                <dt>Away</dt>
                <dd className="stat__value stat__value--soft">
                  <Count value={away_ppg} format={fmt2} />
                </dd>
              </div>
            </dl>
            <PpgDumbbell home={home_ppg} away={away_ppg} />
          </Stat>
        )}

        <Stat label="Games" value={<Count value={hero.matches} format={(n) => fmtInt(Math.round(n))} />}>
          <RecordBar {...hero.record} />
        </Stat>

        <Stat
          label="Rank for home boost"
          value={
            hero.home_edge_rank !== null ? (
              <>
                <Count
                  value={hero.home_edge_rank}
                  from={hero.home_edge_rank_of}
                  format={(n) => ordinal(Math.max(1, Math.round(n)))}
                />{" "}
                <span className="stat__unit">of {hero.home_edge_rank_of}</span>
              </>
            ) : (
              <span className="stat__value--muted">Not ranked</span>
            )
          }
        >
          <p className="stat__note">
            {hero.home_edge_rank !== null
              ? `Out of the ${hero.home_edge_rank_of} clubs with 5 or more finished ${leagueName} seasons (1st = biggest home boost).`
              : `Ranking needs 5 or more finished seasons in ${theLeague(leagueName)}; ${plural(hero.home_edge_rank_of, "club")} qualify.`}
          </p>
        </Stat>

        <Stat label="Best season" value={best_season ? best_season.season : "—"}>
          {best_season && (
            <p className="stat__note">
              Finished {ordinal(best_season.pos)} with {best_season.pts} points from {best_season.P} games (
              {fmt2(best_season.ppg)} per game, the club’s highest here).
            </p>
          )}
          <p className="stat__note">
            <strong className="stat__inline">
              <Count value={hero.first_places} format={(n) => plural(Math.round(n), "first place")} />
            </strong>{" "}
            <span title={hero.first_places_note}>(finished top of the table on the pitch).</span>
          </p>
        </Stat>
      </div>
      <p className="glossary muted small">
        <strong>Extra points per game at home</strong> = points per home game minus points per away game (3 for a win, 1
        for a draw). Likely ranges are 95% bootstrap intervals. Finished seasons only; the season in progress is left
        out.{" "}
        {hero.first_places_note}
      </p>
    </>
  );
}

function ChapterIndex({ data, keys, title, note }: { data: ClubFile; keys: ChapterKey[]; title: string; note: string }) {
  return (
    <section className="chapters" aria-labelledby="chapters-h">
      <div className="chapters__head">
        <h2 id="chapters-h">{title}</h2>
        <p className="muted small">{note}</p>
      </div>
      <ol className="chapter-list">
        {CHAPTERS.filter((c) => keys.includes(c.key)).map(({ key, label, title }) => {
          const ch = data[key];
          return (
            <li key={key} id={`chapter-${key}`} className={`chapter-item chapter-item--${ch.status}`}>
              <span className="chapter-item__n">{label}</span>
              <span className="chapter-item__body">
                <span className="chapter-item__title">{title}</span>
                {ch.status === "not_available" && "reason" in ch && ch.reason && (
                  <span className="chapter-item__reason">{ch.reason}</span>
                )}
              </span>
              <StatusChip status={ch.status} />
            </li>
          );
        })}
      </ol>
    </section>
  );
}

function ClubSources({ data }: { data: ClubFile }) {
  return (
    <section className="club-sources" aria-labelledby="src-h">
      <h2 id="src-h" className="small-h">
        Sources for this page
      </h2>
      <ul className="plain-list small">
        {data.sources.map((s) => (
          <li key={s.name}>
            <a href={s.url} target="_blank" rel="noopener">
              {s.name}
            </a>{" "}
            <span className="muted">
              — {s.role}. {s.licence}.
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
}
