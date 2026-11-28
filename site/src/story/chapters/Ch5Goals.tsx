import { scaleLinear } from "d3-scale";
import type { Ch5, ClubFile, GoalDist } from "../../data/types";
import { Legend } from "../../charts/core";
import { DotRows } from "../../charts/DotRows";
import { MirrorHist } from "../../charts/MirrorHist";
import { fmtInt } from "../../lib/format";
import { Chapter, type StoryCtx } from "../Chapter";
import { Scrolly, type StepDef } from "../Scrolly";
import { Numbers, or } from "../Numbers";
import { Term } from "../Term";
import { oneDp } from "../plain";
import { C, fmt2, L, pct } from "../text";

type K = "home" | "away" | "blanks";

export function Ch5Goals({ ch, ctx }: { ch: ClubFile["ch5"]; ctx: StoryCtx }) {
  const headline = `How many goals did ${ctx.club.name} score and let in?`;
  const lede = (
    <>
      How often they scored none, one, two or more, at home and away. Grey marks show a typical {ctx.leagueName} team over
      the same seasons.
    </>
  );
  if (ch.status === "not_available")
    return <Chapter id="ch5" status={ch.status} reason={ch.reason} lede={lede} headline={headline} />;
  return (
    <Chapter
      id="ch5"
      status={ch.status}
      lede={lede}
      headline={headline}
      sample={`this is based on only ${fmtInt(ch.home.n + ch.away.n)} games, and rare scores (4 or more) are especially jumpy.`}
    >
      <Ch5Story d={ch} ctx={ctx} />
      <Numbers
        caption={`${ctx.club.name}: share of games by goals scored and let in, home and away, with the league`}
        head={["Goals", "Scored at home", "League", "Scored away", "League", "Let in at home", "League", "Let in away", "League"]}
        rows={ch.labels.map((lab, i) => [
          lab,
          ...[ch.home.scored, ch.home.league_scored, ch.away.scored, ch.away.league_scored, ch.home.conceded, ch.home.league_conceded, ch.away.conceded, ch.away.league_conceded].map((a) => or(a[i], pct)),
        ])}
      />
    </Chapter>
  );
}

const mode = (shares: number[], labels: string[]) => {
  let best = 0;
  shares.forEach((v, i) => v > (shares[best] ?? 0) && (best = i));
  return { label: labels[best] ?? "0", share: shares[best] ?? 0 };
};

function venueStep(g: GoalDist, where: "home" | "away", club: string, league: string, labels: string[]) {
  const m = mode(g.scored, labels);
  const goals = m.label === "6+" ? "six or more goals" : m.label === "1" ? "one goal" : `${m.label} goals`;
  return {
    big: { value: g.mean_scored, format: fmt2, unit: `goals per ${where} game (typical ${league} ${where} team: ${fmt2(g.league_mean_scored)})` },
    plain: (
      <>
        {where === "home" ? "At home" : "Away"} {club} scored about {oneDp(g.mean_scored)} a game and let in about{" "}
        {oneDp(g.mean_conceded)}; a typical {league} {where} team scored {oneDp(g.league_mean_scored)} and let in{" "}
        {oneDp(g.league_mean_conceded)}. Most often they scored {goals} ({pct(m.share)} of games).
      </>
    ),
    nerd: (
      <p>
        Goals per {where} match: scored <C>{fmt2(g.mean_scored)}</C> (league {where} sides <L>{fmt2(g.league_mean_scored)}</L>),
        conceded <C>{fmt2(g.mean_conceded)}</C> (<L>{fmt2(g.league_mean_conceded)}</L>). Most common: {m.label} scored,{" "}
        {pct(m.share)} of {fmtInt(g.n)} {where} matches.
      </p>
    ),
  };
}

