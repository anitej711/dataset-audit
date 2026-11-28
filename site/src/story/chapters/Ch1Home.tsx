import { scaleLinear } from "d3-scale";
import { line } from "d3-shape";
import { m } from "motion/react";
import type { Ch1, ClubFile, LeagueFile } from "../../data/types";
import { inset, Legend, padDomain, XAxis, YAxis, type Size } from "../../charts/core";
import { seasonTick, seasonTicks, startYear } from "../../lib/season";
import { plural } from "../../lib/format";
import { Chapter, type StoryCtx } from "../Chapter";
import { Scrolly, type StepDef } from "../Scrolly";
import { Numbers, or } from "../Numbers";
import { C, ciText, fmt2, fmtSigned, L, verdict } from "../text";

type Cloud = LeagueFile["team_seasons"];
type StepKey = "league" | "club" | "seasons" | "cloud";

function pearson(xs: number[], ys: number[]): number {
  const n = xs.length;
  if (n < 3) return 0;
  const mx = xs.reduce((a, b) => a + b, 0) / n;
  const my = ys.reduce((a, b) => a + b, 0) / n;
  let sxy = 0;
  let sxx = 0;
  let syy = 0;
  for (let i = 0; i < n; i++) {
    sxy += (xs[i]! - mx) * (ys[i]! - my);
    sxx += (xs[i]! - mx) ** 2;
    syy += (ys[i]! - my) ** 2;
  }
  return sxx && syy ? sxy / Math.sqrt(sxx * syy) : 0;
}

function linkWords(r: number): string {
  const a = Math.abs(r);
  const strength = a < 0.1 ? "almost no link" : a < 0.3 ? "a weak link" : a < 0.5 ? "a moderate link" : "a strong link";
  if (a < 0.1) return strength;
  return `${strength}: ${r > 0 ? "stronger" : "weaker"} sides tended to have bigger home edges`;
}

export function Ch1Home({ ch, ctx }: { ch: ClubFile["ch1"]; ctx: StoryCtx }) {
  const lede = (
    <>
      How many more points per match did {ctx.club.name} take at home than away, and how does that compare with{" "}
      {ctx.theLeague} over the same seasons?
    </>
  );
  if (ch.status === "not_available") return <Chapter id="ch1" status={ch.status} reason={ch.reason} lede={lede} />;
  const n = ch.by_season.length;
  return (
    <Chapter
      id="ch1"
      status={ch.status}
      lede={lede}
      sample={`${ctx.club.name} played ${plural(n, "completed season")} here; a single season can swing the home edge a long way.`}
      foot={
        <>
          Home edge = points per home match minus points per away match (3 for a win, 1 for a draw). The interval is a 95%
          bootstrap interval.
        </>
      }
    >
      <Ch1Story d={ch} ctx={ctx} />
      <Numbers
        caption={`${ctx.club.name}: points per match at home and away, and home edge against the league, by season`}
        head={["Season", "Home ppm", "Away ppm", "Home edge", "League edge"]}
        rows={ch.by_season.map((r) => [
          `${r.season}${r.short_season ? " *" : ""}`,
          or(r.home_ppg, fmt2),
          or(r.away_ppg, fmt2),
          or(r.edge, fmtSigned),
          fmtSigned(r.league_edge),
        ])}
      />
    </Chapter>
  );
}

