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
import { Term } from "../Term";
import { whole } from "../plain";
import { C, fmt1, L, pct } from "../text";

type K = "share" | "seasons" | "finishing";

export function Ch7Shots({ ch, ctx }: { ch: ClubFile["ch7"]; ctx: StoryCtx }) {
  const headline = `Did ${ctx.club.name} take more of the shots at home?`;
  const lede = (
    <>
      Shots show who was attacking. Here’s the share of all the shots in their games that {ctx.club.name} took, and how
      many of their efforts went in.
    </>
  );
  if (ch.status === "not_available")
    return <Chapter id="ch7" status={ch.status} reason={ch.reason} lede={lede} headline={headline} />;
  return (
    <Chapter
      id="ch7"
      status={ch.status}
      lede={lede}
      headline={headline}
      sample={`shot data covers only ${fmtInt(ch.home.club.n + ch.away.club.n)} of the club’s games here.`}
      foot={<>Seasons with shot data: {seasonSpan(ch.seasons[0], ch.seasons.at(-1))}.</>}
    >
      <Ch7Story d={ch} ctx={ctx} />
      <Numbers
        caption={`${ctx.club.name}: share of the shots at home and away, by season`}
        head={["Season", "Share of shots at home", "Share of shots away"]}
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
      big: { value: h.club.shot_share, format: pct, unit: `of all the shots in home games (away: ${pct(a.club.shot_share)})` },
      plain: (
        <>
          At home {club.name} took {pct(h.club.shot_share)} of the shots in their games; a typical {ctx.leagueName} home team
          took {pct(h.league.shot_share)}. Away they took {pct(a.club.shot_share)} (typical away team:{" "}
          {pct(a.league.shot_share)}).
        </>
      ),
      nerd: (
        <p>
          <Term k="shot-on-target">Shots on target</Term>: <C>{pct(h.club.sot_share)}</C> of those in home matches,{" "}
          <C>{pct(a.club.sot_share)}</C> away (league <L>{pct(h.league.sot_share)}</L> and <L>{pct(a.league.sot_share)}</L>).
          Shots per match: <C>{fmt1(h.club.shots_per_match)}</C> at home, <C>{fmt1(a.club.shots_per_match)}</C> away.
        </p>
      ),
    },
  ];
  if (seasons.length >= 2)
    steps.push({
      key: "seasons",
      title: "Season by season",
      big: { value: homeAbove, format: whole, unit: `of ${seasons.length} seasons with more shots than the opponent at home` },
      plain: (
        <>
          Above the 50% line means more shots than the other team. Away from home {club.name} managed that in {awayAbove} of{" "}
          {seasons.length} seasons.
        </>
      ),
      nerd: (
        <p>
          Seasons with a home shot share above 50%: {homeAbove} of {seasons.length}; away: {awayAbove} of {seasons.length}.
        </p>
      ),
    });
  if (finishOk)
    steps.push({
      key: "finishing",
      title: "Finishing",
      big: {
        value: h.club.goals_per_sot!,
        format: pct,
        unit: (
          <>
            of <Term k="shot-on-target">shots on target</Term> went in at home (away: {pct(a.club.goals_per_sot!)})
          </>
        ),
      },
      plain: (
        <>
          A typical {ctx.leagueName} team scored with {pct(h.league.goals_per_sot!)} of its shots on target at home and{" "}
          {pct(a.league.goals_per_sot!)} away.
        </>
      ),
      nerd:
        h.club.opp_goals_per_sot !== null && a.club.opp_goals_per_sot !== null ? (
          <p>
            Opponents scored with <C>{pct(h.club.opp_goals_per_sot)}</C> of their shots on target at {club.name}’s ground and{" "}
            <C>{pct(a.club.opp_goals_per_sot)}</C> at their own (league <L>{pct(h.league.opp_goals_per_sot ?? 0)}</L> and{" "}
            <L>{pct(a.league.opp_goals_per_sot ?? 0)}</L>).
          </p>
        ) : undefined,
    });

  return (
    <Scrolly
      steps={steps}
      label={`Chart: ${club.name}'s share of the shots at home and away against the league, by season, and how many shots on target went in.`}
      legend={(k) =>
        k === "seasons" ? (
          <Legend
            items={[
              { kind: "club", label: "Home" },
              { kind: "club-dash", label: "Away" },
              { kind: "league-dash", label: "Half the shots" },
            ]}
          />
        ) : (
          <Legend
            items={[
              { kind: "club", label: club.name },
              { kind: "league", label: `${ctx.leagueName} average` },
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
              yLabel="Share of all the shots in the game"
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
                pair("g-h", "Shots on target that went in, at home", h.club.goals_per_sot, h.league.goals_per_sot),
                pair("g-a", "Shots on target that went in, away", a.club.goals_per_sot, a.league.goals_per_sot),
                pair("o-h", "Opponents’ shots on target that went in, at home", h.club.opp_goals_per_sot, h.league.opp_goals_per_sot),
                pair("o-a", "Opponents’ shots on target that went in, away", a.club.opp_goals_per_sot, a.league.opp_goals_per_sot),
              ]
            : [
                pair("s-h", "Share of the shots, at home", h.club.shot_share, h.league.shot_share),
                pair("s-a", "Share of the shots, away", a.club.shot_share, a.league.shot_share),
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
            axisLabel={k === "finishing" ? "Share of shots on target that went in" : "Share of all the shots in the game"}
            refs={k === "share" ? [{ key: "half", v: 0.5, label: "50%" }] : []}
          />
        );
      }}
    />
  );
}
