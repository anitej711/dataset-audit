import { useRef } from "react";
import type { ClubFile, E5, RecordMatch, Run } from "../../data/types";
import { Count, useStaggerIn } from "../../anim/react";
import { fmtDate, fmtInt } from "../../lib/format";
import { Chapter, type StoryCtx } from "../Chapter";

export function E5Records({ ch, ctx }: { ch: ClubFile["e5"]; ctx: StoryCtx }) {
  const headline = `${ctx.club.name}’s biggest wins and longest runs`;
  const lede = <>Their best and worst results and longest streaks in {ctx.theLeague}, from game-by-game results.</>;
  if (ch.status === "not_available")
    return <Chapter id="e5" status={ch.status} reason={ch.reason} lede={lede} headline={headline} />;
  return (
    <Chapter
      id="e5"
      status={ch.status}
      lede={lede}
      headline={headline}
      foot={
        <>
          From {ch.from_season} to the latest data, including the season in progress. Source: {ch.source}.{" "}
          {ch.excluded_results > 0
            ? `${fmtInt(ch.excluded_results)} result${ch.excluded_results === 1 ? " was" : "s were"} left out because the sources disagree.`
            : "No results had to be left out."}
        </>
      }
    >
      <E5Body d={ch} ctx={ctx} />
    </Chapter>
  );
}

function MatchCard({ title, r, ctx }: { title: string; r: RecordMatch | null; ctx: StoryCtx }) {
  return (
    <li className="card record">
      <h3 className="record__h">{title}</h3>
      {r ? (
        <>
          <p className="record__big">
            {r.gf}–{r.ga}
          </p>
          <p>
            {r.venue === "home" ? "v" : "at"} {ctx.nameOf(r.opp)}
          </p>
          <p className="muted small">
            {fmtDate(r.date)} · {r.season}
          </p>
        </>
      ) : (
        <p className="muted">None in these seasons.</p>
      )}
    </li>
  );
}

function RunCard({ title, r }: { title: string; r: Run }) {
  return (
    <li className="card record">
      <h3 className="record__h">{title}</h3>
      {r.length > 0 && r.from && r.to ? (
        <>
          <p className="record__big">
            <Count value={r.length} format={(n) => String(Math.round(n))} />{" "}
            <span className="record__unit">{r.length === 1 ? "game" : "games"}</span>
          </p>
          <p className="muted small">
            {fmtDate(r.from)} to {fmtDate(r.to)}
          </p>
        </>
      ) : (
        <p className="muted">None.</p>
      )}
    </li>
  );
}

function E5Body({ d, ctx }: { d: E5; ctx: StoryCtx }) {
  const box = useRef<HTMLDivElement>(null);
  useStaggerIn(box, ".record", { step: 60 });
  return (
    <div className="records" ref={box}>
      <ul className="records__grid" aria-label="Biggest results">
        <MatchCard title="Biggest home win" r={d.biggest_home_win} ctx={ctx} />
        <MatchCard title="Biggest away win" r={d.biggest_away_win} ctx={ctx} />
        <MatchCard title="Heaviest defeat" r={d.heaviest_defeat} ctx={ctx} />
        <MatchCard title="Most goals in a game" r={d.highest_scoring} ctx={ctx} />
      </ul>
      <ul className="records__grid" aria-label="Longest runs">
        <RunCard title="Longest unbeaten run" r={d.longest_unbeaten} />
        <RunCard title="Longest winning run" r={d.longest_winning} />
        <RunCard title="Longest run without a win" r={d.longest_winless} />
        <RunCard title="Longest unbeaten run at home" r={d.longest_home_unbeaten} />
      </ul>
    </div>
  );
}