function Ch1Story({ d, ctx }: { d: Ch1; ctx: StoryCtx }) {
  const { club } = ctx;
  const o = d.overall;
  const rows = d.by_season.filter((r) => r.edge !== null) as (Ch1["by_season"][number] & { edge: number })[];
  const best = rows.reduce((a, b) => (b.edge > a.edge ? b : a), rows[0]!);
  const worst = rows.reduce((a, b) => (b.edge < a.edge ? b : a), rows[0]!);
  const neg = rows.filter((r) => r.edge < 0).length;
  const short = rows.filter((r) => r.short_season).map((r) => r.season);

  const cloud: Cloud = ctx.league?.team_seasons ?? [];
  const mine = cloud.filter((t) => t.team === club.fd_name);
  const r = pearson(cloud.map((t) => t.ppg), cloud.map((t) => t.home_edge));

  const steps: StepDef<StepKey>[] = [
    {
      key: "league",
      title: "The league",
      body: (
        <p>
          In the {rows.length === 1 ? "one season" : plural(rows.length, "season")} {club.name} spent in {ctx.theLeague},
          the league’s home edge averaged{" "}
          <L>{fmtSigned(o.league_edge)}</L> points per match. The grey line is that edge, season by season.
        </p>
      ),
    },
    {
      key: "club",
      title: club.name,
      body: (
        <>
          <p>
            {club.name} took <C>{fmt2(o.home_ppg)}</C> points per home match and <C>{fmt2(o.away_ppg)}</C> per away match: a
            home edge of <C>{fmtSigned(o.edge)}</C>
            {ciText(o.edge_ci) && <> ({ciText(o.edge_ci)})</>}.
          </p>
          <p>
            That is {verdict(o.edge_ci, o.league_edge)} (<L>{fmtSigned(o.league_edge)}</L>).
          </p>
          <p className="step__aside">
            In goal difference per match, home minus away: <C>{fmtSigned(o.goal_edge)}</C>, league{" "}
            <L>{fmtSigned(o.league_goal_edge)}</L>.
          </p>
        </>
      ),
    },
  ];
  if (rows.length >= 2)
    steps.push({
      key: "seasons",
      title: "Season by season",
      body: (
        <>
          <p>
            Biggest home edge: <C>{best.season}</C> ({fmtSigned(best.edge)}). Smallest: <C>{worst.season}</C> (
            {fmtSigned(worst.edge)}).
          </p>
          <p>
            {neg === 0 ? (
              <>The edge was positive in every one of the {rows.length} seasons.</>
            ) : (
              <>
                In <C>{neg}</C> of {rows.length} seasons {club.name} did better away than at home (below the zero line).
              </>
            )}
          </p>
          {short.length > 0 && (
            <p className="step__aside">Hollow dots are shortened seasons ({short.join(", ")}).</p>
          )}
        </>
      ),
    });
  if (mine.length > 0 && cloud.length >= 20)
    steps.push({
      key: "cloud",
      title: `Against every ${ctx.leagueName} side`,
      body: (
        <>
          <p>
            Each grey dot is one club’s season in {ctx.theLeague} ({cloud.length.toLocaleString("en-GB")} in all): points per
            match across, home edge up. {club.name}’s {plural(mine.length, "season")} {mine.length === 1 ? "is" : "are"} in
            colour.
          </p>
          <p>
            Across the league there is {linkWords(r)} (correlation {r.toFixed(2).replace("-", "−")}).
          </p>
        </>
      ),
    });

  return (
    <Scrolly
      steps={steps}
      label={`${club.name}'s home edge by season against the league average, then every team-season in the league.`}
      legend={(k) => {
        return (
          <Legend
            items={[
              ...(k !== "league" ? [{ kind: "club" as const, label: club.name }] : []),
              k === "cloud"
                ? { kind: "league" as const, label: "Every club’s seasons" }
                : { kind: "league" as const, label: "League average" },
              ...(k === "club" || k === "seasons" ? [{ kind: "band" as const, label: `${club.name} overall, 95% interval` }] : []),
            ]}
          />
        );
      }}
      render={(k, size) => <Ch1Chart size={size} step={k} d={d} cloud={cloud} mine={mine} best={best} worst={worst} />}
    />
  );
}

