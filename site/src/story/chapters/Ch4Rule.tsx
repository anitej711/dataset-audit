import type { Ch4, ClubFile } from "../../data/types";
import { Legend } from "../../charts/core";
import { SlopeChart } from "../../charts/SlopeChart";
import { fmtInt } from "../../lib/format";
import { Chapter, type StoryCtx } from "../Chapter";
import { Scrolly, type StepDef } from "../Scrolly";
import { Term } from "../Term";
import { moreFewer, oneDp, signedPct } from "../plain";
import { C, fmt2, hasCi, L, pct, ppts } from "../text";

type K = "goals" | "second" | "yellows";

/** ×0.88; three decimals when two would round a value that isn't 1 to "1.00". */
const times = (r: number) => {
  const two = r.toFixed(2);
  return `×${two === "1.00" && Math.abs(r - 1) >= 0.0005 ? r.toFixed(3) : two}`;
};

export function Ch4Rule({ ch, ctx }: { ch: ClubFile["ch4"]; ctx: StoryCtx }) {
  const headline = `Did the 2023 crackdown change ${ctx.club.name}’s games?`;
  const lede = (
    <>
      From 2023/24, referees in English football were told to add on more <Term k="stoppage-time">stoppage time</Term> and
      to clamp down on time-wasting and dissent. Did {ctx.club.name}’s games change?
    </>
  );
  if (ch.status === "not_available")
    return <Chapter id="ch4" status={ch.status} reason={ch.reason} lede={lede} headline={headline} />;
  const { before, after } = ch.club;
  return (
    <Chapter
      id="ch4"
      status={ch.status}
      lede={lede}
      headline={headline}
      sample={`there are only ${fmtInt(before.matches)} games before the change and ${fmtInt(after.matches)} after.`}
      foot={
        <>
          Before: {before.seasons.join(", ")}. After: {after.seasons.join(", ")}. The 2019/20 and 2020/21 seasons are left
          out (cut short and played in empty stadiums). The data has no stoppage-time minutes, so this can’t isolate the
          added time itself: it shows what changed in the games overall.
        </>
      }
    >
      <Ch4Story d={ch} ctx={ctx} />
    </Chapter>
  );
}

