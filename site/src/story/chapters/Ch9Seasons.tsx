import type { Ch9, ClubFile } from "../../data/types";
import { Legend } from "../../charts/core";
import { SeasonChart } from "../../charts/SeasonChart";
import { fmt2, fmtSigned, ordinal, plural } from "../../lib/format";
import { startYear } from "../../lib/season";
import { Chapter, type StoryCtx } from "../Chapter";
import { Scrolly, type StepDef } from "../Scrolly";
import { whole } from "../plain";
import { C } from "../text";

type K = "position" | "venue" | "now";

export function Ch9Seasons({ ch, ctx }: { ch: ClubFile["ch9"]; ctx: StoryCtx }) {
  const headline = `Where did ${ctx.club.name} finish each season?`;
  const lede = <>Their final league position every season, and how their home and away results compared year by year.</>;
  if (ch.status === "not_available")
    return <Chapter id="ch9" status={ch.status} reason={ch.reason} lede={lede} headline={headline} />;
  return (
    <Chapter
      id="ch9"
      status={ch.status}
      lede={lede}
      headline={headline}
      sample={`there ${ch.by_season.length === 1 ? "is only one finished season" : `are only ${plural(ch.by_season.length, "finished season")}`} here, so there’s little of a trend to see.`}
      foot={<>{ch.note} Seasons that were cut short are drawn hollow.</>}
    >
      <Ch9Story d={ch} ctx={ctx} />
      <SeasonTable d={ch} ctx={ctx} />
    </Chapter>
  );
}

function Ch9Story({ d, ctx }: { d: Ch9; ctx: StoryCtx }) {
  const { club } = ctx;
  const rows = d.by_season;
  const best = rows.reduce((a, b) => (b.pos < a.pos ? b : a), rows[0]!);
  const worst = rows.reduce((a, b) => (b.pos > a.pos ? b : a), rows[0]!);
  const firsts = rows.filter((r) => r.pos === 1).length;
  const homeBetter = rows.filter((r) => r.home_ppg > r.away_ppg).length;
  const cur = d.current;
  const years = rows.map((r) => startYear(r.season));
  const first = Math.min(...years);
  const lastDone = Math.max(...years);
  const maxTeams = Math.max(...rows.map((r) => r.teams), cur?.teams ?? 0);

  const steps: StepDef<K>[] = [
    {
      key: "position",
      title: "League position",
      big: {
        value: best.pos,
        from: maxTeams,
        format: (n: number) => ordinal(Math.max(1, Math.round(n))),
        unit: rows.length === 1 ? `place in their one season here (${best.season})` : `best finish (${best.season})`,
      },
      plain: (
        <>
          {rows.length === 1 ? (
            <>
              In {best.season} {club.name} finished {ordinal(best.pos)} of {best.teams}.{" "}
            </>
          ) : (
            <>
              Over {plural(rows.length, "season")} {club.name} finished anywhere from {ordinal(best.pos)} to{" "}
              {ordinal(worst.pos)}.{" "}
            </>
          )}
          {firsts > 0 ? (
            <>They finished top {firsts === 1 ? "once" : `${firsts} times`} (ringed on the chart).</>
          ) : (
            <>They never finished top here.</>
          )}
          {lastDone - first + 1 > rows.length && <> Gaps in the line are seasons spent outside {ctx.theLeague}.</>}
        </>
      ),
      nerd: (
        <p>
          Best: <C>{ordinal(best.pos)}</C> ({best.season}); worst: <C>{ordinal(worst.pos)}</C> ({worst.season}); first places:{" "}
          {firsts}. Champions in {best.season}: {ctx.nameOf(best.champion)} ({best.champion_pts} points).
        </p>
      ),
    },
  ];
  if (rows.length >= 2)
    steps.push({
      key: "venue",
      title: "Home and away, each season",
      big: { value: homeBetter, format: whole, unit: `of ${rows.length} seasons with more points per game at home than away` },
      plain: <>The gap between the two lines is how much better (or worse) {club.name} did at home that season.</>,
      nerd: (
        <p>
          Seasons with home points per match above away: {homeBetter} of {rows.length}. Every season’s figures are in the table
          below.
        </p>
      ),
    });
  if (cur)
    steps.push({
      key: "now",
      title: `${cur.season} so far`,
      big: {
        value: cur.pos,
        from: cur.teams,
        format: (n: number) => ordinal(Math.max(1, Math.round(n))),
        unit: `of ${cur.teams}, after ${plural(cur.P, "game")}`,
      },
      plain: (
        <>
          That’s {cur.Pts} points so far ({fmt2(cur.ppg)} a game). This comes from the weekly data update, not live scores,
          and the season in progress isn’t used anywhere else in the story.
        </>
      ),
    });

  return (
    <Scrolly
      steps={steps}
      label={`Chart: ${club.name}'s final league position and points per game at home and away, season by season.`}
      legend={(k) =>
        k === "venue" ? (
          <Legend
            items={[
              { kind: "club", label: "Points per game at home" },
              { kind: "club-dash", label: "Away" },
            ]}
          />
        ) : (
          <Legend
            items={[
              { kind: "club", label: "Final position" },
              ...(k === "now" ? [{ kind: "club-hollow" as const, label: "This season so far" }] : []),
            ]}
          />
        )
      }
      render={(k, size) => {
        if (k === "venue")
          return (
            <SeasonChart
              size={size}
              years={[first, lastDone]}
              domain={[0, 3]}
              yTicks={[0, 1, 2, 3]}
              yFormat={(v) => String(v)}
              yLabel="Points per game"
              series={[
                { key: "home", kind: "club", points: rows.map((r) => ({ year: startYear(r.season), v: r.home_ppg, hollow: r.short_season })) },
                { key: "away", kind: "club-alt", points: rows.map((r) => ({ year: startYear(r.season), v: r.away_ppg })) },
              ]}
            />
          );
        const now = k === "now" && cur;
        const lastYear = now ? startYear(cur.season) : lastDone;
        const ticks = [1, 5, 10, 15, 20, 24].filter((t) => t <= maxTeams);
        if (ticks.at(-1) !== maxTeams && maxTeams - (ticks.at(-1) ?? 0) > 2) ticks.push(maxTeams);
        return (
          <SeasonChart
            size={size}
            years={[first, lastYear]}
            domain={[0.5, maxTeams + 0.5]}
            invert
            yTicks={ticks}
            yFormat={ordinal}
            yLabel="Final league position"
            series={[
              {
                key: "pos",
                kind: "club",
                points: rows.map((r) => ({ year: startYear(r.season), v: r.pos, hollow: r.short_season, ring: r.pos === 1 })),
              },
              ...(now ? [{ key: "cur", kind: "club-alt" as const, points: [{ year: startYear(cur.season), v: cur.pos }] }] : []),
            ]}
            callouts={
              now
                ? [{ key: "cur", year: startYear(cur.season), v: cur.pos, text: `${ordinal(cur.pos)} after ${cur.P}` }]
                : []
            }
          />
        );
      }}
    />
  );
}