function Ch1Chart({
  size,
  step,
  d,
  cloud,
  mine,
  best,
  worst,
}: {
  size: Size;
  step: StepKey;
  d: Ch1;
  cloud: Cloud;
  mine: Cloud;
  best: { season: string; edge: number };
  worst: { season: string; edge: number };
}) {
  const scatter = step === "cloud";
  const box = inset(size, 34, 20, scatter ? 46 : 30, 46);
  const rows = d.by_season;
  const years = rows.map((r) => startYear(r.season));
  const first = Math.min(...years);
  const last = Math.max(...years);
  const pad = first === last ? 1 : 0.5;
  const mineBy = new Map(mine.map((t) => [t.season, t]));

  const xTime = scaleLinear().domain([first - pad, last + pad]).range([box.x0, box.x1]);
  const ppgDom = padDomain(cloud.map((t) => t.ppg), [], 0.04);
  const xPpg = scaleLinear().domain([Math.max(0, ppgDom[0]), Math.min(3, ppgDom[1])]).range([box.x0, box.x1]).nice();

  const timeDom = padDomain(
    [...rows.map((r) => r.edge), ...rows.map((r) => r.league_edge), ...(d.overall.edge_ci ?? [])],
    [0],
  );
  const cloudDom = padDomain([...cloud.map((t) => t.home_edge)], [0], 0.04);
  const y = scaleLinear().domain(scatter ? cloudDom : timeDom).range([box.y1, box.y0]).nice();

  const full: { year: number; v: number | null }[] = [];
  const lgBy = new Map(rows.map((r) => [startYear(r.season), r.league_edge]));
  for (let yr = first; yr <= last; yr++) full.push({ year: yr, v: lgBy.get(yr) ?? null });
  const leaguePath =
    line<{ year: number; v: number | null }>()
      .defined((p) => p.v !== null)
      .x((p) => xTime(p.year))
      .y((p) => y(p.v ?? 0))(full) ?? "";

  const ci = d.overall.edge_ci;
  const showMean = step === "club" || step === "seasons";

  return (
    <g>
      <YAxis y={y} box={box} ticks={y.ticks(5)} format={fmtSigned} label="Home edge, points per match" zero />
      {scatter ? (
        <XAxis x={xPpg} box={box} ticks={xPpg.ticks(6)} format={fmt2} label="Points per match in the season" />
      ) : (
        <XAxis x={xTime} box={box} ticks={seasonTicks(first, last, Math.max(2, Math.floor((box.x1 - box.x0) / 78)))} format={seasonTick} />
      )}

      {/* grey cloud: every team-season in the league */}
      <m.g initial={false} animate={{ opacity: scatter ? 1 : 0 }} style={{ pointerEvents: "none" }}>
        {scatter &&
          cloud.map((t, i) => <circle key={i} cx={xPpg(t.ppg)} cy={y(t.home_edge)} r={2.6} className="c-cloud" />)}
      </m.g>

      {/* league average by season (with dots when there are too few seasons to draw a line) */}
      <m.path initial={false} animate={{ d: leaguePath, opacity: scatter ? 0 : 1 }} className="c-line c-line--league c-line--thick" />
      {rows.length <= 3 &&
        rows.map((r) => (
          <m.circle
            key={`lg-${r.season}`}
            initial={false}
            animate={{ cx: xTime(startYear(r.season)), cy: y(r.league_edge), opacity: scatter ? 0 : 1 }}
            r={4}
            className="c-dot c-dot--league"
          />
        ))}

      {/* club mean and interval */}
      <m.g initial={false} animate={{ opacity: showMean ? 1 : 0 }}>
        {ci && (
          <m.rect
            initial={false}
            animate={{ y: y(Math.max(ci[0], ci[1])), height: Math.abs(y(ci[0]) - y(ci[1])) }}
            x={box.x0}
            width={box.x1 - box.x0}
            className="c-band"
          />
        )}
        <m.line initial={false} animate={{ y1: y(d.overall.edge), y2: y(d.overall.edge) }} x1={box.x0} x2={box.x1} className="c-mean" />
      </m.g>

      {/* club seasons: x moves from season to points per match */}
      {rows.map((r) => {
        if (r.edge === null) return null;
        const t = mineBy.get(r.season);
        const cx = scatter ? (t ? xPpg(t.ppg) : xTime(startYear(r.season))) : xTime(startYear(r.season));
        const cy = y(scatter && t ? t.home_edge : r.edge);
        const visible = step !== "league" && (!scatter || !!t);
        return (
          <m.circle
            key={r.season}
            initial={false}
            animate={{ cx, cy, opacity: visible ? 1 : 0 }}
            r={scatter ? 4.5 : 5}
            className={`c-dot c-dot--club${r.short_season ? " c-dot--hollow" : ""}`}
          />
        );
      })}

      {/* best / worst callouts */}
      {step === "seasons" &&
        [
          { s: best, k: "best" },
          { s: worst, k: "worst" },
        ]
          .filter((c, i, arr) => i === 0 || c.s.season !== arr[0]!.s.season)
          .map(({ s, k }) => {
            const cx = xTime(startYear(s.season));
            const cy = y(s.edge);
            const right = cx < (box.x0 + box.x1) / 2;
            return (
              <m.g key={k} initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
                <circle cx={cx} cy={cy} r={9} className="c-halo c-halo--club" />
                <text
                  x={cx + (right ? 12 : -12)}
                  y={cy + (k === "best" ? -12 : 20)}
                  textAnchor={right ? "start" : "end"}
                  className="c-callout c-callout--club"
                >
                  {s.season} {fmtSigned(s.edge)}
                </text>
              </m.g>
            );
          })}
    </g>
  );
}
