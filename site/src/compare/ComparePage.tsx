import { useDeferredValue, useEffect, useState } from "react";
import { api, useResource } from "../data/api";
import type { LeagueClub } from "../data/types";
import { href, type ClubRef } from "../router";
import { plural, searchKey, seasonSpan } from "../lib/format";
import { Badge } from "../components/Badge";
import { Breadcrumbs, Page } from "../components/Layout";
import { ErrorCard, Loading, Skeleton } from "../components/States";
import { ClubHead, Comparison } from "./Comparison";

export default function ComparePage({ a, b }: { a?: ClubRef; b?: ClubRef }) {
  return (
    <Page>
      <Breadcrumbs items={[{ label: "Leagues", to: href.home() }, { label: "Compare clubs" }]} />
      <header className="cmp-head">
        <p className="eyebrow">Compare</p>
        <h1 className="cmp-head__title" tabIndex={-1} data-autofocus>
          Compare two clubs
        </h1>
        <p className="muted cmp-head__lede">
          The same figures as the club pages, side by side. Clubs can be from different leagues: each one is measured
          against its own league over its own seasons.
        </p>
      </header>

      <div className="cmp-slots">
        <Slot side="a" me={a} other={b} />
        {a && b ? (
          <a className="btn cmp-swap" href={href.compare(b, a)} aria-label="Swap the two clubs" title="Swap">
            ⇄
          </a>
        ) : (
          <span className="cmp-swap cmp-swap--off" aria-hidden="true">
            v
          </span>
        )}
        <Slot side="b" me={b} other={a} />
      </div>

      {a && b ? <Loaded a={a} b={b} /> : <Title a={a} />}
    </Page>
  );
}

function Title({ a }: { a?: ClubRef }) {
  useEffect(() => {
    document.title = `Compare clubs · Football analytics`;
  }, [a]);
  return null;
}

function Loaded({ a, b }: { a: ClubRef; b: ClubRef }) {
  const ra = useResource(`club:${a.league}/${a.club}`, () => api.club(a.league, a.club));
  const rb = useResource(`club:${b.league}/${b.club}`, () => api.club(b.league, b.club));
  const names = ra.state === "ready" && rb.state === "ready" ? `${ra.data.club.name} v ${rb.data.club.name}` : null;
  useEffect(() => {
    document.title = names ? `${names} · Compare · Football analytics` : "Compare clubs · Football analytics";
  }, [names]);

  if (ra.state === "error" || rb.state === "error") {
    const bad = ra.state === "error" ? ra : rb.state === "error" ? rb : null;
    if (bad && bad.state === "error" && bad.error.kind !== "not_found")
      return <ErrorCard error={bad.error} onRetry={bad.retry} what="a club for the comparison" />;
    return null; // not found: the slot above says so and offers a chooser
  }
  if (ra.state !== "ready" || rb.state !== "ready")
    return (
      <Loading what="the comparison">
        <div className="cmp-skel">
          {Array.from({ length: 6 }, (_, i) => (
            <Skeleton key={i} lines={1} />
          ))}
        </div>
      </Loading>
    );
  return <Comparison a={ra.data} b={rb.data} />;
}

/** One side of the comparison: the chosen club (with Change), or a chooser. */
function Slot({ side, me, other }: { side: "a" | "b"; me?: ClubRef; other?: ClubRef }) {
  const [changing, setChanging] = useState(false);
  // Close the chooser once a club has been picked.
  const key = me ? `${me.league}/${me.club}` : "";
  useEffect(() => setChanging(false), [key]);

  const link = (pick: ClubRef) => (side === "a" ? href.compare(pick, other) : href.compare(other, pick));
  const title = side === "a" ? "First club" : other ? "Compare with" : "Second club";

  if (side === "b" && !other)
    return (
      <div className="card cmp-slot cmp-slot--empty">
        <p className="muted">Pick the first club, then the one to compare it with.</p>
      </div>
    );
  if (!me || changing)
    return (
      <div className="card cmp-slot">
        <div className="cmp-slot__top">
          <h2 className="small-h">{title}</h2>
          {changing && (
            <button type="button" className="btn btn--small" onClick={() => setChanging(false)}>
              Cancel
            </button>
          )}
        </div>
        <Chooser initialLeague={me?.league ?? other?.league ?? "premier-league"} link={link} exclude={other} />
      </div>
    );
  return <Chosen side={side} me={me} onChange={() => setChanging(true)} link={link} other={other} />;
}

