import type { Ch9, ClubFile } from "../../data/types";
import { Legend } from "../../charts/core";
import { SeasonChart } from "../../charts/SeasonChart";
import { fmt2, fmtSigned, ordinal, plural } from "../../lib/format";
import { startYear } from "../../lib/season";
import { Chapter, type StoryCtx } from "../Chapter";
import { Scrolly, type StepDef } from "../Scrolly";
import { C } from "../text";

type K = "position" | "venue" | "now";

export function Ch9Seasons({ ch, ctx }: { ch: ClubFile["ch9"]; ctx: StoryCtx }) {
  const lede = <>Where {ctx.club.name} finished each season, and how home and away form compared year by year.</>;
  if (ch.status === "not_available") return <Chapter id="ch9" status={ch.status} reason={ch.reason} lede={lede} />;
  return (
    <Chapter
      id="ch9"
      status={ch.status}
      lede={lede}
      sample={`Only ${plural(ch.by_season.length, "completed season")} here, so there is little of a trend to see.`}
      foot={<>{ch.note} Shortened seasons are drawn hollow.</>}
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
      body: (
        <>
          <p>
            {rows.length === 1 ? (
              <>
                In their one season here ({best.season}), {club.name} finished <C>{ordinal(best.pos)}</C> of {best.teams}.{" "}
              </>
            ) : (
              <>
                In {plural(rows.length, "season")}, {club.name} finished between <C>{ordinal(best.pos)}</C> ({best.season}) and{" "}
                <C>{ordinal(worst.pos)}</C> ({worst.season}).{" "}
              </>
            )}
            {firsts > 0 ? (
              <>
                They finished top <C>{firsts === 1 ? "once" : `${firsts} times`}</C> (ringed).
              </>
            ) : (
              <>The best season’s champions were {ctx.nameOf(best.champion)} ({best.champion_pts} points).</>
            )}
          </p>
          {lastDone - first + 1 > rows.length && (
            <p className="step__aside">Gaps in the line are seasons spent outside {ctx.theLeague}.</p>
          )}
        </>
      ),
    },
  ];
  if (rows.length >= 2)
    steps.push({
      key: "venue",
      title: "Home and away, each season",
      body: (
        <p>
          Points per match were higher at home than away in <C>{homeBetter}</C> of {rows.length} seasons. The space between
          the two lines is that season’s home edge.
        </p>
      ),
    });
  if (cur)
    steps.push({
      key: "now",
      title: `${cur.season} so far`,
      body: (
        <>
          <p>
            In the season in progress, {club.name} were <C>{ordinal(cur.pos)}</C> of {cur.teams} after{" "}
            {plural(cur.P, "match", "matches")}, with {cur.Pts} points ({fmt2(cur.ppg)} per match).
          </p>
          <p className="step__aside">From the weekly data refresh, not live. The season in progress is left out of every other figure.</p>
        </>
      ),
    });

  return (
    <Scrolly
      steps={steps}
      label={`League position and home and away points per match for ${club.name}, season by season.`}
      legend={(k) =>
        k === "venue" ? (
          <Legend
            items={[
              { kind: "club", label: "Home points per match" },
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
              yLabel="Points per match"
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
            yLabel="Final position"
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
      <div className="table-scroll">
        <table>
          <caption className="sr-only">{ctx.club.name}: final table position and record by season</caption>
          <thead>
            <tr>
              <th scope="col">Season</th>
              <th scope="col">Pos</th>
              <th scope="col">P</th>
              <th scope="col">W</th>
              <th scope="col">D</th>
              <th scope="col">L</th>
              <th scope="col">GF</th>
              <th scope="col">GA</th>
              <th scope="col">Pts</th>
              <th scope="col">Home ppm</th>
              <th scope="col">Away ppm</th>
              <th scope="col">Home edge</th>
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
      <p className="muted small">ppm = points per match. * shortened season.</p>
    </details>
  );
}
