import { scaleLinear } from "d3-scale";
import type { Ch3, ClubFile } from "../../data/types";
import { Legend, padDomain } from "../../charts/core";
import { DotRows, type DotRow } from "../../charts/DotRows";
import { seasonSpan } from "../../lib/format";
import { Chapter, type StoryCtx } from "../Chapter";
import { Scrolly, type StepDef } from "../Scrolly";
import { against, C, ciText, fmt1, fmt2, fmtSigned, hasCi, L } from "../text";

type K = "yellows" | "opponents" | "fouls";

export function Ch3Cards({ ch, ctx }: { ch: ClubFile["ch3"]; ctx: StoryCtx }) {
  const lede = (
    <>
      Were {ctx.club.name} booked more often away from home? Fouls per match help tell rougher play apart from a higher
      booking rate.
    </>
  );
  const foot = (s?: string[]) => (
    <>
      {s && <>Seasons with card data: {seasonSpan(s[0], s.at(-1))}. </>}
      Referee names are only published for England and Scotland, so individual referees are not analysed anywhere on this
      site.
    </>
  );
  if (ch.status === "not_available")
    return <Chapter id="ch3" status={ch.status} reason={ch.reason} lede={lede} />;
  return (
    <Chapter
      id="ch3"
      status={ch.status}
      lede={lede}
      sample="Fewer than 30 home or away matches have card data, so these rates can move a lot with a few bookings."
      foot={foot(ch.seasons)}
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

  const steps: StepDef<K>[] = [
    {
      key: "yellows",
      title: "Yellow cards",
      body: (
        <>
          <p>
            {club.name} were shown <C>{fmt2(c.home_yellows)}</C> yellow cards per home match and <C>{fmt2(c.away_yellows)}</C>{" "}
            per away match: <C>{fmtSigned(d.away_minus_home_yellows)}</C> away
            {ci && <> ({ciText(ci)})</>}. League sides: <L>{fmt2(lg.home_yellows)}</L> at home, <L>{fmt2(lg.away_yellows)}</L>{" "}
            away.
          </p>
          <p className="step__aside">
            Red cards per match: <C>{fmt2(c.home_reds)}</C> at home, <C>{fmt2(c.away_reds)}</C> away (league{" "}
            <L>{fmt2(lg.home_reds)}</L> and <L>{fmt2(lg.away_reds)}</L>).
          </p>
        </>
      ),
    },
    {
      key: "opponents",
      title: "Their opponents",
      body: (
        <p>
          The other side of the same matches: opponents visiting {club.name} were shown <C>{fmt2(c.home_opp_yellows)}</C>{" "}
          yellows per match, and <C>{fmt2(c.away_opp_yellows)}</C> when hosting them.
          {c.away_yellows > c.home_yellows && c.home_opp_yellows > c.away_opp_yellows && (
            <> Either way round, the away side collected more cards in {club.name}’s matches.</>
          )}
        </p>
      ),
    },
  ];
  if (hasFouls) {
    const foulsPct = Math.round((c.away_fouls! / c.home_fouls! - 1) * 100);
    const ratePct = Math.round((c.away_yellow_per_foul! / c.home_yellow_per_foul! - 1) * 100);
    const words = (p: number) => (p === 0 ? "about the same" : `${Math.abs(p)}% ${p > 0 ? "higher" : "lower"}`);
    const driver =
      ratePct > 0 && ratePct >= 2 * Math.max(0, foulsPct)
        ? "the booking rate per foul more than the number of fouls"
        : foulsPct > 0 && foulsPct >= 2 * Math.max(0, ratePct)
          ? "the number of fouls more than the booking rate"
          : null;
    steps.push({
      key: "fouls",
      title: "Per foul",
      body: (
        <>
          <p>
            {club.name} committed <C>{fmt1(c.home_fouls!)}</C> fouls per home match and <C>{fmt1(c.away_fouls!)}</C> per away
            match, and were booked <C>{fmt1(10 * c.home_yellow_per_foul!)}</C> times per 10 fouls at home against{" "}
            <C>{fmt1(10 * c.away_yellow_per_foul!)}</C> away (league <L>{fmt1(10 * lg.home_yellow_per_foul!)}</L> and{" "}
            <L>{fmt1(10 * lg.away_yellow_per_foul!)}</L>).
          </p>
          <p>
            Away from home, fouls per match were {words(foulsPct)} and bookings per foul {words(ratePct)} than at home.
            {moreAway && driver && <> Most of the extra away bookings come from {driver}.</>}
          </p>
        </>
      ),
    });
  }

  return (
    <Scrolly
      steps={steps}
      label={`Dot chart: yellow cards per match at home and away, ${club.name} against the league.`}
      legend={() => (
        <Legend
          items={[
            { kind: "club", label: `${club.name} at home` },
            { kind: "club-hollow", label: "Away" },
            { kind: "league", label: "League (home, away)" },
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
              label: `${club.name}: yellows per 10 fouls`,
              connect: true,
              marks: [
                { key: "h", v: 10 * c.home_yellow_per_foul!, style: "club" },
                { key: "a", v: 10 * c.away_yellow_per_foul!, style: "club-hollow" },
              ],
            },
            {
              key: "l-ypf",
              label: "League: yellows per 10 fouls",
              connect: true,
              marks: [
                { key: "h", v: 10 * lg.home_yellow_per_foul!, style: "league" },
                { key: "a", v: 10 * lg.away_yellow_per_foul!, style: "league-hollow" },
              ],
            },
          ];
          label = "Yellow cards per 10 fouls committed";
        } else {
          rows = [
            {
              key: "c-y",
              label: `${club.name}: yellow cards per match`,
              connect: true,
              marks: [
                { key: "h", v: c.home_yellows, style: "club" },
                { key: "a", v: c.away_yellows, style: "club-hollow" },
              ],
            },
            {
              key: "l-y",
              label: "League sides",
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
          label = "Yellow cards per match";
        }
        const dom = padDomain(rows.flatMap((r) => r.marks.map((mk) => mk.v)), [], 0.35, 0.6);
        const x = scaleLinear().domain(dom).nice();
        return (
          <DotRows
            size={size}
            rows={rows}
            domain={x.domain() as [number, number]}
            ticks={x.ticks(5)}
            format={fmt2}
            tickFormat={fmt1}
            axisLabel={label}
          />
        );
      }}
    />
  );
}
