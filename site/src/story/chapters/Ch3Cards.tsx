import { scaleLinear } from "d3-scale";
import type { Ch3, ClubFile } from "../../data/types";
import { Legend, padDomain } from "../../charts/core";
import { DotRows, type DotRow } from "../../charts/DotRows";
import { seasonSpan } from "../../lib/format";
import { Chapter, type StoryCtx } from "../Chapter";
import { Scrolly, type StepDef } from "../Scrolly";
import { Term } from "../Term";
import { oneDp, signedPct, vsLeaguePlain } from "../plain";
import { against, C, ciText, fmt1, fmt2, fmtSigned, hasCi, L } from "../text";

type K = "yellows" | "opponents" | "fouls";

export function Ch3Cards({ ch, ctx }: { ch: ClubFile["ch3"]; ctx: StoryCtx }) {
  const headline = `How often are ${ctx.club.name} players booked, home and away?`;
  const lede = (
    <>
      Away teams usually pick up more yellow cards. Was that true for {ctx.club.name}, and was it because they fouled
      more?
    </>
  );
  if (ch.status === "not_available")
    return <Chapter id="ch3" status={ch.status} reason={ch.reason} lede={lede} headline={headline} />;
  return (
    <Chapter
      id="ch3"
      status={ch.status}
      lede={lede}
      headline={headline}
      sample="fewer than 30 home or away games have card data, so a few bookings can move these figures a lot."
      foot={
        <>
          Seasons with card data: {seasonSpan(ch.seasons[0], ch.seasons.at(-1))}. Referee names are only published for
          England and Scotland, so individual referees are not analysed anywhere on this site.
        </>
      }
    >
      <Ch3Story d={ch} ctx={ctx} />
    </Chapter>
  );
}

