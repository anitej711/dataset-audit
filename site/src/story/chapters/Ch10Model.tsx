import type { Ch10, ClubFile } from "../../data/types";
import { Legend } from "../../charts/core";
import { ModelBars } from "../../charts/ModelBars";
import { StackRows } from "../../charts/StackRows";
import { fmtDate, fmtInt, fmtSigned, plural, seasonSpan } from "../../lib/format";
import { Chapter, type StoryCtx } from "../Chapter";
import { Scrolly, type StepDef } from "../Scrolly";
import { Numbers } from "../Numbers";
import { Term } from "../Term";
import { whole } from "../plain";
import { C, fmt1, pct } from "../text";

type K = "total" | "venue" | "next";

const signed1 = (n: number) => fmtSigned(n).replace(/(\.\d)\d$/, "$1");

export function Ch10Model({ ch, ctx }: { ch: ClubFile["ch10"]; ctx: StoryCtx }) {
  const headline = `Did ${ctx.club.name} do better than expected?`;
  const lede = (
    <>
      Before every game, a forecasting <Term k="model">model</Term> works out each team’s chances from their past results.
      Did {ctx.club.name} get more points than it expected, or fewer?
    </>
  );
  if (ch.status === "not_available")
    return <Chapter id="ch10" status={ch.status} reason={ch.reason} lede={lede} headline={headline} />;
  return (
    <Chapter
      id="ch10"
      status={ch.status}
      lede={lede}
      headline={headline}
      sample={`there ${ch.by_season.length === 1 ? "is only one test season" : `are only ${plural(ch.by_season.length, "test season")}`} here, so the totals rest on few games.`}
      foot={
        <>
          Model: {ch.model}. Expected points = 3 × P(win) + 1 × P(draw), summed over the club’s matches. Test seasons{" "}
          {seasonSpan(ch.by_season[0]?.season, ch.by_season.at(-1)?.season)}.
        </>
      }
    >
      <Ch10Story d={ch} ctx={ctx} />
      <Numbers
        caption={`${ctx.club.name}: actual and model-expected points by test season`}
        head={["Season", "Games", "Home: points", "Home: expected", "Away: points", "Away: expected", "Difference"]}
        rows={ch.by_season.map((r) => [
          r.season,
          r.matches,
          r.actual_home,
          fmt1(r.expected_home),
          r.actual_away,
          fmt1(r.expected_away),
          signed1(r.actual_home + r.actual_away - r.expected_home - r.expected_away),
        ])}
      />
    </Chapter>
  );
}

