import type { Ch6, ClubFile, Rate } from "../../data/types";
import { Legend } from "../../charts/core";
import { DotRows, type DotRow } from "../../charts/DotRows";
import { Matrix } from "../../charts/Matrix";
import { fmtInt, seasonSpan } from "../../lib/format";
import { Chapter, type StoryCtx } from "../Chapter";
import { Scrolly, type StepDef } from "../Scrolly";
import { Numbers } from "../Numbers";
import { Term } from "../Term";
import { C, L, pct } from "../text";

type K = "matrix" | "comeback" | "hold";

export function Ch6HalfTime({ ch, ctx }: { ch: ClubFile["ch6"]; ctx: StoryCtx }) {
  const headline = `Could ${ctx.club.name} turn games around after half-time?`;
  const lede = <>What usually happened after the break: did they come back when losing, and hold on when winning?</>;
  if (ch.status === "not_available")
    return <Chapter id="ch6" status={ch.status} reason={ch.reason} lede={lede} headline={headline} />;
  const trailing = ch.home.trailing_avoided_defeat.n + ch.away.trailing_avoided_defeat.n;
  return (
    <Chapter
      id="ch6"
      status={ch.status}
      lede={lede}
      headline={headline}
      sample={`${ctx.club.name} were behind at half-time in only ${fmtInt(trailing)} games, so the comeback figures are rough.`}
      foot={
        <>
          Seasons with half-time scores: {seasonSpan(ch.seasons[0], ch.seasons.at(-1))}. Intervals are 95% Wilson intervals.
        </>
      }
    >
      <Ch6Story d={ch} ctx={ctx} />
      <Numbers
        caption={`${ctx.club.name}: score at half-time against the final result, number of games`}
        head={["At half-time", "Won", "Drew", "Lost"]}
        rows={["Ahead", "Level", "Behind"].map((lab, i) => [lab, ...(ch.matrix.counts[i] ?? []).map((n) => fmtInt(n))])}
      />
    </Chapter>
  );
}

const of = (r: Rate) => (r.n ? `${fmtInt(r.k)} of ${fmtInt(r.n)}` : "no games");
const rate = (r: Rate) => (r.rate === null ? "–" : pct(r.rate));