function Ch5Story({ d, ctx }: { d: Ch5; ctx: StoryCtx }) {
  const { club } = ctx;
  const { home: h, away: a, labels } = d;
  const max = Math.max(...[h, a].flatMap((g) => [...g.scored, ...g.conceded, ...g.league_scored, ...g.league_conceded]));

  const steps: StepDef<K>[] = [
    { key: "home", title: "At home", ...venueStep(h, "home", club.name, ctx.leagueName, labels) },
    { key: "away", title: "Away", ...venueStep(a, "away", club.name, ctx.leagueName, labels) },
    {
      key: "blanks",
      title: "Clean sheets and blanks",
      big: {
        value: h.clean_sheets,
        format: pct,
        unit: (
          <>
            of home games with a <Term k="clean-sheet">clean sheet</Term> (away: {pct(a.clean_sheets)})
          </>
        ),
      },
      plain: (
        <>
          {club.name} didn’t let in a goal in {pct(h.clean_sheets)} of home games and {pct(a.clean_sheets)} of away games,
          and failed to score in {pct(h.failed_to_score)} at home and {pct(a.failed_to_score)} away.
        </>
      ),
      nerd: (
        <p>
          League sides: clean sheets <L>{pct(h.league_conceded[0] ?? 0)}</L> at home and <L>{pct(a.league_conceded[0] ?? 0)}</L>{" "}
          away; failed to score <L>{pct(h.league_scored[0] ?? 0)}</L> and <L>{pct(a.league_scored[0] ?? 0)}</L>.
        </p>
      ),
    },
  ];

  return (
    <Scrolly
      steps={steps}
      label={`Chart: how often ${club.name} scored and let in 0, 1, 2 or more goals, with the ${ctx.leagueName} average as grey marks.`}
      legend={(k) =>
        k === "blanks" ? (
          <Legend
            items={[
              { kind: "club", label: "Home" },
              { kind: "club-hollow", label: "Away" },
              { kind: "league", label: `${ctx.leagueName} average (home, away)` },
            ]}
          />
        ) : (
          <Legend
            items={[
              { kind: "club", label: `${club.name} ${k === "home" ? "at home" : "away"}` },
              { kind: "league-dash", label: `Typical ${ctx.leagueName} team` },
            ]}
          />
        )
      }
      render={(k, size) => {
        if (k === "blanks") {
          const x = scaleLinear().domain([0, Math.max(0.6, h.clean_sheets, a.clean_sheets, h.failed_to_score, a.failed_to_score) * 1.15]).nice();
          return (
            <DotRows
              size={size}
              domain={x.domain() as [number, number]}
              ticks={x.ticks(5)}
              format={pct}
              axisLabel="Share of games"
              rows={[
                {
                  key: "cs",
                  label: `${club.name}: no goals let in`,
                  connect: true,
                  marks: [
                    { key: "h", v: h.clean_sheets, style: "club" },
                    { key: "a", v: a.clean_sheets, style: "club-hollow" },
                  ],
                },
                {
                  key: "lcs",
                  label: `${ctx.leagueName}: no goals let in`,
                  connect: true,
                  marks: [
                    { key: "h", v: h.league_conceded[0] ?? null, style: "league" },
                    { key: "a", v: a.league_conceded[0] ?? null, style: "league-hollow" },
                  ],
                },
                {
                  key: "fts",
                  label: `${club.name}: didn’t score`,
                  connect: true,
                  marks: [
                    { key: "h", v: h.failed_to_score, style: "club" },
                    { key: "a", v: a.failed_to_score, style: "club-hollow" },
                  ],
                },
                {
                  key: "lfts",
                  label: `${ctx.leagueName}: didn’t score`,
                  connect: true,
                  marks: [
                    { key: "h", v: h.league_scored[0] ?? null, style: "league" },
                    { key: "a", v: a.league_scored[0] ?? null, style: "league-hollow" },
                  ],
                },
              ]}
            />
          );
        }
        const g = k === "home" ? h : a;
        return (
          <MirrorHist
            size={size}
            labels={labels}
            scored={g.scored}
            conceded={g.conceded}
            leagueScored={g.league_scored}
            leagueConceded={g.league_conceded}
            max={max}
          />
        );
      }}
    />
  );
}
