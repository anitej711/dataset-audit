import type { Ch4, ClubFile } from "../../data/types";
import { Legend } from "../../charts/core";
import { SlopeChart } from "../../charts/SlopeChart";
import { fmtInt } from "../../lib/format";
import { Chapter, type StoryCtx } from "../Chapter";
import { Scrolly, type StepDef } from "../Scrolly";
import { C, fmt2, hasCi, L, pct, ppts } from "../text";

type K = "goals" | "second" | "yellows";

/** ×0.88; three decimals when two would round a value that isn't 1 to "1.00". */
const times = (r: number) => {
  const two = r.toFixed(2);
  return `×${two === "1.00" && Math.abs(r - 1) >= 0.0005 ? r.toFixed(3) : two}`;
};

export function Ch4Rule({ ch, ctx }: { ch: ClubFile["ch4"]; ctx: StoryCtx }) {
  const lede = (
    <>
      From 2023/24, referees in English football were told to add on more stoppage time and to clamp down on
      time-wasting and dissent. Did {ctx.club.name}’s matches change?
    </>
  );
  if (ch.status === "not_available") return <Chapter id="ch4" status={ch.status} reason={ch.reason} lede={lede} />;
  const { before, after } = ch.club;
  return (
    <Chapter
      id="ch4"
      status={ch.status}
      lede={lede}
      sample={`Only ${fmtInt(before.matches)} matches before the change and ${fmtInt(after.matches)} after.`}
      foot={
        <>
          Before: {before.seasons.join(", ")}. After: {after.seasons.join(", ")}. The 2019/20 and 2020/21 seasons are left
          out (curtailed and closed-door). The data has no stoppage-time minutes, so this can’t isolate the added time
          itself: it shows what changed in the matches overall.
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
  const ciIncludesOne = hasCi(goals_ratio_ci) && goals_ratio_ci[0] <= 1 && goals_ratio_ci[1] >= 1;

  const steps: StepDef<K>[] = [
    {
      key: "goals",
      title: "Goals per match",
      body: (
        <>
          <p>
            {club.name}’s matches had <C>{fmt2(cb.goals_per_match)}</C> goals per match before and <C>{fmt2(ca.goals_per_match)}</C>{" "}
            after: <C>{times(goals_ratio)}</C>
            {hasCi(goals_ratio_ci) && (
              <>
                {" "}
                (95% interval {times(goals_ratio_ci[0])} to {times(goals_ratio_ci[1])})
              </>
            )}
            . Across {ctx.theLeague}: <L>{fmt2(lb.goals_per_match)}</L> → <L>{fmt2(la.goals_per_match)}</L> (<L>{times(lratio)}</L>).
          </p>
          {hasCi(goals_ratio_ci) && (
            <p className="step__aside">
              {ciIncludesOne
                ? "The club’s interval includes ×1.00, so its change could be chance."
                : `The club’s interval excludes ×1.00: a clear ${goals_ratio > 1 ? "rise" : "fall"}.`}
            </p>
          )}
        </>
      ),
    },
  ];
  if (shareOk)
    steps.push({
      key: "second",
      title: "Goals after half-time",
      body: (
        <p>
          If the extra stoppage time mainly produced late goals, the share of goals scored after half-time should rise. For{" "}
          {club.name}’s matches it went from <C>{pct(cb.second_half_share!)}</C> to <C>{pct(ca.second_half_share!)}</C> (
          {ppts(ca.second_half_share!, cb.second_half_share!)}); for the league from <L>{pct(lb.second_half_share!)}</L> to{" "}
          <L>{pct(la.second_half_share!)}</L> ({ppts(la.second_half_share!, lb.second_half_share!)}).
        </p>
      ),
    });
  steps.push({
    key: "yellows",
    title: "Yellow cards",
    body: (
      <p>
        Yellow cards per match, both teams: <C>{fmt2(cb.yellows_per_match)}</C> before and <C>{fmt2(ca.yellows_per_match)}</C>{" "}
        after in {club.name}’s matches; <L>{fmt2(lb.yellows_per_match)}</L> → <L>{fmt2(la.yellows_per_match)}</L> across the
        league. If the clampdown on dissent and time-wasting changed anything, it would show up here.
      </p>
    ),
  });

  return (
    <Scrolly
      steps={steps}
      label={`Slope chart: ${club.name}'s matches before and after the 2023/24 change, against the league.`}
      legend={() => (
        <Legend
          items={[
            { kind: "club", label: `${club.name}’s matches` },
            { kind: "league", label: "League" },
          ]}
        />
      )}
      render={(k, size) => {
        const pick = {
          goals: { a: cb.goals_per_match, b: ca.goals_per_match, la: lb.goals_per_match, lb: la.goals_per_match, unit: "Goals per match, both teams", f: fmt2 },
          second: {
            a: cb.second_half_share,
            b: ca.second_half_share,
            la: lb.second_half_share,
            lb: la.second_half_share,
            unit: "Share of goals after half-time",
            f: pct,
          },
          yellows: { a: cb.yellows_per_match, b: ca.yellows_per_match, la: lb.yellows_per_match, lb: la.yellows_per_match, unit: "Yellow cards per match, both teams", f: fmt2 },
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
