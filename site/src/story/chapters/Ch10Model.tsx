import type { Ch10, ClubFile } from "../../data/types";
import { Legend } from "../../charts/core";
import { ModelBars } from "../../charts/ModelBars";
import { StackRows } from "../../charts/StackRows";
import { fmtDate, fmtInt, fmtSigned, plural, seasonSpan } from "../../lib/format";
import { Chapter, type StoryCtx } from "../Chapter";
import { Scrolly, type StepDef } from "../Scrolly";
import { Numbers } from "../Numbers";
import { C, fmt1, pct } from "../text";

type K = "total" | "venue" | "next";

const signed1 = (n: number) => fmtSigned(n).replace(/(\.\d)\d$/, "$1");

export function Ch10Model({ ch, ctx }: { ch: ClubFile["ch10"]; ctx: StoryCtx }) {
  const lede = (
    <>
      A model built on Elo ratings and recent form gives every match a win, draw and loss probability, using only earlier
      seasons. Did {ctx.club.name} take more points than it expected, or fewer?
    </>
  );
  if (ch.status === "not_available") return <Chapter id="ch10" status={ch.status} reason={ch.reason} lede={lede} />;
  return (
    <Chapter
      id="ch10"
      status={ch.status}
      lede={lede}
      sample={`Only ${plural(ch.by_season.length, "test season")} here, so the totals rest on few matches.`}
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
        head={["Season", "Matches", "Home: actual", "Home: expected", "Away: actual", "Away: expected", "Difference"]}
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

  const steps: StepDef<K>[] = [
    {
      key: "total",
      title: "Season by season",
      body: (
        <>
          <p>
            Over {plural(n, "test season")} the model expected <C>{fmt1(t.expected)}</C> points from {club.name}’s matches;
            they took <C>{fmtInt(t.actual)}</C>, a difference of <C>{signed1(diff)}</C> ({signed1(diff / n)} per season).
          </p>
          <p className="step__aside">Outlined bars: expected. Solid bars: actual.</p>
        </>
      ),
    },
    {
      key: "venue",
      title: "Home and away",
      body: (
        <>
          <p>
            At home {club.name} took <C>{fmtInt(t.actual_home)}</C> points against <C>{fmt1(t.expected_home)}</C> expected (
            <C>{signed1(dh)}</C>); away, <C>{fmtInt(t.actual_away)}</C> against <C>{fmt1(t.expected_away)}</C> (
            <C>{signed1(da)}</C>).
          </p>
          <p className="step__aside">
            The model already allows for the usual home advantage, so a gap here is home or away form beyond what it
            predicted.
          </p>
        </>
      ),
    },
  ];
  if (fixtures.length > 0)
    steps.push({
      key: "next",
      title: "Next fixtures in the data",
      body: (
        <>
          <p>
            The same model’s probabilities for {club.name}’s next{" "}
            {fixtures.length === 1 ? "fixture" : `${fixtures.length} fixtures`}
            {d.next_as_of && <>, from data up to {fmtDate(d.next_as_of)}</>}:
          </p>
          <ul className="plain-list step__list">
            {fixtures.map((f) => {
              const home = mine(f.home);
              const win = home ? f.pH : f.pA;
              const loss = home ? f.pA : f.pH;
              return (
                <li key={`${f.date}-${f.home}`}>
                  {fmtDate(f.date)}: {ctx.nameOf(f.home)} v {ctx.nameOf(f.away)}. Win <C>{pct(win)}</C>, draw {pct(f.pD)},
                  loss {pct(loss)}.
                </li>
              );
            })}
          </ul>
          <p className="step__aside">Model output, not betting odds, and not updated live.</p>
        </>
      ),
    });

  return (
    <Scrolly
      steps={steps}
      label={`Actual against model-expected points for ${club.name} in each test season, and win, draw and loss probabilities for coming fixtures.`}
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
              { kind: "club", label: "Actual points" },
              { kind: "neutral", label: "Expected by the model" },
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
