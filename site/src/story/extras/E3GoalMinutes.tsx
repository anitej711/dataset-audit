import { useRef } from "react";
import { scaleBand, scaleLinear } from "d3-scale";
import type { ClubFile, E3 } from "../../data/types";
import { ChartBox, inset, Legend, YAxis, type Size } from "../../charts/core";
import { fmtInt } from "../../lib/format";
import { Chapter, type StoryCtx } from "../Chapter";
import { C, fmt1, L, pct } from "../text";
import { Numbers, or } from "../Numbers";
import { Lead } from "../Scrolly";
import { Term } from "../Term";
import { useEntrance } from "../../anim/react";

export function E3GoalMinutes({ ch, ctx }: { ch: ClubFile["e3"]; ctx: StoryCtx }) {
  const headline = `When in the game did ${ctx.club.name} score and let in goals?`;
  const lede = <>Goals in 2025/26, counted in 15-minute blocks.</>;
  if (ch.status === "not_available")
    return <Chapter id="e3" status={ch.status} reason={ch.reason} lede={lede} headline={headline} />;
  return (
    <Chapter
      id="e3"
      status={ch.status}
      lede={lede}
      headline={headline}
      foot={
        <>
          Source: {ch.source}. {fmtInt(ch.check.used)} of {fmtInt(ch.check.season_matches)} league matches used. 45+ and 90+
          are goals in stoppage time. One season only, so treat it as a snapshot.
        </>
      }
    >
      <E3Body d={ch} ctx={ctx} />
      <Numbers
        caption={`${ctx.club.name}: goals scored and conceded by minute block, ${ch.season}`}
        head={["Minutes", "Scored", "Let in", "League: average per team"]}
        rows={ch.bins.map((b, i) => [b, or(ch.scored[i], String), or(ch.conceded[i], String), or(ch.league_avg_per_team[i], fmt1)])}
      />
    </Chapter>
  );
}

function E3Body({ d, ctx }: { d: E3; ctx: StoryCtx }) {
  const { club } = ctx;
  const sum = (a: number[]) => a.reduce((x, y) => x + y, 0);
  const late = (a: number[]) => a.slice(-2).reduce((x, y) => x + y, 0); // 76–90 and 90+
  const sc = sum(d.scored);
  const co = sum(d.conceded);
  const lg = sum(d.league_avg_per_team);
  const stop = (a: number[]) => (a[3] ?? 0) + (a[7] ?? 0); // 45+ and 90+

  return (
    <div className="extra">
      <Lead
        title={d.season}
        big={{ value: sc ? late(d.scored) / sc : 0, format: pct, unit: "of their goals came from the 76th minute on" }}
        plain={
          <>
            Of the goals they let in, {co ? pct(late(d.conceded) / co) : "–"} came that late; across the league it was{" "}
            {lg ? pct(late(d.league_avg_per_team) / lg) : "–"}. In <Term k="stoppage-time">stoppage time</Term> they scored{" "}
            {stop(d.scored)} and let in {stop(d.conceded)}.
          </>
        }
        nerd={
          <p>
            League goals with a known minute: <C>{sc}</C> scored, <C>{co}</C> conceded. From the 76th minute (including
            stoppage time): <C>{late(d.scored)}</C> scored, <C>{late(d.conceded)}</C> conceded. Stoppage-time goals per team,
            league average: <L>{fmt1(stop(d.league_avg_per_team))}</L>.
          </p>
        }
      />
      <figure className="extra__figure">
        <Legend
          items={[
            { kind: "club", label: "Scored" },
            { kind: "club-hollow", label: "Let in" },
            { kind: "league-dash", label: "Average team in the league" },
          ]}
        />
        <div className="extra__chart">
          <ChartBox label={`Chart: when ${club.name}'s goals were scored and let in during ${d.season}, in 15-minute blocks, with the league average per team.`}>
            {(size) => <MinuteBars size={size} d={d} />}
          </ChartBox>
        </div>
      </figure>
    </div>
  );
}

function MinuteBars({ size, d }: { size: Size; d: E3 }) {
  const box = inset(size, 30, 10, 30, 36);
  const x = scaleBand<string>().domain(d.bins).range([box.x0, box.x1]).paddingInner(0.25).paddingOuter(0.1);
  const max = Math.max(1, ...d.scored, ...d.conceded, ...d.league_avg_per_team);
  const y = scaleLinear().domain([0, max * 1.15]).range([box.y1, box.y0]).nice();
  const bw = x.bandwidth() / 2;
  const ticks = y.ticks(5).filter((t) => Number.isInteger(t));
  const root = useRef<SVGGElement>(null);
  useEntrance(root, [{ sel: ".c-bar", how: "up" }], false);
  return (
    <g ref={root}>
      <YAxis y={y} box={box} ticks={ticks} format={String} label="Goals" />
      {d.bins.map((b, i) => {
        const x0 = x(b) ?? 0;
        const s = d.scored[i] ?? 0;
        const c = d.conceded[i] ?? 0;
        const l = d.league_avg_per_team[i] ?? 0;
        const stop = b.endsWith("+");
        return (
          <g key={b}>
            {stop && <rect x={x0 - 3} y={box.y0} width={bw * 2 + 6} height={box.y1 - box.y0} className="c-shade" />}
            <rect x={x0} y={y(s)} width={bw - 1} height={y(0) - y(s)} rx={2} className="c-bar c-bar--club" />
            <rect x={x0 + bw + 1} y={y(c)} width={bw - 1} height={y(0) - y(c)} rx={2} className="c-bar c-bar--club-outline" />
            <line x1={x0 - 3} x2={x0 + bw * 2 + 3} y1={y(l)} y2={y(l)} className="c-mark c-mark--league" />
            {bw > 9 && (
              <>
                <text x={x0 + bw / 2} y={y(s) - 5} textAnchor="middle" className="c-val c-val--club c-val--sm">
                  {s}
                </text>
                <text x={x0 + bw * 1.5} y={y(c) - 5} textAnchor="middle" className="c-tick">
                  {c}
                </text>
              </>
            )}
            <text x={x0 + bw} y={box.y1 + 18} textAnchor="middle" className={stop ? "c-tick c-tick--strong" : "c-tick"}>
              {b}
            </text>
          </g>
        );
      })}
    </g>
  );
}
