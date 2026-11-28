import { scaleLinear } from "d3-scale";
import type { ClubFile, E1 } from "../../data/types";
import { ChartBox, Legend, padDomain } from "../../charts/core";
import { SeasonChart } from "../../charts/SeasonChart";
import { plural } from "../../lib/format";
import { startYear } from "../../lib/season";
import { Chapter, type StoryCtx } from "../Chapter";
import { C, L } from "../text";
import { Numbers, or } from "../Numbers";

const r0 = (n: number) => Math.round(n).toLocaleString("en-GB");

export function E1Elo({ ch, ctx }: { ch: ClubFile["e1"]; ctx: StoryCtx }) {
  const lede = (
    <>
      An Elo rating rises when a club does better than expected in a match and falls when it does worse; surprises move it
      more. This is {ctx.club.name}’s rating at the end of each season, against the league’s middle and top.
    </>
  );
  if (ch.status === "not_available") return <Chapter id="e1" status={ch.status} reason={ch.reason} lede={lede} />;
  return (
    <Chapter
      id="e1"
      status={ch.status}
      lede={lede}
      sample={`Only ${plural(ch.by_season.length, "season")} of ratings here, so there is little of a trend.`}
      foot={<>{ch.note} Ratings are within this league only, so they can’t be compared across leagues.</>}
    >
      <E1Body d={ch} ctx={ctx} />
      <Numbers
        caption={`${ctx.club.name}: end-of-season Elo rating with the league median and highest`}
        head={["Season", "Elo", "League median", "League’s highest"]}
        rows={ch.by_season.map((r) => {
          const l = ctx.league?.elo.find((e) => e.season === r.season);
          return [r.season, r0(r.elo), or(l?.median, r0), or(l?.max, r0)];
        })}
      />
    </Chapter>
  );
}

function E1Body({ d, ctx }: { d: E1; ctx: StoryCtx }) {
  const { club } = ctx;
  const current = ctx.league?.current_season;
  const rows = d.by_season;
  const lg = new Map((ctx.league?.elo ?? []).map((e) => [e.season, e]));
  const done = rows.filter((r) => r.season !== current);
  const peak = (done.length ? done : rows).reduce((a, b) => (b.elo > a.elo ? b : a), rows[0]!);
  const last = rows.at(-1)!;
  const tops = done.filter((r) => {
    const l = lg.get(r.season);
    return l && r.elo >= l.max - 0.01;
  }).length;
  const years = rows.map((r) => startYear(r.season));
  const vals = [...rows.map((r) => r.elo), ...rows.flatMap((r) => [lg.get(r.season)?.median, lg.get(r.season)?.max])];
  const y = scaleLinear().domain(padDomain(vals, [], 0.08, 60)).nice();

  return (
    <div className="extra">
      <div className="extra__text">
        <p>
          Peak: <C>{r0(peak.elo)}</C> at the end of {peak.season}. Latest: <C>{r0(last.elo)}</C> ({last.season}
          {last.season === current ? ", so far" : ""})
          {lg.get(last.season) && (
            <>
              , against a league median of <L>{r0(lg.get(last.season)!.median)}</L>
            </>
          )}
          .
        </p>
        {ctx.league && (
          <p className="muted">
            {tops > 0 ? (
              <>
                {club.name} ended <C>{tops === 1 ? "one season" : `${tops} seasons`}</C> with the league’s highest rating.
              </>
            ) : (
              <>{club.name} never ended a completed season with the league’s highest rating.</>
            )}
          </p>
        )}
      </div>
      <figure className="extra__figure">
        <Legend
          items={[
            { kind: "club", label: club.name },
            ...(ctx.league
              ? [
                  { kind: "league" as const, label: "League median" },
                  { kind: "league-dash" as const, label: "League’s highest" },
                ]
              : []),
          ]}
        />
        <div className="extra__chart">
          <ChartBox label={`${club.name}'s end-of-season Elo rating against the league median and highest rating.`}>
            {(size) => (
              <SeasonChart
                size={size}
                years={[Math.min(...years), Math.max(...years)]}
                domain={y.domain() as [number, number]}
                yTicks={y.ticks(5)}
                yFormat={r0}
                yLabel="Elo rating, end of season"
                series={[
                  ...(ctx.league
                    ? [
                        {
                          key: "max",
                          kind: "league-alt" as const,
                          dots: false,
                          points: rows.map((r) => ({ year: startYear(r.season), v: lg.get(r.season)?.max ?? null })),
                        },
                        {
                          key: "med",
                          kind: "league" as const,
                          dots: false,
                          points: rows.map((r) => ({ year: startYear(r.season), v: lg.get(r.season)?.median ?? null })),
                        },
                      ]
                    : []),
                  {
                    key: "club",
                    kind: "club" as const,
                    points: rows.map((r) => ({ year: startYear(r.season), v: r.elo, hollow: r.season === current })),
                  },
                ]}
                tip={(yr) => {
                  const r = rows.find((x) => startYear(x.season) === yr);
                  if (!r) return null;
                  const l = lg.get(r.season);
                  return [
                    `${r.season}${r.season === current ? " (so far)" : ""}`,
                    `${club.name}: ${r0(r.elo)}`,
                    ...(l ? [`League median: ${r0(l.median)}`, `League’s highest: ${r0(l.max)}`] : []),
                  ];
                }}
              />
            )}
          </ChartBox>
        </div>
      </figure>
    </div>
  );
}