function Chosen({
  side,
  me,
  onChange,
  link,
  other,
}: {
  side: "a" | "b";
  me: ClubRef;
  onChange: () => void;
  link: (r: ClubRef) => string;
  other?: ClubRef;
}) {
  const r = useResource(`club:${me.league}/${me.club}`, () => api.club(me.league, me.club));
  if (r.state === "loading")
    return (
      <div className="card cmp-slot" aria-busy="true">
        <Skeleton lines={2} />
      </div>
    );
  if (r.state === "error")
    return (
      <div className="card cmp-slot">
        <p className="state__title small">
          {r.error.kind === "not_found" ? `No club at “${me.league}/${me.club}”.` : "Couldn’t load this club."}
        </p>
        {r.error.kind === "not_found" ? (
          <Chooser initialLeague={other?.league ?? "premier-league"} link={link} exclude={other} />
        ) : (
          <button type="button" className="btn" onClick={r.retry}>
            Try again
          </button>
        )}
      </div>
    );
  return (
    <div className="card cmp-slot cmp-slot--chosen">
      <ClubHead c={r.data} side={side} />
      <button type="button" className="btn btn--small" onClick={onChange}>
        Change
      </button>
    </div>
  );
}

const byName = (x: LeagueClub, y: LeagueClub) => x.name.localeCompare(y.name, "en-GB", { sensitivity: "base" });

/** League select + search; every option is a link, so the choice lives in the address. */
function Chooser({ initialLeague, link, exclude }: { initialLeague: string; link: (r: ClubRef) => string; exclude?: ClubRef }) {
  const index = useResource("index", api.index);
  const [league, setLeague] = useState(initialLeague);
  const lr = useResource(`league:${league}`, () => api.league(league));
  const [query, setQuery] = useState("");
  const q = searchKey(useDeferredValue(query));

  const clubs =
    lr.state === "ready"
      ? lr.data.clubs
          .filter((c) => !(exclude && exclude.league === league && exclude.club === c.slug))
          .filter((c) => c.n_seasons > 0)
          .filter((c) => !q || searchKey(`${c.name} ${c.fd_name}`).includes(q))
      : [];
  const current = clubs.filter((c) => c.in_current_season).sort(byName);
  const former = clubs.filter((c) => !c.in_current_season).sort(byName);
  const list = [...current, ...former];

  return (
    <div className="chooser">
      <div className="chooser__fields">
        <label>
          <span className="chooser__lab">League</span>
          <select value={league} onChange={(e) => setLeague(e.target.value)}>
            {index.state === "ready" ? (
              index.data.leagues.map((l) => (
                <option key={l.slug} value={l.slug}>
                  {l.name} ({l.country})
                </option>
              ))
            ) : (
              <option value={league}>{league}</option>
            )}
          </select>
        </label>
        <label>
          <span className="chooser__lab">Club</span>
          <input type="search" placeholder="Search clubs" value={query} onChange={(e) => setQuery(e.target.value)} autoComplete="off" />
        </label>
      </div>
      {lr.state === "loading" && <Skeleton lines={4} />}
      {lr.state === "error" && <ErrorCard error={lr.error} onRetry={lr.retry} what="this league" />}
      {lr.state === "ready" && (
        <>
          <p className="sr-only" role="status" aria-live="polite">
            {q ? `${list.length} clubs match.` : ""}
          </p>
          {list.length === 0 ? (
            <p className="muted small">No club with a completed season here matches “{query}”.</p>
          ) : (
            <ul className="chooser__list">
              {list.map((c, i) => (
                <li key={c.slug}>
                  {i === current.length && current.length > 0 && <span className="chooser__sep">Former clubs</span>}
                  <a href={link({ league, club: c.slug })} className="chooser__opt">
                    <Badge slug={c.slug} name={c.name} primary={c.primary} secondary={c.secondary} monogram={c.monogram} size={26} decorative />
                    <span className="chooser__text">
                      <span className="chooser__name">{c.name}</span>
                      <span className="muted small">
                        {plural(c.n_seasons, "season")} · <span className="nowrap">{seasonSpan(c.seasons[0], c.seasons[1])}</span>
                      </span>
                    </span>
                  </a>
                </li>
              ))}
            </ul>
          )}
        </>
      )}
    </div>
  );
}
