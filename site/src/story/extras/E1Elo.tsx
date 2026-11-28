import { scaleLinear } from "d3-scale";
import type { ClubFile, E1 } from "../../data/types";
import { ChartBox, Legend, padDomain } from "../../charts/core";
import { SeasonChart } from "../../charts/SeasonChart";
import { plural } from "../../lib/format";
import { startYear } from "../../lib/season";
import { Chapter, type StoryCtx } from "../Chapter";
import { C, L } from "../text";
import { Numbers, or } from "../Numbers";
import { Lead } from "../Scrolly";
import { Term } from "../Term";

const r0 = (n: number) => Math.round(n).toLocaleString("en-GB");

export function E1Elo({ ch, ctx }: { ch: ClubFile["e1"]; ctx: StoryCtx }) {
  const headline = `How strong was ${ctx.club.name}, season by season?`;
  const lede = (
    <>
      A <Term k="elo">strength rating</Term> that goes up when a team does better than expected and down when it does
      worse. Here is {ctx.club.name}’s at the end of each season, against the league’s middle and top.
    </>
  );
  if (ch.status === "not_available")
    return <Chapter id="e1" status={ch.status} reason={ch.reason} lede={lede} headline={headline} />;
  return (
    <Chapter
      id="e1"
      status={ch.status}
      lede={lede}
      headline={headline}
      sample={`there ${ch.by_season.length === 1 ? "is only one season" : `are only ${plural(ch.by_season.length, "season")}`} of ratings here, so there’s little of a trend.`}
      foot={<>{ch.note} Ratings are within this league only, so they can’t be compared across leagues.</>}
    >
      <E1Body d={ch} ctx={ctx} />
      <Numbers
        caption={`${ctx.club.name}: end-of-season Elo rating with the league median and highest`}
        head={["Season", "Rating (Elo)", "League middle", "League’s highest"]}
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
      <Lead
        title="Strength rating"
        big={{ value: peak.elo, format: r0, from: Math.min(peak.elo, 1000), unit: `highest rating, at the end of ${peak.season}` }}
        plain={
          <>
            Their latest rating is {r0(last.elo)}
            {last.season === current ? " (this season so far)" : ""}
            {lg.get(last.season) && <>, where a middle-of-the-table team sits around {r0(lg.get(last.season)!.median)}</>}.{" "}
            {ctx.league &&
              (tops > 0
                ? `${club.name} ended ${tops === 1 ? "one season" : `${tops} seasons`} as the league’s highest-rated team.`
                : `${club.name} never ended a finished season as the league’s highest-rated team.`)}
          </>
        }
        nerd={
          <p>
            End-of-season <Term k="elo">Elo</Term>: peak <C>{r0(peak.elo)}</C> ({peak.season}), latest <C>{r0(last.elo)}</C> (
            {last.season}){lg.get(last.season) && <>; league median <L>{r0(lg.get(last.season)!.median)}</L>, highest <L>{r0(lg.get(last.season)!.max)}</L></>}
            . {d.note}
          </p>
        }
      />
      <figure className="extra__figure">
        <Legend
          items={[
            { kind: "club", label: club.name },
            ...(ctx.league
              ? [
                  { kind: "league" as const, label: "Middle of the league" },
                  { kind: "league-dash" as const, label: "League’s highest" },
                ]
              : []),
          ]}
        />
        <div className="extra__chart">
          <ChartBox label={`Chart: ${club.name}'s strength rating at the end of each season, against the middle and the top of the league.`}>
            {(size) => (
              <SeasonChart
                size={size}
                years={[Math.min(...years), Math.max(...years)]}
                domain={y.domain() as [number, number]}
                yTicks={y.ticks(5)}
                yFormat={r0}
                yLabel="Strength rating at the end of the season"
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
