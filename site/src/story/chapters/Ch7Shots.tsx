import { scaleLinear } from "d3-scale";
import type { Ch7, ClubFile } from "../../data/types";
import { Legend, padDomain } from "../../charts/core";
import { DotRows, type DotRow } from "../../charts/DotRows";
import { SeasonChart } from "../../charts/SeasonChart";
import { fmtInt, seasonSpan } from "../../lib/format";
import { startYear } from "../../lib/season";
import { Chapter, type StoryCtx } from "../Chapter";
import { Scrolly, type StepDef } from "../Scrolly";
import { Numbers, or } from "../Numbers";
import { C, fmt1, L, pct } from "../text";

type K = "share" | "seasons" | "finishing";

export function Ch7Shots({ ch, ctx }: { ch: ClubFile["ch7"]; ctx: StoryCtx }) {
  const lede = (
    <>
      Did {ctx.club.name} take a bigger share of the shots at home, and did they finish better there? The share is the
      club’s shots out of all shots in its matches.
    </>
  );
  if (ch.status === "not_available") return <Chapter id="ch7" status={ch.status} reason={ch.reason} lede={lede} />;
  return (
    <Chapter
      id="ch7"
      status={ch.status}
      lede={lede}
      sample={`Shot data covers only ${fmtInt(ch.home.club.n + ch.away.club.n)} of the club’s matches here.`}
      foot={<>Seasons with shot data: {seasonSpan(ch.seasons[0], ch.seasons.at(-1))}.</>}
    >
      <Ch7Story d={ch} ctx={ctx} />
      <Numbers
        caption={`${ctx.club.name}: share of shots at home and away by season`}
        head={["Season", "Home shot share", "Away shot share"]}
        rows={ch.by_season.map((r) => [r.season, or(r.home_shot_share, pct), or(r.away_shot_share, pct)])}
      />
    </Chapter>
  );
}