function Ch10Story({ d, ctx }: { d: Ch10; ctx: StoryCtx }) {
  const { club } = ctx;
  const t = d.total;
  const diff = t.actual - t.expected;
  const dh = t.actual_home - t.expected_home;
  const da = t.actual_away - t.expected_away;
  const n = d.by_season.length;
  const fixtures = d.next ?? [];
  const mine = (name: string) => name === club.fd_name;

  const per = Math.abs(diff / n);
  const perSeason = per < 0.5 ? "less than a point" : per < 1.5 ? "about a point" : `about ${Math.round(per)} points`;
  const nextFix = fixtures[0];
  const nextHome = nextFix ? mine(nextFix.home) : false;
  const nextWin = nextFix ? (nextHome ? nextFix.pH : nextFix.pA) : 0;
  const nextOpp = nextFix ? ctx.nameOf(nextHome ? nextFix.away : nextFix.home) : "";

  const steps: StepDef<K>[] = [
    {
      key: "total",
      title: "Season by season",
      big: {
        value: diff,
        format: signed1,
        unit: (
          <>
            points {diff >= 0 ? "more" : "fewer"} than <Term k="expected-points">expected</Term>, over {plural(n, "season")}
          </>
        ),
      },
      plain: (
        <>
          The model expected about {whole(t.expected)} points from {club.name}’s games; they got {fmtInt(t.actual)}. That’s{" "}
          {perSeason} a season {diff >= 0 ? "more" : "fewer"} than expected.
        </>
      ),
      nerd: (
        <>
          <p>
            Over {plural(n, "test season")} the model expected <C>{fmt1(t.expected)}</C> points; actual <C>{fmtInt(t.actual)}</C>,
            difference <C>{signed1(diff)}</C> ({signed1(diff / n)} per season). Each season’s forecasts use a model trained only on
            earlier seasons.
          </p>
          <p>Outlined bars: expected. Solid bars: actual.</p>
        </>
      ),
    },
    {
      key: "venue",
      title: "Home and away",
      big: { value: dh, format: signed1, unit: `points against expectations at home (away: ${signed1(da)})` },
      plain: (
        <>
          At home {club.name} got {fmtInt(t.actual_home)} points where the model expected about {whole(t.expected_home)}; away,{" "}
          {fmtInt(t.actual_away)} against about {whole(t.expected_away)}. The model already allows for the usual home
          advantage, so a gap here is form beyond what it predicted.
        </>
      ),
      nerd: (
        <p>
          Home: actual <C>{fmtInt(t.actual_home)}</C>, expected <C>{fmt1(t.expected_home)}</C> (<C>{signed1(dh)}</C>). Away: actual{" "}
          <C>{fmtInt(t.actual_away)}</C>, expected <C>{fmt1(t.expected_away)}</C> (<C>{signed1(da)}</C>).
        </p>
      ),
    },
  ];
  if (fixtures.length > 0)
    steps.push({
      key: "next",
      title: "Next games in the data",
      big: { value: nextWin, format: pct, unit: `chance of beating ${nextOpp} (${fmtDate(nextFix!.date)}), says the model` },
      plain: (
        <>
          The same model’s chances for {club.name}’s next {fixtures.length === 1 ? "game" : `${fixtures.length} games`}
          {d.next_as_of && <>, from data up to {fmtDate(d.next_as_of)}</>}. These are the model’s estimates, not betting odds,
          and they aren’t updated live.
        </>
      ),
      body: (
        <ul className="plain-list step__list">
          {fixtures.map((f) => {
            const home = mine(f.home);
            const win = home ? f.pH : f.pA;
            const loss = home ? f.pA : f.pH;
            return (
              <li key={`${f.date}-${f.home}`}>
                {fmtDate(f.date)}: {ctx.nameOf(f.home)} v {ctx.nameOf(f.away)}. Win <C>{pct(win)}</C>, draw {pct(f.pD)}, loss{" "}
                {pct(loss)}.
              </li>
            );
          })}
        </ul>
      ),
    });

  return (
    <Scrolly
      steps={steps}
      label={`Chart: ${club.name}'s points each season against what the forecasting model expected, and its chances for the next games.`}
      legend={(k) =>
        k === "next" ? (
          <ul className="legend">
            <li>
              <span className="sw sw--won" aria-hidden="true" /> {club.name} win
            </li>
            <li>
              <span className="sw sw--drew" aria-hidden="true" /> Draw
            </li>
            <li>
              <span className="sw sw--lost" aria-hidden="true" /> {club.name} loss
            </li>
          </ul>
        ) : k === "venue" ? (
          <Legend
            items={[
              { kind: "club", label: "Home" },
              { kind: "club-hollow", label: "Away" },
            ]}
          />
        ) : (
          <Legend
            items={[
              { kind: "club", label: "Points they got" },
              { kind: "neutral", label: "Points the model expected" },
            ]}
          />
        )
      }
      render={(k, size) =>
        k === "next" ? (
          <StackRows
            size={size}
            rows={fixtures.map((f) => {
              const home = mine(f.home);
              return {
                key: `${f.date}-${f.home}`,
                label: `${home ? "v" : "at"} ${ctx.nameOf(home ? f.away : f.home)}`,
                note: fmtDate(f.date),
                kind: "club" as const,
                parts: [
                  { key: "W" as const, v: home ? f.pH : f.pA },
                  { key: "D" as const, v: f.pD },
                  { key: "L" as const, v: home ? f.pA : f.pH },
                ],
              };
            })}
          />
        ) : (
          <ModelBars size={size} rows={d.by_season} mode={k} />
        )
      }
    />
  );
}
