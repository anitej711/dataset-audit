import { useDeferredValue, useRef, useState } from "react";
import type { ClubFile, E2, H2H } from "../../data/types";
import { Badge } from "../../components/Badge";
import { href } from "../../router";
import { fmt2, plural, searchKey } from "../../lib/format";
import { Chapter, type StoryCtx } from "../Chapter";
import { C } from "../text";
import { Lead } from "../Scrolly";
import { whole } from "../plain";
import { useStaggerIn } from "../../anim/react";

type Sort = "played" | "best" | "worst" | "name";
const SORTS: { key: Sort; label: string }[] = [
  { key: "played", label: "Most played" },
  { key: "best", label: "Best record" },
  { key: "worst", label: "Worst record" },
  { key: "name", label: "A–Z" },
];
const PAGE = 24;

export function E2HeadToHead({ ch, ctx, leagueSlug }: { ch: ClubFile["e2"]; ctx: StoryCtx; leagueSlug: string }) {
  const headline = `Who did ${ctx.club.name} do best and worst against?`;
  const lede = <>Every team {ctx.club.name} played in {ctx.theLeague}, with their record against each.</>;
  if (ch.status === "not_available")
    return <Chapter id="e2" status={ch.status} reason={ch.reason} lede={lede} headline={headline} />;
  return (
    <Chapter
      id="e2"
      status={ch.status}
      lede={lede}
      headline={headline}
      foot={<>Finished seasons only. Points per game: 3 for a win, 1 for a draw. The big number on each tile is points per game.</>}
    >
      <E2Body d={ch} ctx={ctx} leagueSlug={leagueSlug} />
    </Chapter>
  );
}

function E2Body({ d, ctx, leagueSlug }: { d: E2; ctx: StoryCtx; leagueSlug: string }) {
  const { club } = ctx;
  const [sort, setSort] = useState<Sort>("played");
  const [query, setQuery] = useState("");
  const [all, setAll] = useState(false);
  const q = searchKey(useDeferredValue(query));

  const opps = d.opponents;
  const maxP = Math.max(...opps.map((o) => o.P));
  const minP = Math.min(10, maxP);
  const regular = opps.filter((o) => o.P >= minP);
  const best = regular.reduce((a, b) => (b.ppg > a.ppg ? b : a), regular[0]!);
  const worst = regular.reduce((a, b) => (b.ppg < a.ppg ? b : a), regular[0]!);

  const cmp: Record<Sort, (a: H2H, b: H2H) => number> = {
    played: (a, b) => b.P - a.P || a.opp.localeCompare(b.opp),
    best: (a, b) => b.ppg - a.ppg || b.P - a.P,
    worst: (a, b) => a.ppg - b.ppg || b.P - a.P,
    name: (a, b) => ctx.nameOf(a.opp).localeCompare(ctx.nameOf(b.opp), "en-GB"),
  };
  const shown = opps.filter((o) => !q || searchKey(`${ctx.nameOf(o.opp)} ${o.opp}`).includes(q)).sort(cmp[sort]);
  const visible = all || q ? shown : shown.slice(0, PAGE);
  const grid = useRef<HTMLUListElement>(null);
  useStaggerIn(grid, ":scope > li", { step: 30 });

  return (
    <div className="h2h">
      <Lead
        title="Opponents"
        big={{ value: opps.length, format: whole, unit: `different teams played in ${ctx.theLeague}` }}
        plain={
          <>
            Of the teams they met at least {plural(minP, "time")}, {club.name} did best against {ctx.nameOf(best.opp)} (
            {fmt2(best.ppg)} points a game) and worst against {ctx.nameOf(worst.opp)} ({fmt2(worst.ppg)}).
          </>
        }
        nerd={
          <p>
            Best record (at least {plural(minP, "match", "matches")}): <C>{ctx.nameOf(best.opp)}</C>, {fmt2(best.ppg)} points per
            match from {best.P}. Worst: <C>{ctx.nameOf(worst.opp)}</C>, {fmt2(worst.ppg)} from {worst.P}.
          </p>
        }
      />
      <div className="h2h__controls">
        <div className="seg" role="group" aria-label="Sort opponents">
          {SORTS.map((s) => (
            <button key={s.key} type="button" className="seg__btn" aria-pressed={sort === s.key} onClick={() => setSort(s.key)}>
              {s.label}
            </button>
          ))}
        </div>
        <label className="h2h__search">
          <span className="sr-only">Find an opponent</span>
          <input type="search" placeholder="Find an opponent" value={query} onChange={(e) => setQuery(e.target.value)} />
        </label>
      </div>
      <p className="sr-only" role="status" aria-live="polite">
        {q ? `${shown.length} opponents match.` : ""}
      </p>
      {shown.length === 0 ? (
        <p className="muted">No opponent matches “{query}”.</p>
      ) : (
        <ul className="h2h__grid" ref={grid}>
          {visible.map((o) => (
            <Tile key={o.opp} o={o} ctx={ctx} leagueSlug={leagueSlug} />
          ))}
        </ul>
      )}
      {!q && shown.length > PAGE && (
        <button type="button" className="btn h2h__more" onClick={() => setAll((v) => !v)} aria-expanded={all}>
          {all ? "Show fewer" : `Show all ${shown.length} opponents`}
        </button>
      )}
    </div>
  );
}

function Tile({ o, ctx, leagueSlug }: { o: H2H; ctx: StoryCtx; leagueSlug: string }) {
  const lc = ctx.clubOf(o.opp);
  const name = ctx.nameOf(o.opp);
  const body = (
    <>
      <span className="h2h__top">
        {lc ? (
          <Badge slug={lc.slug} name={lc.name} primary={lc.primary} secondary={lc.secondary} monogram={lc.monogram} size={30} decorative />
        ) : (
          <span className="h2h__nobadge" aria-hidden="true" />
        )}
        <span className="h2h__name">{name}</span>
        <span className="h2h__ppg" title="Points per match">
          {fmt2(o.ppg)}
        </span>
      </span>
      <span className="recbar h2h__bar" role="img" aria-label={`${o.W} won, ${o.D} drawn, ${o.L} lost`}>
        <span className="recbar__seg rec--w" style={{ flexGrow: o.W }} />
        <span className="recbar__seg rec--d" style={{ flexGrow: o.D }} />
        <span className="recbar__seg rec--l" style={{ flexGrow: o.L }} />
      </span>
      <span className="h2h__meta">
        {o.P} games: {o.W} won, {o.D} drawn, {o.L} lost · goals {o.GF}–{o.GA}
        <span className="muted"> · last {o.last_season}</span>
      </span>
      <span className="h2h__venue muted">
        Points per game at home {o.home_ppg === null ? "–" : fmt2(o.home_ppg)}, away {o.away_ppg === null ? "–" : fmt2(o.away_ppg)}
      </span>
    </>
  );
  return (
    <li>
      {lc ? (
        <a className="card card--link h2h__tile" href={href.club(leagueSlug, lc.slug)}>
          {body}
        </a>
      ) : (
        <div className="card h2h__tile">{body}</div>
      )}
    </li>
  );
}