function Ch7Story({ d, ctx }: { d: Ch7; ctx: StoryCtx }) {
  const { club } = ctx;
  const { home: h, away: a } = d;
  const seasons = d.by_season.filter((r) => r.home_shot_share !== null || r.away_shot_share !== null);
  const homeAbove = seasons.filter((r) => (r.home_shot_share ?? 0) > 0.5).length;
  const awayAbove = seasons.filter((r) => (r.away_shot_share ?? 0) > 0.5).length;
  const finishOk = [h.club.goals_per_sot, a.club.goals_per_sot, h.league.goals_per_sot, a.league.goals_per_sot].every((v) => v !== null);

  const steps: StepDef<K>[] = [
    {
      key: "share",
      title: "Share of the shots",
      body: (
        <>
          <p>
            At home {club.name} took <C>{pct(h.club.shot_share)}</C> of the shots in their matches (league home sides{" "}
            <L>{pct(h.league.shot_share)}</L>); away, <C>{pct(a.club.shot_share)}</C> (<L>{pct(a.league.shot_share)}</L>).
          </p>
          <p className="step__aside">
            Shots on target: <C>{pct(h.club.sot_share)}</C> at home, <C>{pct(a.club.sot_share)}</C> away. Per match they had{" "}
            <C>{fmt1(h.club.shots_per_match)}</C> shots at home and <C>{fmt1(a.club.shots_per_match)}</C> away.
          </p>
        </>
      ),
    },
  ];
  if (seasons.length >= 2)
    steps.push({
      key: "seasons",
      title: "Season by season",
      body: (
        <p>
          {club.name} out-shot their opponents at home in <C>{homeAbove}</C> of {seasons.length} seasons, and away in{" "}
          <C>{awayAbove}</C>. Above the 50% line means more shots than the opponent.
        </p>
      ),
    });
  if (finishOk)
    steps.push({
      key: "finishing",
      title: "Finishing",
      body: (
        <>
          <p>
            {club.name} scored with <C>{pct(h.club.goals_per_sot!)}</C> of their shots on target at home and{" "}
            <C>{pct(a.club.goals_per_sot!)}</C> away (league home sides <L>{pct(h.league.goals_per_sot!)}</L>, away sides{" "}
            <L>{pct(a.league.goals_per_sot!)}</L>).
          </p>
          {h.club.opp_goals_per_sot !== null && a.club.opp_goals_per_sot !== null && (
            <p className="step__aside">
              Opponents scored with <C>{pct(h.club.opp_goals_per_sot)}</C> of their shots on target at {club.name}’s ground
              and <C>{pct(a.club.opp_goals_per_sot)}</C> at their own.
            </p>
          )}
        </>
      ),
    });

  return (
    <Scrolly
      steps={steps}
      label={`${club.name}'s share of shots at home and away against the league, by season, and goals per shot on target.`}
      legend={(k) =>
        k === "seasons" ? (
          <Legend
            items={[
              { kind: "club", label: "Home" },
              { kind: "club-dash", label: "Away" },
              { kind: "league-dash", label: "50%" },
            ]}
          />
        ) : (
          <Legend
            items={[
              { kind: "club", label: club.name },
              { kind: "league", label: "League" },
            ]}
          />
        )
      }
      render={(k, size) => {
        if (k === "seasons") {
          const ys = seasons.map((r) => startYear(r.season));
          const dom = padDomain(seasons.flatMap((r) => [r.home_shot_share, r.away_shot_share]), [0.5], 0.1);
          const y = scaleLinear().domain(dom).nice();
          return (
            <SeasonChart
              size={size}
              years={[Math.min(...ys), Math.max(...ys)]}
              domain={y.domain() as [number, number]}
              yTicks={y.ticks(5)}
              yFormat={pct}
              yLabel="Share of shots in the match"
              refs={[{ key: "half", v: 0.5, label: "50%" }]}
              series={[
                { key: "home", kind: "club", points: seasons.map((r) => ({ year: startYear(r.season), v: r.home_shot_share })) },
                { key: "away", kind: "club-alt", points: seasons.map((r) => ({ year: startYear(r.season), v: r.away_shot_share })) },
              ]}
            />
          );
        }
        const pair = (key: string, label: string, c: number | null, l: number | null): DotRow => ({
          key,
          label,
          marks: [
            { key: "lg", v: l, style: "league" },
            { key: "club", v: c, style: "club" },
          ],
        });
        const rows =
          k === "finishing"
            ? [
                pair("g-h", "Goals per shot on target, at home", h.club.goals_per_sot, h.league.goals_per_sot),
                pair("g-a", "Goals per shot on target, away", a.club.goals_per_sot, a.league.goals_per_sot),
                pair("o-h", "Opponents’ goals per shot on target, at home", h.club.opp_goals_per_sot, h.league.opp_goals_per_sot),
                pair("o-a", "Opponents’ goals per shot on target, away", a.club.opp_goals_per_sot, a.league.opp_goals_per_sot),
              ]
            : [
                pair("s-h", "Share of shots, at home", h.club.shot_share, h.league.shot_share),
                pair("s-a", "Share of shots, away", a.club.shot_share, a.league.shot_share),
                pair("t-h", "Share of shots on target, at home", h.club.sot_share, h.league.sot_share),
                pair("t-a", "Share of shots on target, away", a.club.sot_share, a.league.sot_share),
              ];
        const dom = padDomain(rows.flatMap((r) => r.marks.map((m) => m.v)), k === "share" ? [0.5] : [], 0.3);
        const x = scaleLinear().domain(dom).nice();
        return (
          <DotRows
            size={size}
            rows={rows}
            domain={x.domain() as [number, number]}
            ticks={x.ticks(5)}
            format={pct}
            axisLabel={k === "finishing" ? "Goals per shot on target" : "Share of all shots in the match"}
            refs={k === "share" ? [{ key: "half", v: 0.5, label: "50%" }] : []}
          />
        );
      }}
    />
  );
}
