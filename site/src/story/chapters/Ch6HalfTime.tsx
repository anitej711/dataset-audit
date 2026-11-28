import type { Ch6, ClubFile, Rate } from "../../data/types";
import { Legend } from "../../charts/core";
import { DotRows, type DotRow } from "../../charts/DotRows";
import { Matrix } from "../../charts/Matrix";
import { fmtInt, seasonSpan } from "../../lib/format";
import { Chapter, type StoryCtx } from "../Chapter";
import { Scrolly, type StepDef } from "../Scrolly";
import { Numbers } from "../Numbers";
import { C, L, pct } from "../text";

type K = "matrix" | "comeback" | "hold";

export function Ch6HalfTime({ ch, ctx }: { ch: ClubFile["ch6"]; ctx: StoryCtx }) {
  const lede = (
    <>
      What happened after the break: how often did {ctx.club.name} come back when trailing at half-time, and hold on
      when leading?
    </>
  );
  if (ch.status === "not_available") return <Chapter id="ch6" status={ch.status} reason={ch.reason} lede={lede} />;
  const trailing = ch.home.trailing_avoided_defeat.n + ch.away.trailing_avoided_defeat.n;
  return (
    <Chapter
      id="ch6"
      status={ch.status}
      lede={lede}
      sample={`${ctx.club.name} trailed at half-time in only ${fmtInt(trailing)} matches, so the comeback rates are rough.`}
      foot={
        <>
          Seasons with half-time scores: {seasonSpan(ch.seasons[0], ch.seasons.at(-1))}. Intervals are 95% Wilson intervals.
        </>
      }
    >
      <Ch6Story d={ch} ctx={ctx} />
      <Numbers
        caption={`${ctx.club.name}: half-time state against full-time result, number of matches`}
        head={["At half-time", "Won", "Drew", "Lost"]}
        rows={["Leading", "Level", "Trailing"].map((lab, i) => [lab, ...(ch.matrix.counts[i] ?? []).map((n) => fmtInt(n))])}
      />
    </Chapter>
  );
}

const of = (r: Rate) => (r.n ? `${fmtInt(r.k)} of ${fmtInt(r.n)}` : "no matches");

function RateText({ r }: { r: Rate }) {
  return r.rate === null ? <>no matches</> : <C>{pct(r.rate)}</C>;
}

function Ch6Story({ d, ctx }: { d: Ch6; ctx: StoryCtx }) {
  const { club } = ctx;
  const { home: h, away: a } = d;
  const counts = d.matrix.counts;
  const lead = counts[0] ?? [0, 0, 0];
  const level = counts[1] ?? [0, 0, 0];
  const trail = counts[2] ?? [0, 0, 0];
  const sum = (r: number[]) => r.reduce((x, y) => x + y, 0);
  const share = (r: number[], j: number) => (sum(r) ? (r[j] ?? 0) / sum(r) : 0);

  const steps: StepDef<K>[] = [
    {
      key: "matrix",
      title: "From the break to the final whistle",
      body: (
        <>
          <p>
            When {club.name} led at half-time they went on to win <C>{pct(share(lead, 0))}</C> of those {fmtInt(sum(lead))}{" "}
            matches. Level at the break: won <C>{pct(share(level, 0))}</C>, drew <C>{pct(share(level, 1))}</C>. Behind: lost{" "}
            <C>{pct(share(trail, 2))}</C>.
          </p>
          <p className="step__aside">Home and away together, {fmtInt(sum(lead) + sum(level) + sum(trail))} matches.</p>
        </>
      ),
    },
    {
      key: "comeback",
      title: "Coming back",
      body: (
        <>
          <p>
            Trailing at half-time at home, {club.name} avoided defeat in <RateText r={h.trailing_avoided_defeat} /> (
            {of(h.trailing_avoided_defeat)}); league home sides managed{" "}
            <L>{h.league_trailing_avoided_defeat.rate !== null ? pct(h.league_trailing_avoided_defeat.rate) : "–"}</L>. Away:{" "}
            <RateText r={a.trailing_avoided_defeat} /> ({of(a.trailing_avoided_defeat)}) against{" "}
            <L>{a.league_trailing_avoided_defeat.rate !== null ? pct(a.league_trailing_avoided_defeat.rate) : "–"}</L>.
          </p>
          <p className="step__aside">
            Turned it into a win: <RateText r={h.trailing_won} /> at home, <RateText r={a.trailing_won} /> away.
          </p>
        </>
      ),
    },
    {
      key: "hold",
      title: "Holding a lead",
      body: (
        <p>
          Leading at half-time, {club.name} won <RateText r={h.leading_won} /> at home ({of(h.leading_won)}) and{" "}
          <RateText r={a.leading_won} /> away ({of(a.leading_won)}). League sides:{" "}
          <L>{h.league_leading_won.rate !== null ? pct(h.league_leading_won.rate) : "–"}</L> at home,{" "}
          <L>{a.league_leading_won.rate !== null ? pct(a.league_leading_won.rate) : "–"}</L> away.
        </p>
      ),
    },
  ];

  const row = (key: string, label: string, club: Rate, league: Rate): DotRow => ({
    key,
    label,
    marks: [
      { key: "lg", v: league.rate, style: "league" },
      { key: "club", v: club.rate, ci: club.ci, style: "club" },
    ],
  });

  return (
    <Scrolly
      steps={steps}
      label={`Half-time state against full-time result for ${club.name}, then comeback and lead-holding rates against the league.`}
      legend={(k) =>
        k === "matrix" ? (
          <Legend items={[{ kind: "club", label: "Darker = larger share of the row" }]} />
        ) : (
          <Legend
            items={[
              { kind: "club", label: `${club.name}, 95% interval` },
              { kind: "league", label: "League" },
            ]}
          />
        )
      }
      render={(k, size) => {
        if (k === "matrix")
          return (
            <Matrix
              size={size}
              rows={["Leading", "Level", "Trailing"]}
              cols={["Won", "Drew", "Lost"]}
              counts={counts}
            />
          );
        const rows =
          k === "comeback"
            ? [
                row("tad-h", "Trailing at half-time, at home: avoided defeat", h.trailing_avoided_defeat, h.league_trailing_avoided_defeat),
                row("tad-a", "Trailing at half-time, away: avoided defeat", a.trailing_avoided_defeat, a.league_trailing_avoided_defeat),
                row("tw-h", "Trailing at half-time, at home: won", h.trailing_won, h.league_trailing_won),
                row("tw-a", "Trailing at half-time, away: won", a.trailing_won, a.league_trailing_won),
              ]
            : [
                row("lw-h", "Leading at half-time, at home: won", h.leading_won, h.league_leading_won),
                row("lw-a", "Leading at half-time, away: won", a.leading_won, a.league_leading_won),
              ];
        return (
          <DotRows
            size={size}
            rows={rows}
            domain={[0, 1]}
            ticks={[0, 0.25, 0.5, 0.75, 1]}
            format={pct}
            axisLabel="Share of those matches"
          />
        );
      }}
    />
  );
}
