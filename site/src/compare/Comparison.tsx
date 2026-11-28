import { useContext, useRef, type CSSProperties } from "react";
import type { ClubFile } from "../data/types";
import { padDomain, StaticRender, useSize } from "../charts/core";
import { Badge } from "../components/Badge";
import { href } from "../router";
import { chapterMeta } from "../lib/chapters";
import { bestOn, pairAccents, rgbTriplet } from "../lib/color";
import { plural, seasonSpan, theLeague } from "../lib/format";
import { METRICS, type Metric, type MetricValue } from "./metrics";
import { Count, useStaggerIn } from "../anim/react";

/** Two loaded club files side by side. Each club is measured against its own league over its own seasons. */
export function Comparison({ a, b }: { a: ClubFile; b: ClubFile }) {
  const rows = useRef<HTMLElement>(null);
  useStaggerIn(rows, ".cmp-row, .cmp-group__h", { step: 28 });
  const sameLeague = a.league.slug === b.league.slug;
  if (sameLeague && a.club.slug === b.club.slug)
    return (
      <div className="card state">
        <p>Both sides are {a.club.name}. Pick a different club for one of them.</p>
      </div>
    );

  const col = pairAccents(a.club, b.club);
  const style = {
    "--ca": col.a,
    "--ca-rgb": rgbTriplet(col.a),
    "--cb": col.b,
    "--cb-rgb": rgbTriplet(col.b),
    "--on-ca": bestOn(col.a, ["#0b0d12", "#ffffff"]),
    "--on-cb": bestOn(col.b, ["#0b0d12", "#ffffff"]),
  } as CSSProperties;

  const metrics = METRICS.filter((m) => !m.sameLeagueOnly || sameLeague);
  const groups: { title: string; items: Metric[] }[] = [];
  for (const m of metrics) {
    const title = m.chapter === "hero" ? "Overview" : `${chapterMeta(m.chapter).label}. ${chapterMeta(m.chapter).title}`;
    const g = groups.at(-1);
    if (g && g.title === title) g.items.push(m);
    else groups.push({ title, items: [m] });
  }

  return (
    <article className="cmp" style={style} aria-label={`${a.club.name} compared with ${b.club.name}`} ref={rows}>
      {sameLeague ? <HeadToHead a={a} b={b} /> : <p className="notice cmp-note">
          Different leagues: each club is measured against its own league over its own seasons. Grey marks show that
          league’s figure, so compare each club’s gap to its league as well as the raw numbers.
        </p>}
      {col.bFrom !== "own" && (
        <p className="muted small cmp-colour-note">
          {b.club.name} is shown in {col.bFrom === "other-kit" ? "its other kit colour" : "a stand-in colour"} so the two
          clubs don’t look alike.
        </p>
      )}

      <div className="cmp-cols" aria-hidden="true">
        <span />
        <span className="cmp-cols__club cmp-cols__club--a">{a.club.name}</span>
        <span className="cmp-cols__club cmp-cols__club--b">{b.club.name}</span>
        <span className="cmp-cols__key">
          <span className="cmp-dot cmp-dot--a" /> <span className="cmp-dot cmp-dot--b" /> clubs ·{" "}
          <span className="cmp-tick" /> own league
        </span>
      </div>

      {groups.map((g) => (
        <section key={g.title} className="cmp-group" aria-label={g.title}>
          <h2 className="cmp-group__h">{g.title}</h2>
          {g.items.map((m) => (
            <Row key={m.key} m={m} va={m.get(a)} vb={m.get(b)} na={a.club.name} nb={b.club.name} />
          ))}
        </section>
      ))}
      <p className="muted small cmp-foot">
        {a.club.name}: {plural(a.hero.n_seasons, "completed season")} in {theLeague(a.league.name)}
        {a.hero.seasons.length > 0 && <> ({seasonSpan(a.hero.seasons[0], a.hero.seasons.at(-1))})</>}. {b.club.name}:{" "}
        {plural(b.hero.n_seasons, "completed season")} in {theLeague(b.league.name)}
        {b.hero.seasons.length > 0 && <> ({seasonSpan(b.hero.seasons[0], b.hero.seasons.at(-1))})</>}. Intervals are 95%.
        The full story for each club is on its own page.
      </p>
    </article>
  );
}

function HeadToHead({ a, b }: { a: ClubFile; b: ClubFile }) {
  const rec = a.e2.status === "ok" ? a.e2.opponents.find((o) => o.opp === b.club.fd_name) : undefined;
  if (!rec)
    return (
      <p className="notice cmp-note">
        Same league, but {a.club.name} and {b.club.name} never met in a completed {a.league.name} season in the data.
      </p>
    );
  return (
    <section className="card cmp-h2h" aria-label="Against each other">
      <h2 className="cmp-group__h">Against each other</h2>
      <p>
        {plural(rec.P, "league game")} in finished seasons (last {rec.last_season}):{" "}
        <strong className="cmp-a">{a.club.name}</strong> won <strong className="cmp-a">{rec.W}</strong>, {rec.D} drawn,{" "}
        <strong className="cmp-b">{b.club.name}</strong> won <strong className="cmp-b">{rec.L}</strong>. Goals {rec.GF}–{rec.GA}.
      </p>
      <div className="recbar cmp-h2h__bar" role="img" aria-label={`${a.club.name} ${rec.W} wins, ${rec.D} draws, ${b.club.name} ${rec.L} wins`}>
        <span className="recbar__seg cmp-seg--a" style={{ flexGrow: rec.W }} />
        <span className="recbar__seg rec--l" style={{ flexGrow: rec.D }} />
        <span className="recbar__seg cmp-seg--b" style={{ flexGrow: rec.L }} />
      </div>
    </section>
  );
}

