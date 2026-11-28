import { scaleLinear } from "d3-scale";
import type { Ch5, ClubFile, GoalDist } from "../../data/types";
import { Legend } from "../../charts/core";
import { DotRows } from "../../charts/DotRows";
import { MirrorHist } from "../../charts/MirrorHist";
import { fmtInt } from "../../lib/format";
import { Chapter, type StoryCtx } from "../Chapter";
import { Scrolly, type StepDef } from "../Scrolly";
import { Numbers, or } from "../Numbers";
import { C, fmt2, L, pct } from "../text";

type K = "home" | "away" | "blanks";

export function Ch5Goals({ ch, ctx }: { ch: ClubFile["ch5"]; ctx: StoryCtx }) {
  const lede = (
    <>
      How often did {ctx.club.name} score, and concede, none, one, two or more goals, at home and away? The grey marks
      are {ctx.theLeague}’s shares over the same seasons.
    </>
  );
  if (ch.status === "not_available") return <Chapter id="ch5" status={ch.status} reason={ch.reason} lede={lede} />;
  return (
    <Chapter
      id="ch5"
      status={ch.status}
      lede={lede}
      sample={`Based on ${fmtInt(ch.home.n + ch.away.n)} matches; shares of rare scores (4+) are especially noisy.`}
    >
      <Ch5Story d={ch} ctx={ctx} />
      <Numbers
        caption={`${ctx.club.name}: share of matches by goals scored and conceded, home and away, with the league`}
        head={["Goals", "Scored home", "League", "Scored away", "League", "Conceded home", "League", "Conceded away", "League"]}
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

function Venue({ g, where, club, labels }: { g: GoalDist; where: "home" | "away"; club: string; labels: string[] }) {
  const m = mode(g.scored, labels);
  return (
    <>
      <p>
        {where === "home" ? "At home" : "Away"} {club} scored <C>{fmt2(g.mean_scored)}</C> goals per match (league{" "}
        {where} sides <L>{fmt2(g.league_mean_scored)}</L>) and conceded <C>{fmt2(g.mean_conceded)}</C> (
        <L>{fmt2(g.league_mean_conceded)}</L>).
      </p>
      <p className="step__aside">
        Most often they scored {m.label === "6+" ? "six or more" : m.label} ({pct(m.share)} of {fmtInt(g.n)} {where} matches).
      </p>
    </>
  );
}

function Ch5Story({ d, ctx }: { d: Ch5; ctx: StoryCtx }) {
  const { club } = ctx;
  const { home: h, away: a, labels } = d;
  const max = Math.max(...[h, a].flatMap((g) => [...g.scored, ...g.conceded, ...g.league_scored, ...g.league_conceded]));

  const steps: StepDef<K>[] = [
    { key: "home", title: "At home", body: <Venue g={h} where="home" club={club.name} labels={labels} /> },
    { key: "away", title: "Away", body: <Venue g={a} where="away" club={club.name} labels={labels} /> },
    {
      key: "blanks",
      title: "Clean sheets and blanks",
      body: (
        <>
          <p>
            Clean sheets in <C>{pct(h.clean_sheets)}</C> of home matches and <C>{pct(a.clean_sheets)}</C> away (league sides{" "}
            <L>{pct(h.league_conceded[0] ?? 0)}</L> at home, <L>{pct(a.league_conceded[0] ?? 0)}</L> away).
          </p>
          <p>
            Failed to score in <C>{pct(h.failed_to_score)}</C> at home and <C>{pct(a.failed_to_score)}</C> away (
            <L>{pct(h.league_scored[0] ?? 0)}</L> and <L>{pct(a.league_scored[0] ?? 0)}</L>).
          </p>
        </>
      ),
    },
  ];

  return (
    <Scrolly
      steps={steps}
      label={`Histogram of goals scored and conceded per match by ${club.name}, with league shares as grey marks.`}
      legend={(k) =>
        k === "blanks" ? (
          <Legend
            items={[
              { kind: "club", label: "Home" },
              { kind: "club-hollow", label: "Away" },
              { kind: "league", label: "League (home, away)" },
            ]}
          />
        ) : (
          <Legend
            items={[
              { kind: "club", label: `${club.name} ${k === "home" ? "at home" : "away"}` },
              { kind: "league-dash", label: "League share" },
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
              axisLabel="Share of matches"
              rows={[
                {
                  key: "cs",
                  label: `${club.name}: clean sheets`,
                  connect: true,
                  marks: [
                    { key: "h", v: h.clean_sheets, style: "club" },
                    { key: "a", v: a.clean_sheets, style: "club-hollow" },
                  ],
                },
                {
                  key: "lcs",
                  label: "League: clean sheets",
                  connect: true,
                  marks: [
                    { key: "h", v: h.league_conceded[0] ?? null, style: "league" },
                    { key: "a", v: a.league_conceded[0] ?? null, style: "league-hollow" },
                  ],
                },
                {
                  key: "fts",
                  label: `${club.name}: failed to score`,
                  connect: true,
                  marks: [
                    { key: "h", v: h.failed_to_score, style: "club" },
                    { key: "a", v: a.failed_to_score, style: "club-hollow" },
                  ],
                },
                {
                  key: "lfts",
                  label: "League: failed to score",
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