function Ch6Story({ d, ctx }: { d: Ch6; ctx: StoryCtx }) {
  const { club } = ctx;
  const { home: h, away: a } = d;
  const counts = d.matrix.counts;
  const lead = counts[0] ?? [0, 0, 0];
  const level = counts[1] ?? [0, 0, 0];
  const trail = counts[2] ?? [0, 0, 0];
  const sum = (r: number[]) => r.reduce((x, y) => x + y, 0);
  const share = (r: number[], j: number) => (sum(r) ? (r[j] ?? 0) / sum(r) : 0);
  const wilson = (
    <>
      Intervals are 95% <Term k="wilson">Wilson</Term> <Term k="interval">intervals</Term>.
    </>
  );

  const steps: StepDef<K>[] = [
    {
      key: "matrix",
      title: "From the break to the final whistle",
      big: { value: share(lead, 0), format: pct, unit: "of games won when ahead at half-time" },
      plain: (
        <>
          When {club.name} were ahead at the break they went on to win {pct(share(lead, 0))} of those games. When level they
          won {pct(share(level, 0))}; when behind they lost {pct(share(trail, 2))}.
        </>
      ),
      nerd: (
        <p>
          Home and away together, {fmtInt(sum(lead) + sum(level) + sum(trail))} matches: ahead at half-time {fmtInt(sum(lead))}{" "}
          (won {lead[0]}, drew {lead[1]}, lost {lead[2]}); level {fmtInt(sum(level))} (won {level[0]}, drew {level[1]}, lost{" "}
          {level[2]}); behind {fmtInt(sum(trail))} (won {trail[0]}, drew {trail[1]}, lost {trail[2]}).
        </p>
      ),
    },
  ];
  const bigOf = (hr: Rate, ar: Rate, what: string) =>
    hr.rate !== null
      ? { value: hr.rate, format: pct, unit: `of home games ${what}` }
      : { value: ar.rate ?? 0, format: pct, unit: `of away games ${what} (no such home games)` };
  if (h.trailing_avoided_defeat.rate !== null || a.trailing_avoided_defeat.rate !== null)
    steps.push({
      key: "comeback",
      title: "Coming back",
      big: bigOf(h.trailing_avoided_defeat, a.trailing_avoided_defeat, "saved (drawn or won) after being behind at half-time"),
      plain: (
        <>
          Behind at half-time at home, {club.name} still avoided defeat in {rate(h.trailing_avoided_defeat)} of games; a
          typical {ctx.leagueName} home team managed {rate(h.league_trailing_avoided_defeat)}. Away: {rate(a.trailing_avoided_defeat)}{" "}
          against {rate(a.league_trailing_avoided_defeat)}.
        </>
      ),
      nerd: (
        <>
          <p>
            Trailing at half-time, avoided defeat: home <C>{rate(h.trailing_avoided_defeat)}</C> ({of(h.trailing_avoided_defeat)}), away{" "}
            <C>{rate(a.trailing_avoided_defeat)}</C> ({of(a.trailing_avoided_defeat)}); league <L>{rate(h.league_trailing_avoided_defeat)}</L>{" "}
            and <L>{rate(a.league_trailing_avoided_defeat)}</L>.
          </p>
          <p>
            Turned it into a win: <C>{rate(h.trailing_won)}</C> at home ({of(h.trailing_won)}), <C>{rate(a.trailing_won)}</C> away (
            {of(a.trailing_won)}). {wilson}
          </p>
        </>
      ),
    });
  if (h.leading_won.rate !== null || a.leading_won.rate !== null)
    steps.push({
      key: "hold",
      title: "Holding a lead",
      big: bigOf(h.leading_won, a.leading_won, "won after leading at half-time"),
      plain: (
        <>
          Ahead at half-time, {club.name} went on to win {rate(h.leading_won)} of home games and {rate(a.leading_won)} of
          away games. A typical {ctx.leagueName} team won {rate(h.league_leading_won)} at home and {rate(a.league_leading_won)}{" "}
          away.
        </>
      ),
      nerd: (
        <p>
          Leading at half-time, won: home <C>{rate(h.leading_won)}</C> ({of(h.leading_won)}), away <C>{rate(a.leading_won)}</C> (
          {of(a.leading_won)}); league <L>{rate(h.league_leading_won)}</L> and <L>{rate(a.league_leading_won)}</L>. {wilson}
        </p>
      ),
    });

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
      label={`Chart: the score at half-time against how ${club.name}'s games ended, then how often they came back or held on, against the league.`}
      legend={(k) =>
        k === "matrix" ? (
          <Legend items={[{ kind: "club", label: "Darker = more of that row’s games" }]} />
        ) : (
          <Legend
            items={[
              { kind: "club", label: `${club.name} (line: likely range)` },
              { kind: "league", label: `${ctx.leagueName} average` },
            ]}
          />
        )
      }
      render={(k, size) => {
        if (k === "matrix") return <Matrix size={size} rows={["Ahead", "Level", "Behind"]} cols={["Won", "Drew", "Lost"]} counts={counts} />;
        const rows =
          k === "comeback"
            ? [
                row("tad-h", "Behind at half-time, at home: didn’t lose", h.trailing_avoided_defeat, h.league_trailing_avoided_defeat),
                row("tad-a", "Behind at half-time, away: didn’t lose", a.trailing_avoided_defeat, a.league_trailing_avoided_defeat),
                row("tw-h", "Behind at half-time, at home: won", h.trailing_won, h.league_trailing_won),
                row("tw-a", "Behind at half-time, away: won", a.trailing_won, a.league_trailing_won),
              ]
            : [
                row("lw-h", "Ahead at half-time, at home: won", h.leading_won, h.league_leading_won),
                row("lw-a", "Ahead at half-time, away: won", a.leading_won, a.league_leading_won),
              ];
        return <DotRows size={size} rows={rows} domain={[0, 1]} ticks={[0, 0.25, 0.5, 0.75, 1]} format={pct} axisLabel="Share of those games" />;
      }}
    />
  );
}
