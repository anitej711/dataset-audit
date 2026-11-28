import type { Ch2, ClubFile } from "../../data/types";
import { Legend } from "../../charts/core";
import { SlopeChart } from "../../charts/SlopeChart";
import { plural, seasonSpan } from "../../lib/format";
import { Chapter, type StoryCtx } from "../Chapter";
import { Scrolly, type StepDef } from "../Scrolly";
import { Term } from "../Term";
import { edgeWords, moreFewer, oneDp } from "../plain";
import { against, C, ciText, fmt2, fmtSigned, hasCi, L } from "../text";

type K = "league" | "club" | "cards";

export function Ch2Crowds({ ch, ctx }: { ch: ClubFile["ch2"]; ctx: StoryCtx }) {
  const headline = `Do fans actually help ${ctx.club.name} at home?`;
  const lede = (
    <>
      In 2020 and 2021 most games were played in <Term k="closed-doors">empty stadiums</Term>. That’s a rare chance to see
      what playing at home is worth without a crowd.
    </>
  );
  if (ch.status === "not_available")
    return <Chapter id="ch2" status={ch.status} reason={ch.reason} lede={lede} headline={headline} />;
  const cl = ch.club.closed;
  return (
    <Chapter
      id="ch2"
      status={ch.status}
      lede={lede}
      headline={headline}
      sample={
        <>
          only {plural(cl.n_home, "home game")} and {plural(cl.n_away, "away game")} were played without fans, so the
          club’s no-fans figure is rough. That’s true of every club: the empty-stadium period lasted about one season.
        </>
      }
      foot={
        <>
          Without fans: {ch.closed_seasons.join(", ")}. With fans: the other games of{" "}
          {seasonSpan(ch.baseline_seasons[0], ch.baseline_seasons.at(-1))}. Games with limited crowds are left out of both
          groups. {ch.note}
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

  const certainty =
    zero === "inside"
      ? `With only ${plural(closed.n_home, "home game")} in empty stadiums, a change this size could easily be luck.`
      : zero === "below"
        ? "Even with so few games, that’s a clear drop."
        : zero === "above"
          ? "Even with so few games, that’s a clear rise."
          : "There are too few games to say how sure that is.";

  const steps: StepDef<K>[] = [
    {
      key: "league",
      title: ctx.leagueName,
      big: { value: lg.change, format: fmtSigned, tone: "league", unit: "points per game: change in the home boost without fans" },
      plain: (
        <>
          Across {ctx.theLeague}, home teams went from {edgeWords(lg.crowds_edge)} with fans to{" "}
          {edgeWords(lg.closed_edge)} in empty stadiums.
        </>
      ),
      nerd: (
        <p>
          League home edge (points per home match minus per away match): <L>{fmtSigned(lg.crowds_edge)}</L> with fans,{" "}
          <L>{fmtSigned(lg.closed_edge)}</L> behind closed doors ({lg.n_closed.toLocaleString("en-GB")} matches). Change{" "}
          <L>{fmtSigned(lg.change)}</L>.
        </p>
      ),
    },
    {
      key: "club",
      title: club.name,
      big: { value: change, format: fmtSigned, unit: "points per game: change in the home boost without fans" },
      plain: (
        <>
          {club.name} went from {edgeWords(crowds.edge)} with fans to {edgeWords(closed.edge)} without. {certainty}
        </>
      ),
      nerd: (
        <>
          <p>
            Home edge <C>{fmtSigned(crowds.edge)}</C> with fans ({crowds.n_home} home and {crowds.n_away} away matches),{" "}
            <C>{fmtSigned(closed.edge)}</C> behind closed doors ({closed.n_home} home, {closed.n_away} away). Change{" "}
            <C>{fmtSigned(change)}</C>
            {hasCi(change_ci) && (
              <>
                {" "}
                (<Term k="interval">95% interval</Term> {ciText(change_ci).replace("95% interval ", "")})
              </>
            )}
            .
          </p>
          {vsLeague === "inside" && (
            <p>
              The interval also includes the league’s change (<L>{fmtSigned(lg.change)}</L>), so the club’s change isn’t
              clearly different from the league’s.
            </p>
          )}
        </>
      ),
    },
  ];
  if (cardsOk) {
    const c = cards!;
    steps.push({
      key: "cards",
      title: "Yellow cards",
      big: {
        value: c.closed.home_yellows!,
        format: fmt2,
        unit: `yellow cards per home game without fans (${fmt2(c.crowds.home_yellows!)} with fans)`,
      },
      plain: (
        <>
          Without a crowd, referees showed {club.name} {moreFewer(c.closed.home_yellows!, c.crowds.home_yellows!)} yellow
          cards at home: about {oneDp(c.closed.home_yellows!)} a game against {oneDp(c.crowds.home_yellows!)}. Away it was
          about {oneDp(c.closed.away_yellows!)} against {oneDp(c.crowds.away_yellows!)}.
        </>
      ),
      nerd: (
        <p>
          Yellow cards per match: at home <C>{fmt2(c.crowds.home_yellows!)}</C> with fans, <C>{fmt2(c.closed.home_yellows!)}</C>{" "}
          without; away <C>{fmt2(c.crowds.away_yellows!)}</C> with fans, <C>{fmt2(c.closed.away_yellows!)}</C> without.
        </p>
      ),
    });
  }

  return (
    <Scrolly
      steps={steps}
      label={`Chart: the extra points per game at home with fans and in empty stadiums, ${club.name} against the ${ctx.leagueName} average.`}
      legend={(k) =>
        k === "cards" ? (
          <Legend
            items={[
              { kind: "club", label: `${club.name} at home` },
              { kind: "club-dash", label: `${club.name} away` },
            ]}
          />
        ) : (
          <Legend
            items={[
              ...(k === "club" ? [{ kind: "club" as const, label: club.name }] : []),
              { kind: "league", label: `${ctx.leagueName} average` },
            ]}
          />
        )
      }
      render={(k, size) =>
        k === "cards" && cardsOk ? (
          <SlopeChart
            size={size}
            left="With fans"
            right="Empty stadiums"
            unit="Yellow cards per game"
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
            right="Empty stadiums"
            unit="Extra points per game at home"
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