function Ch4Story({ d, ctx }: { d: Ch4; ctx: StoryCtx }) {
  const { club } = ctx;
  const { before: cb, after: ca, goals_ratio, goals_ratio_ci } = d.club;
  const { before: lb, after: la, goals_ratio: lratio } = d.league;
  const shareOk = cb.second_half_share !== null && ca.second_half_share !== null && lb.second_half_share !== null && la.second_half_share !== null;
  const includesOne = hasCi(goals_ratio_ci) && goals_ratio_ci[0] <= 1 && goals_ratio_ci[1] >= 1;
  const sure = !hasCi(goals_ratio_ci)
    ? "There are too few games to say how sure that is."
    : includesOne
      ? "A change this size could easily be luck."
      : `That’s a clear ${goals_ratio > 1 ? "rise" : "drop"}, more than luck would explain.`;

  const steps: StepDef<K>[] = [
    {
      key: "goals",
      title: "Goals per game",
      big: { value: goals_ratio - 1, format: signedPct, unit: "change in goals per game since 2023/24" },
      plain: (
        <>
          Games involving {club.name} had about {oneDp(cb.goals_per_match)} goals before and {oneDp(ca.goals_per_match)}{" "}
          after. {sure} Across {ctx.theLeague}: {oneDp(lb.goals_per_match)} before, {oneDp(la.goals_per_match)} after.
        </>
      ),
      nerd: (
        <p>
          Goals per match, both teams: <C>{fmt2(cb.goals_per_match)}</C> → <C>{fmt2(ca.goals_per_match)}</C>, ratio{" "}
          <C>{times(goals_ratio)}</C>
          {hasCi(goals_ratio_ci) && (
            <>
              {" "}
              (<Term k="interval">95% interval</Term> {times(goals_ratio_ci[0])} to {times(goals_ratio_ci[1])})
            </>
          )}
          . League: <L>{fmt2(lb.goals_per_match)}</L> → <L>{fmt2(la.goals_per_match)}</L> (<L>{times(lratio)}</L>).
        </p>
      ),
    },
  ];
  if (shareOk)
    steps.push({
      key: "second",
      title: "Goals after half-time",
      big: { value: ca.second_half_share!, format: pct, unit: `of goals came after half-time (was ${pct(cb.second_half_share!)})` },
      plain: (
        <>
          If the extra minutes mostly produced late goals, more of the goals would come after half-time. For {club.name}’s
          games the share went from {pct(cb.second_half_share!)} to {pct(ca.second_half_share!)}; across the league from{" "}
          {pct(lb.second_half_share!)} to {pct(la.second_half_share!)}.
        </>
      ),
      nerd: (
        <p>
          Second-half share of goals: <C>{pct(cb.second_half_share!)}</C> → <C>{pct(ca.second_half_share!)}</C> (
          {ppts(ca.second_half_share!, cb.second_half_share!)}); league <L>{pct(lb.second_half_share!)}</L> →{" "}
          <L>{pct(la.second_half_share!)}</L> ({ppts(la.second_half_share!, lb.second_half_share!)}).
        </p>
      ),
    });
  steps.push({
    key: "yellows",
    title: "Yellow cards",
    big: { value: ca.yellows_per_match, format: fmt2, unit: `yellow cards per game since 2023/24 (was ${fmt2(cb.yellows_per_match)})` },
    plain: (
      <>
        Counting both teams, {club.name}’s games saw {moreFewer(ca.yellows_per_match, cb.yellows_per_match)} yellow cards
        after the change: about {oneDp(ca.yellows_per_match)} a game against {oneDp(cb.yellows_per_match)}. Across the
        league: {oneDp(lb.yellows_per_match)} → {oneDp(la.yellows_per_match)}. If the clampdown on dissent and time-wasting
        changed anything, it would show here.
      </>
    ),
    nerd: (
      <p>
        Yellow cards per match, both teams: <C>{fmt2(cb.yellows_per_match)}</C> → <C>{fmt2(ca.yellows_per_match)}</C>; league{" "}
        <L>{fmt2(lb.yellows_per_match)}</L> → <L>{fmt2(la.yellows_per_match)}</L>. Matches: {fmtInt(cb.matches)} before,{" "}
        {fmtInt(ca.matches)} after.
      </p>
    ),
  });

  return (
    <Scrolly
      steps={steps}
      label={`Chart: ${club.name}'s games before and after the 2023/24 change, against the ${ctx.leagueName} average.`}
      legend={() => (
        <Legend
          items={[
            { kind: "club", label: `${club.name}’s games` },
            { kind: "league", label: `${ctx.leagueName} average` },
          ]}
        />
      )}
      render={(k, size) => {
        const pick = {
          goals: { a: cb.goals_per_match, b: ca.goals_per_match, la: lb.goals_per_match, lb: la.goals_per_match, unit: "Goals per game (both teams)", f: fmt2 },
          second: {
            a: cb.second_half_share,
            b: ca.second_half_share,
            la: lb.second_half_share,
            lb: la.second_half_share,
            unit: "Share of goals scored after half-time",
            f: pct,
          },
          yellows: { a: cb.yellows_per_match, b: ca.yellows_per_match, la: lb.yellows_per_match, lb: la.yellows_per_match, unit: "Yellow cards per game (both teams)", f: fmt2 },
        }[k];
        return (
          <SlopeChart
            size={size}
            left="Before 2023/24"
            right="2023/24 on"
            unit={pick.unit}
            format={pick.f}
            series={[
              { key: "lg", kind: "league", a: pick.la, b: pick.lb, show: true },
              { key: "club", kind: "club", a: pick.a, b: pick.b, show: true },
            ]}
          />
        );
      }}
    />
  );
}