function Value({ mv, m, side, name }: { mv: MetricValue; m: Metric; side: "a" | "b"; name: string }) {
  if (mv.v === null)
    return (
      <div className="cmp-val cmp-val--na">
        <span className="sr-only">{name}: </span>
        <span className="cmp-val__v">—</span>
        <span className="cmp-val__sub" title={mv.reason}>
          {mv.reason ?? "Not available"}
        </span>
      </div>
    );
  return (
    <div className={`cmp-val cmp-val--${side}`}>
      <span className="sr-only">{name}: </span>
      <span className="cmp-val__v">
        {m.noCount ? m.format(mv.v) : <Count value={mv.v} format={m.format} from={m.countFrom} />}
      </span>
      {typeof mv.league === "number" && <span className="cmp-val__sub v-league">league {m.format(mv.league)}</span>}
      {mv.status === "small_sample" && <span className="cmp-val__warn">few games</span>}
    </div>
  );
}

function Row({ m, va, vb, na, nb }: { m: Metric; va: MetricValue; vb: MetricValue; na: string; nb: string }) {
  const chart = !m.noChart && (va.v !== null || vb.v !== null);
  return (
    <div className="cmp-row">
      <div className="cmp-row__label">
        <span className="cmp-row__name">{m.label}</span>
        <span className="cmp-row__help">{m.help}</span>
      </div>
      <Value mv={va} m={m} side="a" name={na} />
      <Value mv={vb} m={m} side="b" name={nb} />
      <div className="cmp-row__chart" aria-hidden="true">
        {chart && <MiniChart va={va} vb={vb} signed={!!m.signed} />}
      </div>
    </div>
  );
}

/** Two short tracks on one axis: dot (club colour), interval, and a grey tick for the club's own league. */
function MiniChart({ va, vb, signed }: { va: MetricValue; vb: MetricValue; signed: boolean }) {
  const [ref, measured] = useSize<HTMLDivElement>();
  const fixed = useContext(StaticRender);
  const width = fixed?.width ?? measured.width;
  const H = 46;
  const vals = [va, vb].flatMap((x) => [x.v, x.league, ...(x.ci ?? [])]);
  // Keep a minimum span (40% of the largest value) so near-equal values don't get stretched to opposite ends.
  const big = Math.max(...vals.map((v) => (typeof v === "number" ? Math.abs(v) : 0)));
  const [d0, d1] = padDomain(vals, signed ? [0] : [], 0.1, Math.max(0.0001, big * 0.4));
  const x0 = 10;
  const x1 = Math.max(x0 + 10, width - 10);
  const x = (v: number) => x0 + ((v - d0) / (d1 - d0 || 1)) * (x1 - x0);
  const track = (mv: MetricValue, y: number, side: "a" | "b") => (
    <g>
      <line x1={x0} x2={x1} y1={y} y2={y} className="c-track" />
      {typeof mv.league === "number" && <line x1={x(mv.league)} x2={x(mv.league)} y1={y - 7} y2={y + 7} className="cmp-lg" />}
      {mv.ci && mv.v !== null && <line x1={x(mv.ci[0])} x2={x(mv.ci[1])} y1={y} y2={y} className={`cmp-ci cmp-ci--${side}`} />}
      {mv.v !== null && <circle cx={x(mv.v)} cy={y} r={6} className={`cmp-dotsvg cmp-dotsvg--${side}`} />}
    </g>
  );
  return (
    <div ref={ref} className="cmp-mini">
      {width > 0 && (
        <svg width={width} height={H}>
          {signed && d0 < 0 && d1 > 0 && <line x1={x(0)} x2={x(0)} y1={2} y2={H - 2} className="c-zero" />}
          {track(va, 13, "a")}
          {track(vb, 33, "b")}
        </svg>
      )}
    </div>
  );
}

/** Small club card used in the comparison header. */
export function ClubHead({ c, side }: { c: ClubFile; side: "a" | "b" }) {
  return (
    <div className={`cmp-club cmp-club--${side}`}>
      <Badge slug={c.club.slug} name={c.club.name} primary={c.club.primary} secondary={c.club.secondary} monogram={c.club.monogram} size={56} />
      <div className="cmp-club__text">
        <a className="cmp-club__name" href={href.club(c.league.slug, c.club.slug)}>
          {c.club.name}
        </a>
        <span className="muted small">
          {c.league.name}
          {c.hero.seasons.length > 0 && <> · {seasonSpan(c.hero.seasons[0], c.hero.seasons.at(-1))}</>}
        </span>
      </div>
    </div>
  );
}
