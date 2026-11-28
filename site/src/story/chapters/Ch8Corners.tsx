import type { Ch8, ClubFile, WDLShare } from "../../data/types";
import { StackRows, type StackRow } from "../../charts/StackRows";
import { fmtInt } from "../../lib/format";
import { Chapter, type StoryCtx } from "../Chapter";
import { Scrolly, type StepDef } from "../Scrolly";
import { Numbers, or } from "../Numbers";
import { C, fmt1, L, pct, ppts } from "../text";

type K = "corners" | "sot";

export function Ch8Corners({ ch, ctx }: { ch: ClubFile["ch8"]; ctx: StoryCtx }) {
  const lede = (
    <>
      When {ctx.club.name} won more corners than the opponent, did they win the match more often? And what about shots on
      target?
    </>
  );
  if (ch.status === "not_available") return <Chapter id="ch8" status={ch.status} reason={ch.reason} lede={lede} />;
  return (
    <Chapter
      id="ch8"
      status={ch.status}
      lede={lede}
      sample={`${ctx.club.name} won the corner count in only ${fmtInt(ch.won_corners.n)} matches with corner data.`}
      foot={<>Matches where both sides had the same number of corners (or shots on target) are left out of both groups.</>}
    >
      <Ch8Story d={ch} ctx={ctx} />
      <Numbers
        caption={`${ctx.club.name}: results when winning or losing the corner and shots-on-target counts`}
        head={["Situation", "Matches", "Won", "Drew", "Lost"]}
        rows={(
          [
            ["Won the corner count", ch.won_corners],
            ["Lost the corner count", ch.lost_corners],
            ["League: won the corner count", ch.league_won_corners],
            ...(ch.won_sot && ch.lost_sot && ch.league_won_sot
              ? [
                  ["Won the shots-on-target count", ch.won_sot],
                  ["Lost the shots-on-target count", ch.lost_sot],
                  ["League: won the shots-on-target count", ch.league_won_sot],
                ]
              : []),
          ] as [string, WDLShare][]
        ).map(([lab, w]) => [lab, fmtInt(w.n), or(w.won, pct), or(w.drew, pct), or(w.lost, pct)])}
      />
    </Chapter>
  );
}

const parts = (w: WDLShare) => [
  { key: "W" as const, v: w.won ?? 0 },
  { key: "D" as const, v: w.drew ?? 0 },
  { key: "L" as const, v: w.lost ?? 0 },
];

function Ch8Story({ d, ctx }: { d: Ch8; ctx: StoryCtx }) {
  const { club } = ctx;
  const sotOk = !!d.won_sot && !!d.lost_sot && !!d.league_won_sot && d.won_sot.n > 0 && d.lost_sot.n > 0;
  const has = (w: WDLShare) => w.n > 0 && w.won !== undefined;
  const cGap = has(d.won_corners) && has(d.lost_corners) ? d.won_corners.won! - d.lost_corners.won! : null;
  const sGap = sotOk ? d.won_sot!.won! - d.lost_sot!.won! : null;

  const steps: StepDef<K>[] = [
    {
      key: "corners",
      title: "Corners",
      body: (
        <>
          <p>
            When {club.name} won the corner count they won <C>{has(d.won_corners) ? pct(d.won_corners.won!) : "–"}</C> of
            those {fmtInt(d.won_corners.n)} matches; when they lost it, <C>{has(d.lost_corners) ? pct(d.lost_corners.won!) : "–"}</C>{" "}
            of {fmtInt(d.lost_corners.n)}
            {cGap !== null && <> ({ppts(d.won_corners.won!, d.lost_corners.won!)})</>}. League sides that won the corner count
            won <L>{has(d.league_won_corners) ? pct(d.league_won_corners.won!) : "–"}</L>.
          </p>
          <p className="step__aside">
            {club.name} averaged <C>{fmt1(d.corners_per_match)}</C> corners per match (league <L>{fmt1(d.league_corners_per_match)}</L>).
          </p>
        </>
      ),
    },
  ];
  if (sotOk)
    steps.push({
      key: "sot",
      title: "Shots on target",
      body: (
        <p>
          Winning the shots-on-target count: won <C>{pct(d.won_sot!.won!)}</C> of {fmtInt(d.won_sot!.n)} matches. Losing it:{" "}
          <C>{pct(d.lost_sot!.won!)}</C> of {fmtInt(d.lost_sot!.n)}
          {sGap !== null && cGap !== null && (
            <>
              . A gap of {ppts(d.won_sot!.won!, d.lost_sot!.won!).replace("+", "")}, against{" "}
              {ppts(d.won_corners.won!, d.lost_corners.won!).replace("+", "")} for corners
            </>
          )}
          . League sides that won it won <L>{pct(d.league_won_sot!.won!)}</L>.
        </p>
      ),
    });

  return (
    <Scrolly
      steps={steps}
      label={`Won, drawn and lost shares for ${club.name} when winning or losing the corner and shots-on-target counts.`}
      legend={() => (
        <ul className="legend">
          <li>
            <span className="sw sw--won" aria-hidden="true" /> Won
          </li>
          <li>
            <span className="sw sw--drew" aria-hidden="true" /> Drew
          </li>
          <li>
            <span className="sw sw--lost" aria-hidden="true" /> Lost
          </li>
          <li>
            <span className="sw sw--league" aria-hidden="true" /> League in grey
          </li>
        </ul>
      )}
      render={(k, size) => {
        const rows: StackRow[] =
          k === "sot" && sotOk
            ? [
                { key: "ws", label: `${club.name} won the shots-on-target count`, note: `${fmtInt(d.won_sot!.n)} matches`, kind: "club", parts: parts(d.won_sot!) },
                { key: "ls", label: `${club.name} lost it`, note: `${fmtInt(d.lost_sot!.n)} matches`, kind: "club", parts: parts(d.lost_sot!) },
                { key: "lws", label: "League: side that won the count", note: `${fmtInt(d.league_won_sot!.n)} matches`, kind: "league", parts: parts(d.league_won_sot!) },
              ]
            : [
                { key: "wc", label: `${club.name} won the corner count`, note: `${fmtInt(d.won_corners.n)} matches`, kind: "club", parts: parts(d.won_corners) },
                { key: "lc", label: `${club.name} lost it`, note: `${fmtInt(d.lost_corners.n)} matches`, kind: "club", parts: parts(d.lost_corners) },
                { key: "lwc", label: "League: side that won the count", note: `${fmtInt(d.league_won_corners.n)} matches`, kind: "league", parts: parts(d.league_won_corners) },
              ];
        return <StackRows size={size} rows={rows} />;
      }}
    />
  );
}
