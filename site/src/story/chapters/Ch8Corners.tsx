import type { Ch8, ClubFile, WDLShare } from "../../data/types";
import { StackRows, type StackRow } from "../../charts/StackRows";
import { fmtInt } from "../../lib/format";
import { Chapter, type StoryCtx } from "../Chapter";
import { Scrolly, type StepDef } from "../Scrolly";
import { Numbers, or } from "../Numbers";
import { Term } from "../Term";
import { gapWords } from "../plain";
import { C, fmt1, L, pct, ppts } from "../text";

type K = "corners" | "sot";

export function Ch8Corners({ ch, ctx }: { ch: ClubFile["ch8"]; ctx: StoryCtx }) {
  const headline = "Do corners win games?";
  const lede = (
    <>
      When {ctx.club.name} had more <Term k="corner">corners</Term> than the other team, did they win more often? And what
      about shots on target?
    </>
  );
  if (ch.status === "not_available")
    return <Chapter id="ch8" status={ch.status} reason={ch.reason} lede={lede} headline={headline} />;
  return (
    <Chapter
      id="ch8"
      status={ch.status}
      lede={lede}
      headline={headline}
      sample={`${ctx.club.name} had more corners than the opponent in only ${fmtInt(ch.won_corners.n)} games with corner data.`}
      foot={<>Games where both sides had the same number of corners (or shots on target) are left out of both groups.</>}
    >
      <Ch8Story d={ch} ctx={ctx} />
      <Numbers
        caption={`${ctx.club.name}: results when they had more or fewer corners, and more or fewer shots on target`}
        head={["Situation", "Games", "Won", "Drew", "Lost"]}
        rows={(
          [
            ["More corners than the opponent", ch.won_corners],
            ["Fewer corners", ch.lost_corners],
            ["League: team with more corners", ch.league_won_corners],
            ...(ch.won_sot && ch.lost_sot && ch.league_won_sot
              ? [
                  ["More shots on target than the opponent", ch.won_sot],
                  ["Fewer shots on target", ch.lost_sot],
                  ["League: team with more shots on target", ch.league_won_sot],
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
      big: { value: d.won_corners.won ?? 0, format: pct, unit: "of games won when they had more corners" },
      plain: (
        <>
          When they had fewer corners they still won {has(d.lost_corners) ? pct(d.lost_corners.won!) : "–"} of games
          {cGap !== null && <>: {gapWords(cGap)}</>}. A typical {ctx.leagueName} team with more corners won{" "}
          {has(d.league_won_corners) ? pct(d.league_won_corners.won!) : "–"}.
        </>
      ),
      nerd: (
        <p>
          More corners: won <C>{has(d.won_corners) ? pct(d.won_corners.won!) : "–"}</C> of {fmtInt(d.won_corners.n)} matches.
          Fewer: <C>{has(d.lost_corners) ? pct(d.lost_corners.won!) : "–"}</C> of {fmtInt(d.lost_corners.n)}
          {cGap !== null && <> ({ppts(d.won_corners.won!, d.lost_corners.won!)})</>}. League sides with more corners:{" "}
          <L>{has(d.league_won_corners) ? pct(d.league_won_corners.won!) : "–"}</L>. Corners per match: <C>{fmt1(d.corners_per_match)}</C>{" "}
          (league <L>{fmt1(d.league_corners_per_match)}</L>).
        </p>
      ),
    },
  ];
  if (sotOk) {
    const muchCloser = sGap !== null && cGap !== null && sGap > 2 * Math.max(cGap, 0) && sGap - cGap > 0.1;
    steps.push({
      key: "sot",
      title: "Shots on target",
      big: {
        value: d.won_sot!.won!,
        format: pct,
        unit: (
          <>
            of games won when they had more <Term k="shot-on-target">shots on target</Term>
          </>
        ),
      },
      plain: (
        <>
          With fewer shots on target they won only {pct(d.lost_sot!.won!)}.{" "}
          {muchCloser
            ? "Shots on target went with the result far more closely than corners did."
            : `Compare corners: ${cGap !== null ? gapWords(cGap) : "no comparison"} there, against ${sGap !== null ? gapWords(sGap) : "–"} here.`}
        </>
      ),
      nerd: (
        <p>
          More shots on target: won <C>{pct(d.won_sot!.won!)}</C> of {fmtInt(d.won_sot!.n)} matches. Fewer:{" "}
          <C>{pct(d.lost_sot!.won!)}</C> of {fmtInt(d.lost_sot!.n)}
          {sGap !== null && cGap !== null && (
            <>
              . Gap {ppts(d.won_sot!.won!, d.lost_sot!.won!).replace("+", "")}, against{" "}
              {ppts(d.won_corners.won!, d.lost_corners.won!).replace("+", "")} for corners
            </>
          )}
          . League sides with more shots on target won <L>{pct(d.league_won_sot!.won!)}</L>.
        </p>
      ),
    });
  }

  return (
    <Scrolly
      steps={steps}
      label={`Chart: how often ${club.name} won, drew and lost when they had more or fewer corners, and more or fewer shots on target.`}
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
            <span className="sw sw--league" aria-hidden="true" /> {ctx.leagueName} average in grey
          </li>
        </ul>
      )}
      render={(k, size) => {
        const rows: StackRow[] =
          k === "sot" && sotOk
            ? [
                { key: "ws", label: "More shots on target", note: `${fmtInt(d.won_sot!.n)} games`, kind: "club", parts: parts(d.won_sot!) },
                { key: "ls", label: "Fewer shots on target", note: `${fmtInt(d.lost_sot!.n)} games`, kind: "club", parts: parts(d.lost_sot!) },
                { key: "lws", label: "League average: more shots on target", note: `${fmtInt(d.league_won_sot!.n)} games`, kind: "league", parts: parts(d.league_won_sot!) },
              ]
            : [
                { key: "wc", label: "More corners", note: `${fmtInt(d.won_corners.n)} games`, kind: "club", parts: parts(d.won_corners) },
                { key: "lc", label: "Fewer corners", note: `${fmtInt(d.lost_corners.n)} games`, kind: "club", parts: parts(d.lost_corners) },
                { key: "lwc", label: "League average: more corners", note: `${fmtInt(d.league_won_corners.n)} games`, kind: "league", parts: parts(d.league_won_corners) },
              ];
        return <StackRows size={size} rows={rows} />;
      }}
    />
  );
}