function SeasonTable({ d, ctx }: { d: Ch9; ctx: StoryCtx }) {
  return (
    <details className="season-table">
      <summary>All {plural(d.by_season.length, "season")} as a table</summary>
      <div className="table-scroll" tabIndex={0} role="region" aria-label={`${ctx.club.name}: every season as a table`}>
        <table>
          <caption className="sr-only">{ctx.club.name}: final table position and record by season</caption>
          <thead>
            <tr>
              <th scope="col">Season</th>
              <th scope="col">Position</th>
              <th scope="col">Played</th>
              <th scope="col">Won</th>
              <th scope="col">Drawn</th>
              <th scope="col">Lost</th>
              <th scope="col">Scored</th>
              <th scope="col">Let in</th>
              <th scope="col">Points</th>
              <th scope="col">Points per game at home</th>
              <th scope="col">Away</th>
              <th scope="col">Extra at home</th>
              <th scope="col" className="left">
                Champions
              </th>
            </tr>
          </thead>
          <tbody>
            {[...d.by_season].reverse().map((r) => (
              <tr key={r.season} className={r.pos === 1 ? "is-first" : undefined}>
                <th scope="row">
                  {r.season}
                  {r.short_season && <span title="Shortened season"> *</span>}
                </th>
                <td>
                  {r.pos}
                  <span className="muted">/{r.teams}</span>
                </td>
                <td>{r.P}</td>
                <td>{r.W}</td>
                <td>{r.D}</td>
                <td>{r.L}</td>
                <td>{r.GF}</td>
                <td>{r.GA}</td>
                <td>
                  <strong>{r.Pts}</strong>
                </td>
                <td>{fmt2(r.home_ppg)}</td>
                <td>{fmt2(r.away_ppg)}</td>
                <td>{fmtSigned(r.home_edge)}</td>
                <td className="left">
                  {ctx.nameOf(r.champion)} <span className="muted">({r.champion_pts})</span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="muted small">* Season cut short.</p>
    </details>
  );
}
