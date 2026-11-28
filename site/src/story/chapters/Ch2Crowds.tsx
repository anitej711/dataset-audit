import type { Ch2, ClubFile } from "../../data/types";
import { Legend } from "../../charts/core";
import { SlopeChart } from "../../charts/SlopeChart";
import { plural, seasonSpan } from "../../lib/format";
import { Chapter, type StoryCtx } from "../Chapter";
import { Scrolly, type StepDef } from "../Scrolly";
import { against, C, ciText, fmt2, fmtSigned, hasCi, L } from "../text";

type K = "league" | "club" | "cards";

export function Ch2Crowds({ ch, ctx }: { ch: ClubFile["ch2"]; ctx: StoryCtx }) {
  const lede = (
    <>
      In 2020 and 2021 most matches were played behind closed doors. Did {ctx.club.name}’s home edge shrink without fans,
      and by more or less than {ctx.theLeague}’s?
    </>
  );
  if (ch.status === "not_available") return <Chapter id="ch2" status={ch.status} reason={ch.reason} lede={lede} />;
  const cl = ch.club.closed;
  return (
    <Chapter
      id="ch2"
      status={ch.status}
      lede={lede}
      sample={
        <>
          Only {plural(cl.n_home, "home match", "home matches")} and {plural(cl.n_away, "away match", "away matches")} were
          behind closed doors, so the club’s closed-door figure is rough. That is true of every club: the closed-door
          period lasted about one season.
        </>
      }
      foot={
        <>
          Closed doors: {ch.closed_seasons.join(", ")}. With fans: the other matches of {seasonSpan(ch.baseline_seasons[0], ch.baseline_seasons.at(-1))}
          . Matches with limited crowds are left out of both groups. {ch.note}
        </>
      }
    >
      <Ch2Story d={ch} ctx={ctx} />
    </Chapter>
  );
}

function Ch2Story({ d, ctx }: { d: Ch2; ctx: StoryCtx }) {
  const { club } = ctx;
  const { closed, crowds, change, change_ci } = d.club;
  const lg = d.league;
  const cards = d.cards;
  const cardsOk =
    !!cards &&
    [cards.closed.home_yellows, cards.closed.away_yellows, cards.crowds.home_yellows, cards.crowds.away_yellows].every(
      (v) => typeof v === "number",
    );

  const zero = against(change_ci, 0);
  const vsLeague = against(change_ci, lg.change);
  const steps: StepDef<K>[] = [
    {
      key: "league",
      title: "The league",
      body: (
        <p>
          Home sides in {ctx.theLeague} had an edge of <L>{fmtSigned(lg.crowds_edge)}</L> points per match with fans
          and <L>{fmtSigned(lg.closed_edge)}</L> behind closed doors ({lg.n_closed.toLocaleString("en-GB")} matches): a
          change of <L>{fmtSigned(lg.change)}</L>.
        </p>
      ),
    },
    {
      key: "club",
      title: club.name,
      body: (
        <>
          <p>
            {club.name}’s home edge was <C>{fmtSigned(crowds.edge)}</C> with fans ({crowds.n_home} home and{" "}
            {crowds.n_away} away matches) and <C>{fmtSigned(closed.edge)}</C> behind closed doors: a change of{" "}
            <C>{fmtSigned(change)}</C>
            {hasCi(change_ci) && <> ({ciText(change_ci)})</>}.
          </p>
          <p>
            {zero === "inside"
              ? "The interval includes zero: with so few closed-door matches, the change can’t be told apart from chance."
              : zero === "unknown"
                ? "There are too few matches for an interval."
                : zero === "below"
                  ? "The whole interval is below zero: a clear drop without fans."
                  : "The whole interval is above zero: the edge grew without fans."}{" "}
            {vsLeague === "inside" && (
              <>
                It also includes the league’s change (<L>{fmtSigned(lg.change)}</L>), so the club’s change isn’t clearly
                different from the league’s.
              </>
            )}
          </p>
        </>
      ),
    },
  ];
  if (cardsOk)
    steps.push({
      key: "cards",
      title: "Yellow cards",
      body: (
        <p>
          {club.name} were shown <C>{fmt2(cards!.crowds.home_yellows!)}</C> yellow cards per home match with fans and{" "}
          <C>{fmt2(cards!.closed.home_yellows!)}</C> behind closed doors. Away: <C>{fmt2(cards!.crowds.away_yellows!)}</C>{" "}
          with fans, <C>{fmt2(cards!.closed.away_yellows!)}</C> without.
        </p>
      ),
    });

  return (
    <Scrolly
      steps={steps}
      label={`Slope chart: home edge with fans and behind closed doors, ${club.name} against the league.`}
      legend={(k) =>
        k === "cards" ? (
          <Legend
            items={[
              { kind: "club", label: `${club.name} at home` },
              { kind: "club-dash", label: `${club.name} away` },
            ]}
          />
        ) : (
          <Legend items={[...(k === "club" ? [{ kind: "club" as const, label: club.name }] : []), { kind: "league", label: "League" }]} />
        )
      }
      render={(k, size) =>
        k === "cards" && cardsOk ? (
          <SlopeChart
            size={size}
            left="With fans"
            right="Closed doors"
            unit="Yellow cards per match"
            format={fmt2}
            series={[
              { key: "h", kind: "club", a: cards!.crowds.home_yellows, b: cards!.closed.home_yellows, show: true },
              { key: "a", kind: "club-alt", a: cards!.crowds.away_yellows, b: cards!.closed.away_yellows, show: true },
            ]}
          />
        ) : (
          <SlopeChart
            size={size}
            left="With fans"
            right="Closed doors"
            unit="Home edge, points per match"
            format={fmtSigned}
            include={[0]}
            series={[
              { key: "lg", kind: "league", a: lg.crowds_edge, b: lg.closed_edge, show: true },
              { key: "club", kind: "club", a: crowds.edge, b: closed.edge, show: k === "club" },
            ]}
          />
        )
      }
    />
  );
}