function Ch3Story({ d, ctx }: { d: Ch3; ctx: StoryCtx }) {
  const { club } = ctx;
  const c = d.club;
  const lg = d.league;
  const hasFouls =
    c.home_yellow_per_foul !== undefined &&
    c.away_yellow_per_foul !== undefined &&
    c.home_fouls !== undefined &&
    c.away_fouls !== undefined &&
    lg.home_yellow_per_foul !== undefined &&
    lg.away_yellow_per_foul !== undefined;
  const ci = hasCi(d.away_minus_home_ci) ? d.away_minus_home_ci : null;
  const moreAway = against(ci, 0) === "above";
  const diff = d.away_minus_home_yellows;
  const lgDiff = lg.away_yellows - lg.home_yellows;

  const steps: StepDef<K>[] = [
    {
      key: "yellows",
      title: "Yellow cards",
      big: {
        value: diff,
        format: fmtSigned,
        unit: diff >= 0 ? "more yellow cards per game away than at home" : "yellow cards per game: fewer away than at home",
      },
      plain: (
        <>
          {club.name} players got about {oneDp(c.home_yellows)} yellow cards a game at home and {oneDp(c.away_yellows)}{" "}
          away. The gap is {vsLeaguePlain(ci, lgDiff, ctx.theLeague)}.
        </>
      ),
      nerd: (
        <>
          <p>
            Yellow cards per match: <C>{fmt2(c.home_yellows)}</C> at home, <C>{fmt2(c.away_yellows)}</C> away; away minus home{" "}
            <C>{fmtSigned(diff)}</C>
            {ci && (
              <>
                {" "}
                (<Term k="interval">95% interval</Term> {ciText(ci).replace("95% interval ", "")})
              </>
            )}
            . League sides: <L>{fmt2(lg.home_yellows)}</L> at home, <L>{fmt2(lg.away_yellows)}</L> away.
          </p>
          <p>
            Red cards per match: <C>{fmt2(c.home_reds)}</C> at home, <C>{fmt2(c.away_reds)}</C> away (league{" "}
            <L>{fmt2(lg.home_reds)}</L> and <L>{fmt2(lg.away_reds)}</L>).
          </p>
        </>
      ),
    },
    {
      key: "opponents",
      title: "Their opponents",
      big: { value: c.home_opp_yellows, format: fmt2, unit: `yellow cards a game for teams visiting ${club.name}` },
      plain: (
        <>
          The other side of the same games: visiting teams got about {oneDp(c.home_opp_yellows)} a game at {club.name}’s
          ground, and home teams got about {oneDp(c.away_opp_yellows)} when {club.name} visited.
          {c.away_yellows > c.home_yellows && c.home_opp_yellows > c.away_opp_yellows && (
            <> Either way round, the away team picked up more cards.</>
          )}
        </>
      ),
      nerd: (
        <p>
          Opponents’ yellow cards per match: <C>{fmt2(c.home_opp_yellows)}</C> when {club.name} were at home,{" "}
          <C>{fmt2(c.away_opp_yellows)}</C> when they were away.
        </p>
      ),
    },
  ];
  if (hasFouls) {
    const foulsChange = c.away_fouls! / c.home_fouls! - 1;
    const rateChange = c.away_yellow_per_foul! / c.home_yellow_per_foul! - 1;
    const foulsPct = Math.round(foulsChange * 100);
    const ratePct = Math.round(rateChange * 100);
    const words = (p: number) => (p === 0 ? "about the same" : `${Math.abs(p)}% ${p > 0 ? "higher" : "lower"}`);
    const driver =
      ratePct > 0 && ratePct >= 2 * Math.max(0, foulsPct)
        ? "being booked more often for each foul, more than from fouling more"
        : foulsPct > 0 && foulsPct >= 2 * Math.max(0, ratePct)
          ? "fouling more, more than from being booked more often for each foul"
          : null;
    steps.push({
      key: "fouls",
      title: "For each foul",
      big: {
        value: rateChange,
        format: signedPct,
        unit: "change in bookings per foul, away compared with at home",
      },
      plain: (
        <>
          Away from home {club.name} committed{" "}
          {foulsPct === 0 ? "about as many fouls as at home" : `${Math.abs(foulsPct)}% ${foulsPct > 0 ? "more" : "fewer"} fouls`}
          , and each foul was{" "}
          {ratePct === 0 ? "about as likely to be booked" : `${Math.abs(ratePct)}% ${ratePct > 0 ? "more" : "less"} likely to be booked`}
          .
          {moreAway && driver && <> Most of the extra away bookings came from {driver}.</>}
        </>
      ),
      nerd: (
        <p>
          Fouls per match: <C>{fmt1(c.home_fouls!)}</C> at home, <C>{fmt1(c.away_fouls!)}</C> away. Yellow cards per 10 fouls:{" "}
          <C>{fmt1(10 * c.home_yellow_per_foul!)}</C> at home, <C>{fmt1(10 * c.away_yellow_per_foul!)}</C> away (league{" "}
          <L>{fmt1(10 * lg.home_yellow_per_foul!)}</L> and <L>{fmt1(10 * lg.away_yellow_per_foul!)}</L>). Away vs home:
          fouls {words(foulsPct)}, bookings per foul {words(ratePct)}.
        </p>
      ),
    });
  }

  return (
    <Scrolly
      steps={steps}
      label={`Chart: yellow cards per game at home and away, ${club.name} against the ${ctx.leagueName} average.`}
      legend={() => (
        <Legend
          items={[
            { kind: "club", label: `${club.name} at home` },
            { kind: "club-hollow", label: "Away" },
            { kind: "league", label: `${ctx.leagueName} average (home, away)` },
          ]}
        />
      )}
      render={(k, size) => {
        let rows: DotRow[];
        let label: string;
        if (k === "fouls" && hasFouls) {
          rows = [
            {
              key: "c-ypf",
              label: `${club.name}: yellow cards per 10 fouls`,
              connect: true,
              marks: [
                { key: "h", v: 10 * c.home_yellow_per_foul!, style: "club" },
                { key: "a", v: 10 * c.away_yellow_per_foul!, style: "club-hollow" },
              ],
            },
            {
              key: "l-ypf",
              label: `${ctx.leagueName}: yellow cards per 10 fouls`,
              connect: true,
              marks: [
                { key: "h", v: 10 * lg.home_yellow_per_foul!, style: "league" },
                { key: "a", v: 10 * lg.away_yellow_per_foul!, style: "league-hollow" },
              ],
            },
          ];
          label = "Yellow cards for every 10 fouls";
        } else {
          rows = [
            {
              key: "c-y",
              label: `${club.name}: yellow cards per game`,
              connect: true,
              marks: [
                { key: "h", v: c.home_yellows, style: "club" },
                { key: "a", v: c.away_yellows, style: "club-hollow" },
              ],
            },
            {
              key: "l-y",
              label: `${ctx.leagueName} average`,
              connect: true,
              marks: [
                { key: "h", v: lg.home_yellows, style: "league" },
                { key: "a", v: lg.away_yellows, style: "league-hollow" },
              ],
            },
          ];
          if (k === "opponents")
            rows.push({
              key: "c-opp",
              label: `${club.name}’s opponents`,
              connect: true,
              marks: [
                { key: "h", v: c.home_opp_yellows, style: "club" },
                { key: "a", v: c.away_opp_yellows, style: "club-hollow" },
              ],
            });
          label = "Yellow cards per game";
        }
        const dom = padDomain(rows.flatMap((r) => r.marks.map((mk) => mk.v)), [], 0.35, 0.6);
        const x = scaleLinear().domain(dom).nice();
        return (
          <DotRows size={size} rows={rows} domain={x.domain() as [number, number]} ticks={x.ticks(5)} format={fmt2} tickFormat={fmt1} axisLabel={label} />
        );
      }}
    />
  );
}
