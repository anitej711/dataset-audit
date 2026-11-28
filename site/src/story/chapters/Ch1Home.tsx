import { useRef } from "react";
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
import { linkPlain, pointsWords, vsLeaguePlain } from "../plain";
import { Term } from "../Term";
import { useDrawOnView, usePopInOnce } from "../../anim/react";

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

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
const int = (n: number) => Math.round(n).toLocaleString("en-GB");

export function Ch1Home({ ch, ctx }: { ch: ClubFile["ch1"]; ctx: StoryCtx }) {
  const headline = `How much does playing at home help ${ctx.club.name}?`;
  const lede = (
    <>
      Most teams do better at their own ground. Here’s how much better {ctx.club.name} did, and whether that’s unusual for{" "}
      {ctx.theLeague}.
    </>
  );
  if (ch.status === "not_available")
    return <Chapter id="ch1" status={ch.status} reason={ch.reason} lede={lede} headline={headline} />;
  const n = ch.by_season.length;
  return (
    <Chapter
      id="ch1"
      status={ch.status}
      lede={lede}
      headline={headline}
      sample={`${ctx.club.name} played only ${n === 1 ? "one season" : plural(n, "season")} here, and a single season can swing these numbers a lot.`}
      foot={
        <>
          How it’s worked out: points per home game minus points per away game (3 for a win, 1 for a draw). The shaded band
          is a 95% bootstrap interval.
        </>
      }
    >
      <Ch1Story d={ch} ctx={ctx} />
      <Numbers
        caption={`${ctx.club.name}: points per game at home and away, and the extra at home against the league, by season`}
        head={["Season", "Points per game at home", "Points per game away", "Extra at home", "League: extra at home"]}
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
  const pos = rows.filter((r) => r.edge > 0).length;
  const neg = rows.filter((r) => r.edge < 0).length;
  const level = rows.length - pos - neg;
  const short = rows.filter((r) => r.short_season).map((r) => r.season);
  const seasonsHere = rows.length === 1 ? "the one season" : `the ${plural(rows.length, "season")}`;

  const cloud: Cloud = ctx.league?.team_seasons ?? [];
  const mine = cloud.filter((t) => t.team === club.fd_name);
  const r = pearson(cloud.map((t) => t.ppg), cloud.map((t) => t.home_edge));

  const le = o.league_edge;
  const vs = vsLeaguePlain(o.edge_ci, le, ctx.theLeague);
  const clubPlain =
    o.edge >= 0.05 ? (
      <>
        {club.name} picked up {pointsWords(o.edge)} more per game at home than away: {vs}.
      </>
    ) : o.edge <= -0.05 ? (
      <>
        {club.name} actually picked up {pointsWords(o.edge)} more per game away than at home: {vs}.
      </>
    ) : (
      <>
        {club.name} picked up about the same at home as away: {vs}.
      </>
    );

  const steps: StepDef<StepKey>[] = [
    {
      key: "league",
      title: cap(ctx.theLeague),
      big: {
        value: le,
        format: fmtSigned,
        tone: "league",
        unit: (
          <>
            <Term k="points">points</Term> per game better at home
          </>
        ),
      },
      plain:
        le >= 0.05 ? (
          <>
            In {seasonsHere} {club.name} spent in {ctx.theLeague}, home teams picked up {pointsWords(le)} more per game than
            away teams.
          </>
        ) : (
          <>
            In {seasonsHere} {club.name} spent in {ctx.theLeague}, home and away teams picked up about the same per game.
          </>
        ),
      nerd: (
        <p>
          League <Term k="home-edge">home edge</Term> (points per home match minus points per away match), averaged over the
          same {plural(rows.length, "season")}: <L>{fmtSigned(le)}</L>. The grey line shows it season by season.
        </p>
      ),
    },
    {
      key: "club",
      title: club.name,
      big: {
        value: o.edge,
        format: fmtSigned,
        unit: o.edge >= 0 ? "points per game better at home" : "points per game: better away",
      },
      plain: clubPlain,
      nerd: (
        <>
          <p>
            Points per match: <C>{fmt2(o.home_ppg)}</C> at home, <C>{fmt2(o.away_ppg)}</C> away. Home edge{" "}
            <C>{fmtSigned(o.edge)}</C>
            {ciText(o.edge_ci) && (
              <>
                {" "}
                (<Term k="interval">95% interval</Term> {ciText(o.edge_ci).replace("95% interval ", "")}, from a{" "}
                <Term k="bootstrap">bootstrap</Term>)
              </>
            )}
            .
          </p>
          <p>
            League average over the same seasons: <L>{fmtSigned(le)}</L>. The club’s figure is {verdict(o.edge_ci, le)}.
          </p>
          <p>
            <Term k="goal-difference">Goal difference</Term> per match, home minus away: <C>{fmtSigned(o.goal_edge)}</C>{" "}
            (league <L>{fmtSigned(o.league_goal_edge)}</L>).
          </p>
        </>
      ),
    },
  ];
  if (rows.length >= 2)
    steps.push({
      key: "seasons",
      title: "Season by season",
      big: { value: pos, format: int, unit: `of ${rows.length} seasons better at home` },
      plain:
        neg === 0 && level === 0 ? (
          <>
            {club.name} did better at home than away in every one of their {rows.length} seasons here. The biggest gap came
            in {best.season}.
          </>
        ) : (
          <>
            The biggest home boost came in {best.season}.
            {neg > 0 && (
              <>
                {" "}
                In {neg === 1 ? "one season" : `${neg} seasons`} they actually did better away (the dots below the dashed
                zero line).
              </>
            )}
            {level > 0 && <> In {level === 1 ? "one season" : `${level} seasons`} there was no difference.</>}
          </>
        ),
      nerd: (
        <>
          <p>
            Biggest home edge: <C>{best.season}</C> ({fmtSigned(best.edge)}). Smallest: <C>{worst.season}</C> (
            {fmtSigned(worst.edge)}). Seasons below zero: {neg}.
          </p>
          {short.length > 0 && (
            <p>
              Hollow dots are <Term k="short-season">shortened seasons</Term> ({short.join(", ")}).
            </p>
          )}
        </>
      ),
    });
  if (mine.length > 0 && cloud.length >= 20)
    steps.push({
      key: "cloud",
      title: `Every ${ctx.leagueName} team, every season`,
      big: { value: cloud.length, format: int, unit: "team seasons, one grey dot each", tone: "league" },
      plain: (
        <>
          Do better teams get a bigger boost from playing at home? Across {ctx.theLeague},{" "}
          {Math.abs(r) < 0.1
            ? "hardly at all: the better teams (further right) don’t sit noticeably higher."
            : r > 0
              ? `${linkPlain(r)}: the better teams (further right) tend to sit a little higher.`
              : `${linkPlain(r)}, and the other way round: the better teams (further right) tend to sit a little lower.`}{" "}
          {club.name}’s {mine.length === 1 ? "season is" : "seasons are"} in colour.
        </>
      ),
      nerd: (
        <p>
          <Term k="correlation">Correlation</Term> between points per match and home edge across all{" "}
          {cloud.length.toLocaleString("en-GB")} team-seasons: r = {r.toFixed(2).replace("-", "−")}.
        </p>
      ),
    });

  return (
    <Scrolly
      steps={steps}
      label={`Chart: how many more points per game ${club.name} picked up at home than away, season by season, against the ${ctx.leagueName} average; then every team's season in the league.`}
      legend={(k) => (
        <Legend
          items={[
            ...(k !== "league" ? [{ kind: "club" as const, label: `${club.name}, each season` }] : []),
            k === "cloud"
              ? { kind: "league" as const, label: `Every ${ctx.leagueName} team’s season` }
              : { kind: "league" as const, label: `${ctx.leagueName} average` },
            ...(k === "club" || k === "seasons"
              ? [{ kind: "band" as const, label: `${club.name} overall (band: likely range)` }]
              : []),
          ]}
        />
      )}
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
  const root = useRef<SVGGElement>(null);
  useDrawOnView(root); // the league line draws itself the first time the chart is in view
  usePopInOnce(root, ".c-dot--club", step === "club"); // the club's season dots pop in when they first appear

  return (
    <g ref={root}>
      <YAxis y={y} box={box} ticks={y.ticks(5)} format={fmtSigned} label="Extra points per game at home" zero />
      {scatter ? (
        <XAxis x={xPpg} box={box} ticks={xPpg.ticks(6)} format={fmt2} label="Points per game over the season (better teams →)" />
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
