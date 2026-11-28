import { useRef } from "react";
import { api, prefetch, useResource } from "../data/api";
import { useIntro, Words } from "../anim/react";
import type { LeagueSummary } from "../data/types";
import { href } from "../router";
import { plural } from "../lib/format";
import { ErrorCard, Loading, Skeleton } from "../components/States";
import { Page } from "../components/Layout";

function LeagueCard({ l }: { l: LeagueSummary }) {
  return (
    <li>
      <a
        className="card card--link league-card"
        href={href.league(l.slug)}
        onPointerEnter={() => prefetch(() => api.league(l.slug))}
        onFocus={() => prefetch(() => api.league(l.slug))}
      >
        <span className="league-card__country">
          {l.country} <span aria-hidden="true">· {l.code}</span>
        </span>
        <span className="league-card__name">{l.name}</span>
        <span className="league-card__meta">
          {plural(l.current_clubs, "club")} this season · {l.clubs} in total
        </span>
        <span className="league-card__go" aria-hidden="true">
          →
        </span>
      </a>
    </li>
  );
}

export function LeaguePicker() {
  const index = useResource("index", api.index);
  const title = useRef<HTMLHeadingElement>(null);
  const grid = useRef<HTMLUListElement>(null);
  useIntro(title, grid, index.state === "ready");

  return (
    <Page>
      <section className="intro">
        <p className="eyebrow">Step 1 of 2 · Pick a league</p>
        <h1 className="intro__title" tabIndex={-1} data-autofocus ref={title}>
          <Words text="Home advantage, club by club" auto={false} />
        </h1>
        <p className="intro__lede">
          Choose a league, then a club. Each club gets its own story: how much better it does at home, what changed
          when matches were played behind closed doors, and how it compares with the league average (always shown in
          grey).
        </p>
      </section>

      {index.state === "loading" && (
        <Loading what="leagues">
          <ul className="league-grid">
            {Array.from({ length: 11 }, (_, i) => (
              <li key={i} className="card">
                <Skeleton lines={3} />
              </li>
            ))}
          </ul>
        </Loading>
      )}
      {index.state === "error" && <ErrorCard error={index.error} onRetry={index.retry} what="the league list" />}
      {index.state === "ready" && (
        <section aria-labelledby="leagues-h">
          <h2 id="leagues-h" className="section-h">
            {index.data.leagues.length} leagues
          </h2>
          {/* index.json order: the four English divisions, then Scotland and the continental top flights */}
          <ul className="league-grid" ref={grid}>
            {index.data.leagues.map((l) => (
              <LeagueCard key={l.slug} l={l} />
            ))}
          </ul>
        </section>
      )}
    </Page>
  );
}
