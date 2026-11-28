import { scaleBand, scaleLinear } from "d3-scale";
import type { ClubFile, E3 } from "../../data/types";
import { ChartBox, inset, Legend, YAxis, type Size } from "../../charts/core";
import { fmtInt } from "../../lib/format";
import { Chapter, type StoryCtx } from "../Chapter";
import { C, fmt1, L, pct } from "../text";
import { Numbers, or } from "../Numbers";

export function E3GoalMinutes({ ch, ctx }: { ch: ClubFile["e3"]; ctx: StoryCtx }) {
  const lede = <>When in the match {ctx.club.name}’s goals were scored and conceded in 2025/26, in 15-minute blocks.</>;
  if (ch.status === "not_available") return <Chapter id="e3" status={ch.status} reason={ch.reason} lede={lede} />;
  return (
    <Chapter
      id="e3"
      status={ch.status}
      lede={lede}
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
        head={["Minutes", "Scored", "Conceded", "League average per team"]}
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
      <div className="extra__text">
        <p>
          {club.name} scored <C>{sc}</C> and conceded <C>{co}</C> league goals with a known minute. From the 76th minute on
          they scored <C>{sc ? pct(late(d.scored) / sc) : "–"}</C> of their goals and conceded{" "}
          <C>{co ? pct(late(d.conceded) / co) : "–"}</C> of the goals against them; the league’s share was{" "}
          <L>{lg ? pct(late(d.league_avg_per_team) / lg) : "–"}</L>.
        </p>
        <p className="muted">
          In stoppage time: <C>{stop(d.scored)}</C> scored, <C>{stop(d.conceded)}</C> conceded (league average per team{" "}
          <L>{fmt1(stop(d.league_avg_per_team))}</L>).
        </p>
      </div>
      <figure className="extra__figure">
        <Legend
          items={[
            { kind: "club", label: "Scored" },
            { kind: "club-hollow", label: "Conceded" },
            { kind: "league-dash", label: "League average per team" },
          ]}
        />
        <div className="extra__chart">
          <ChartBox label={`${club.name}'s goals scored and conceded by minute block in ${d.season}, with the league average per team.`}>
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
  return (
    <g>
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
