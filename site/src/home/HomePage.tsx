// The landing page: a giant animated title with a ball you can kick about, two scroll-linked football scenes (a passing
// move that ends in a goal; famous match balls opening into one another beside the crowd story), then the league
// picker. Every number is computed from the league files (summary.ts). With reduced motion (or in tests) the
// scenes render as ordinary sections with every caption shown, and nothing animates.
import { useEffect, useId, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { createScope } from "animejs/scope";
import { api, useResource } from "../data/api";
import { animationsOn } from "../anim/env";
import { fmtInt, fmtSigned } from "../lib/format";
import { LeagueCard } from "../pages/LeaguePicker";
import { ErrorCard, Loading, Skeleton } from "../components/States";
import { pointsWords } from "../story/plain";
import { summarise, type HomeSummary } from "./summary";
import { ballScene, grassFade, heroBall, heroIntro, leagueGrid, pitchScene, type Counter } from "./scenes";
import { BALLS, BALL_R, type BallDesign } from "./balls";
import "@fontsource/caveat/latin-700.css";
import "../styles/home.css";

const Letters = ({ text, cls }: { text: string; cls: string }) => (
  <>
    {[...text].map((ch, i) =>
      ch === " " ? (
        <span key={i} className="sp">
          {" "}
        </span>
      ) : (
        <span key={i} className={cls}>
          {ch}
        </span>
      ),
    )}
  </>
);

/** A classic black-and-white ball (centre pentagon, five half-panels at the edge). */
function Ball() {
  const pent = (cx: number, cy: number, r: number, rot = -90) =>
    Array.from({ length: 5 }, (_, k) => {
      const a = ((rot + k * 72) * Math.PI) / 180;
      return `${(cx + r * Math.cos(a)).toFixed(1)},${(cy + r * Math.sin(a)).toFixed(1)}`;
    }).join(" ");
  const outer = Array.from({ length: 5 }, (_, k) => {
    const a = ((-90 + k * 72) * Math.PI) / 180;
    return { x: 50 + 47 * Math.cos(a), y: 50 + 47 * Math.sin(a), ix: 50 + 17 * Math.cos(a), iy: 50 + 17 * Math.sin(a) };
  });
  return (
    <svg className="ball-svg" viewBox="0 0 100 100">
      <defs>
        <radialGradient id="ball-shade" cx="38%" cy="32%" r="70%">
          <stop offset="0" stopColor="#ffffff" />
          <stop offset="0.75" stopColor="#e4e7ec" />
          <stop offset="1" stopColor="#aeb4be" />
        </radialGradient>
        <clipPath id="ball-clip">
          <circle cx="50" cy="50" r="47" />
        </clipPath>
      </defs>
      <circle cx="50" cy="50" r="47" fill="url(#ball-shade)" />
      <g clipPath="url(#ball-clip)" fill="#14171e">
        <polygon points={pent(50, 50, 17)} />
        {outer.map((o, k) => (
          <polygon key={k} points={pent(o.x, o.y, 15, -90 + k * 72 + 180)} />
        ))}
      </g>
      <g stroke="#14171e" strokeWidth="2.2" clipPath="url(#ball-clip)">
        {outer.map((o, k) => (
          <line key={k} x1={o.ix} y1={o.iy} x2={50 + 36 * Math.cos(((-90 + k * 72) * Math.PI) / 180)} y2={50 + 36 * Math.sin(((-90 + k * 72) * Math.PI) / 180)} />
        ))}
      </g>
      <circle cx="50" cy="50" r="47" fill="none" stroke="#14171e" strokeWidth="2.5" />
    </svg>
  );
}

/** Pitch markings (105 × 68 m at 10 units a metre), drawn as separate strokes so they can draw themselves. */
function PitchLines({ x0 = 25, y0 = 10 }: { x0?: number; y0?: number }) {
  const W = 1050;
  const H = 680;
  const cy = y0 + H / 2;
  const cx = x0 + W / 2;
  const box = (left: boolean, depth: number, half: number) => {
    const x = left ? x0 : x0 + W - depth;
    return <rect className="pl" x={x} y={cy - half} width={depth} height={half * 2} />;
  };
  const arc = (left: boolean) => {
    const sx = left ? x0 + 110 : x0 + W - 110;
    const ex = left ? x0 + 165 : x0 + W - 165;
    const dy = Math.sqrt(91.5 ** 2 - (ex - sx) ** 2);
    return <path className="pl" d={`M${ex} ${cy - dy} A91.5 91.5 0 0 ${left ? 1 : 0} ${ex} ${cy + dy}`} />;
  };
  const corner = (x: number, y: number, sx: number, sy: number) => (
    <path className="pl" d={`M${x + sx * 10} ${y} A10 10 0 0 ${sx * sy > 0 ? 1 : 0} ${x} ${y + sy * 10}`} />
  );
  return (
    <g>
      <rect className="pl" x={x0} y={y0} width={W} height={H} />
      <line className="pl" x1={cx} y1={y0} x2={cx} y2={y0 + H} />
      <circle className="pl" cx={cx} cy={cy} r={91.5} />
      <circle className="pl" cx={cx} cy={cy} r={3} />
      {box(true, 165, 201.6)}
      {box(false, 165, 201.6)}
      {box(true, 55, 91.6)}
      {box(false, 55, 91.6)}
      <circle className="pl" cx={x0 + 110} cy={cy} r={3} />
      <circle className="pl" cx={x0 + W - 110} cy={cy} r={3} />
      {arc(true)}
      {arc(false)}
      {corner(x0, y0, 1, 1)}
      {corner(x0 + W, y0, -1, 1)}
      {corner(x0, y0 + H, 1, -1)}
      {corner(x0 + W, y0 + H, -1, -1)}
    </g>
  );
}

const HOME = [
  [70, 350], [230, 140], [210, 280], [210, 420], [230, 560], [420, 200], [390, 350], [420, 500], [660, 130], [700, 350], [660, 570],
] as const;
const AWAY = [[1030, 350], [900, 170], [880, 300], [880, 400], [900, 530], [760, 250], [760, 450]] as const;
// Centre-back → holding midfielder → midfielder → left winger → striker → shot into the top of the net.
const RUN = "M210 420 Q300 360 390 350 Q430 270 420 200 Q540 120 660 130 Q710 240 700 350 Q900 350 1086 330";

function useSummary(): { summary: HomeSummary | null; clubs: number | null; leagues: number | null } {
  const index = useResource("index", api.index);
  const [summary, setSummary] = useState<HomeSummary | null>(null);
  const ready = index.state === "ready" ? index.data : null;
  useEffect(() => {
    if (!ready) return;
    let alive = true;
    const clubs = ready.leagues.reduce((s, l) => s + l.clubs, 0);
    // League files: ~10 KB each compressed, and cached, so the league pages open instantly afterwards.
    Promise.all(ready.leagues.map((l) => api.league(l.slug)))
      .then((files) => alive && setSummary(summarise(files, clubs)))
      .catch(() => undefined); // the page still reads fine without the numbers
    return () => {
      alive = false;
    };
  }, [ready]);
  return {
    summary,
    clubs: ready ? ready.leagues.reduce((s, l) => s + l.clubs, 0) : null,
    leagues: ready ? ready.leagues.length : null,
  };
}

export default function HomePage() {
  const index = useResource("index", api.index);
  const { summary, clubs, leagues } = useSummary();
  const [motion] = useState(() => animationsOn());

  const root = useRef<HTMLDivElement>(null);
  const hero = useRef<HTMLElement>(null);
  const ball = useRef<HTMLDivElement>(null);
  const hint = useRef<HTMLDivElement>(null);
  const s1 = useRef<HTMLElement>(null);
  const s2 = useRef<HTMLElement>(null);
  const lg = useRef<HTMLElement>(null);
  const grass = useRef<HTMLDivElement>(null);
  const nums = useRef<Record<string, HTMLSpanElement | null>>({});
  const live = useRef({ summary, clubs, leagues });
  live.current = { summary, clubs, leagues };

  const counter = (key: string, value: () => number | null, format: (n: number) => string): Counter => ({
    el: nums.current[key]!,
    value,
    format,
  });
  const redraws = useRef<Counter[]>([]);

  // Hero and both scenes: set up once, before the first paint, inside one anime scope (reverted on unmount).
  useLayoutEffect(() => {
    if (!motion || !root.current) return;
    const scope = createScope({ root: root.current }).add(() => {
      const L = () => live.current;
      const c1 = [
        counter("matches", () => L().summary?.matches ?? null, (n) => fmtInt(Math.round(n))),
        counter("clubs", () => L().clubs, (n) => fmtInt(Math.round(n))),
        counter("leagues", () => L().leagues, (n) => String(Math.round(n))),
      ];
      const c2 = [
        counter("gap", () => L().summary?.gap ?? null, fmtSigned),
        counter("gap2021", () => L().summary?.gap2021 ?? null, fmtSigned),
      ];
      redraws.current = [...c1, ...c2];
      const offHero = heroIntro(hero.current!);
      const offBall = heroBall(hero.current!, ball.current!, hint.current);
      pitchScene(s1.current!, c1);
      ballScene(s2.current!, c2);
      grassFade(grass.current!, lg.current!);
      return () => {
        offHero();
        offBall();
      };
    });
    return () => scope.revert();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- set up once
  }, [motion]);

  // When the numbers arrive after the scenes were set up, rewrite the counters at the current scroll position.
  useEffect(() => {
    for (const c of redraws.current) c.redraw?.();
  }, [summary, clubs, leagues]);

  // The league grid needs the index first.
  const gridReady = index.state === "ready";
  useLayoutEffect(() => {
    if (!motion || !gridReady || !lg.current) return;
    const grid = lg.current.querySelector(".league-grid");
    const items = grid ? [...grid.children] : [];
    const top = (items[0] as HTMLElement | undefined)?.offsetTop ?? 0;
    const perRow = Math.max(1, items.filter((c) => (c as HTMLElement).offsetTop === top).length);
    const scope = createScope({ root: lg.current }).add(() => leagueGrid(lg.current!, perRow));
    return () => scope.revert();
  }, [motion, gridReady]);

  const go = (el: HTMLElement | null) => el?.scrollIntoView({ behavior: motion ? "smooth" : "auto", block: "start" });
  const s = summary;
  const num = (key: string, text: string) => (
    <span
      ref={(el) => {
        nums.current[key] = el;
      }}
    >
      {motion ? "…" : text}
    </span>
  );
  const later = s ? s.lateStarters : [];
  const countries = index.state === "ready" ? index.data.leagues.map((l) => l.name) : [];

  return (
    <div className={`home ${motion ? "home--motion" : "home--static"}`} ref={root}>
      {/* A faint mown-grass pitch behind the hero and both scenes; it fades out as the league picker arrives. */}
      <div className="home-grass" ref={grass} aria-hidden="true" />
      {/* ------------------------------------------------ hero */}
      <section className="hero-x" ref={hero} aria-labelledby="home-title">
        <svg className="hero-pitch" viewBox="0 0 1100 700" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
          <PitchLines />
        </svg>
        <div className="wrap hero-x__inner">
          <p className="eyebrow hero-reveal">
            Home advantage{leagues !== null && <> · {leagues} leagues</>}
            {clubs !== null && <> · {fmtInt(clubs)} clubs</>}
          </p>
          <h1 id="home-title" className="hero-x__title" tabIndex={-1} data-autofocus>
            <span className="sr-only">Football analytics</span>
            <span className="hero-line" aria-hidden="true">
              <Letters text="FOOTBALL" cls="hl" />
            </span>
            <span className="hero-line hero-line--accent" aria-hidden="true">
              <Letters text="ANALYTICS" cls="hl" />
            </span>
          </h1>
          <p className="hero-x__sub hero-reveal">
            Does playing at home really help? A story for every club in {leagues ?? 11} European leagues, built from
            {s ? ` ${s.minSeasons === s.maxSeasons ? s.minSeasons : `${s.minSeasons} to ${s.maxSeasons}`}` : " 30-odd"} seasons of
            results.
          </p>
          <div className="hero-x__actions hero-reveal">
            <button type="button" className="btn btn--primary" onClick={() => go(s1.current)}>
              Take the tour
            </button>
            <button type="button" className="btn" onClick={() => go(lg.current)}>
              Skip to the leagues
            </button>
          </div>
        </div>
        {motion && (
          <>
            <div className="hero-ball" ref={ball} aria-hidden="true">
              <Ball />
            </div>
            <div className="kick-hint" ref={hint} aria-hidden="true">
              <span className="kick-hint__text">kick me!</span>
              <svg className="kick-hint__arrow" viewBox="0 0 120 90">
                <path className="kick-hint__line" d="M30 40c-6 14 2 30 20 36 18 6 40 4 58-6" />
                <path className="kick-hint__line" d="M95 61c5 3 10 6 14 9-5 2-11 4-16 7" />
              </svg>
            </div>
            <div className="scroll-cue" aria-hidden="true">
              <svg viewBox="0 0 20 40" width="16" height="32">
                <circle className="cue-ball" cx="10" cy="30" r="6" />
              </svg>
              Scroll
            </div>
          </>
        )}
      </section>

      {/* ------------------------------------------------ scene 1: the data, as a passing move */}
      <section className="scene scene--pitch" ref={s1} aria-labelledby="s1-h">
        <h2 id="s1-h" className="sr-only">
          What’s in the data
        </h2>
        <div className="scene__stage">
          <svg className="pitch" viewBox="0 0 1100 700" aria-hidden="true">
            <PitchLines />
            <g className="net">
              {[1080, 1085, 1090, 1095].map((x) => (
                <line key={x} className="net-line" x1={x} y1={313} x2={x} y2={387} />
              ))}
              {Array.from({ length: 8 }, (_, k) => 313 + k * 10.5).map((y) => (
                <line key={y} className="net-line" x1={1075} y1={y} x2={1096} y2={y} />
              ))}
            </g>
            <path className="trail" d={RUN} />
            <path className="run" d={RUN} fill="none" stroke="none" />
            {AWAY.map(([x, y], i) => (
              <circle key={`a${i}`} className="p-away" cx={x} cy={y} r={13} />
            ))}
            {HOME.map(([x, y], i) => (
              <circle key={`h${i}`} className="p-home" cx={x} cy={y} r={13} />
            ))}
            <g className="pball">
              <circle r={9} />
            </g>
          </svg>
          {motion && (
            <p className="goal-word" aria-hidden="true">
              <Letters text="GOAL" cls="goal-l" />
            </p>
          )}
          <div className="scene__caps">
            <Cap n={1} big={num("matches", s ? fmtInt(s.matches) : "…")} unit="league games">
              Every result in {leagues ?? 11} leagues since {s?.firstSeason ?? "1993/94"}
              {later.length > 0 && <> ({later.join(" and ")} from a season later)</>}, checked before it’s used.
            </Cap>
            <Cap n={2} big={num("clubs", clubs !== null ? fmtInt(clubs) : "…")} unit="clubs, each with its own story">
              From ever-presents to clubs that lasted a single season in their league.
            </Cap>
            <Cap n={3} big={num("leagues", leagues !== null ? String(leagues) : "…")} unit="leagues">
              {countries.length > 0 ? `${countries.slice(0, -1).join(", ")} and ${countries.at(-1)}.` : "Across Europe."}
            </Cap>
          </div>
        </div>
      </section>

      {/* ------------------------------------------------ scene 2: famous balls beside the crowd story */}
      <section className="scene scene--balls" ref={s2} aria-labelledby="s2-h">
        <h2 id="s2-h" className="sr-only">
          Does the crowd help?
        </h2>
        <div className="scene__stage balls-stage">
          {motion ? (
            <div className="balls-left" aria-hidden="true">
              <BallStack />
              <div className="ball-labels">
                {BALLS.map((b, k) => (
                  <p key={b.key} className={`ball-label ball-label-${k}`}>
                    <strong>{b.name}</strong> {b.when}
                  </p>
                ))}
              </div>
            </div>
          ) : (
            <ul className="balls-static" aria-label="Six famous match balls (drawings)">
              {BALLS.map((b) => (
                <li key={b.key}>
                  <svg viewBox={`${-BALL_R - 4} ${-BALL_R - 4} ${2 * BALL_R + 8} ${2 * BALL_R + 8}`} aria-hidden="true">
                    <BallDefs prefix={`s-${b.key}`} />
                    <BallArt ball={b} prefix={`s-${b.key}`} />
                  </svg>
                  <p className="ball-label">
                    <strong>{b.name}</strong> {b.when}
                  </p>
                </li>
              ))}
            </ul>
          )}
          <div className="scene__caps scene__caps--side">
            <Cap n={1} big={num("gap", s ? fmtSigned(s.gap) : "…")} unit="points per game more for home teams">
              {s ? (
                <>
                  Across {fmtInt(s.matches)} games, home teams averaged {s.homePpg.toFixed(2)} points a game and away teams{" "}
                  {s.awayPpg.toFixed(2)}: {pointsWords(s.gap)} more per game at home.
                </>
              ) : (
                <>Home teams usually pick up more points than away teams.</>
              )}
            </Cap>
            <Cap n={2} big={num("gap2021", s?.gap2021 != null ? fmtSigned(s.gap2021) : "…")} unit="in 2020/21, when the fans had to stay away">
              {s && s.gap2021 !== null ? (
                <>
                  That season was played mostly in empty stadiums. The home edge shrank to {fmtSigned(s.gap2021)}
                  {s.lowest.season === "2020/21" ? `, the lowest of any season since ${s.firstSeason}` : ""}, against about{" "}
                  {fmtSigned(s.normalGap)} in other seasons.
                </>
              ) : (
                <>That season was played mostly in empty stadiums.</>
              )}
            </Cap>
            <Cap n={3} big="Your club?" unit="">
              Was it the crowd, or something else? Every club page has its own numbers, with and without fans, plus nine
              more chapters.{" "}
              <button type="button" className="btn btn--primary cap-btn" onClick={() => go(lg.current)}>
                Pick a league
              </button>
            </Cap>
          </div>
        </div>
      </section>

      {/* ------------------------------------------------ leagues */}
      <section className="home-leagues" ref={lg} aria-labelledby="leagues-h" id="leagues">
        <div className="wrap">
          <h2 id="leagues-h" className="home-leagues__title">
            <span className="sr-only">Pick a league</span>
            <span aria-hidden="true">
              <Letters text="Pick a league" cls="lh" />
            </span>
          </h2>
          <p className="home-leagues__lede">Then pick a club. The league average is always shown in grey.</p>
          {index.state === "loading" && (
            <Loading what="leagues">
              <ul className="league-grid">
                {Array.from({ length: 11 }, (_, i) => (
                  <li key={i} className="card">
                    <Skeleton lines={3} />
                  </li>
                ))}
              </ul>
            </Loading>
          )}
          {index.state === "error" && <ErrorCard error={index.error} onRetry={index.retry} what="the league list" />}
          {index.state === "ready" && (
            <ul className="league-grid">
              {index.data.leagues.map((l) => (
                <LeagueCard key={l.slug} l={l} />
              ))}
            </ul>
          )}
        </div>
      </section>
    </div>
  );
}

/** Shading, rim and clip shared by the ball drawings (ids carry a prefix so several sets can live on one page). */
function BallDefs({ prefix }: { prefix: string }) {
  return (
    <defs>
      <radialGradient id={`${prefix}-shade`} cx="35%" cy="30%" r="80%">
        <stop offset="0" stopColor="#fff" stopOpacity="0.55" />
        <stop offset="0.45" stopColor="#fff" stopOpacity="0" />
        <stop offset="1" stopColor="#000" stopOpacity="0.45" />
      </radialGradient>
      <clipPath id={`${prefix}-disc`}>
        <circle r={BALL_R} />
      </clipPath>
    </defs>
  );
}

/** One ball drawing (balls.ts), centred on (0, 0). */
function BallArt({ ball, prefix, id }: { ball: BallDesign; prefix: string; id?: string }) {
  return (
    <g id={id}>
      <circle r={BALL_R} fill="#f4f5f7" />
      <g clipPath={`url(#${prefix}-disc)`}>
        {ball.shapes.map((s, i) => (
          <path
            key={i}
            d={s.d}
            fill={s.fill ?? "none"}
            stroke={s.stroke ?? "none"}
            strokeWidth={s.width}
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        ))}
      </g>
      <circle r={BALL_R} fill={`url(#${prefix}-shade)`} />
      <circle r={BALL_R - 0.5} fill="none" stroke="rgb(0 0 0 / 0.4)" />
    </g>
  );
}

const WEDGES = 6;
/** A pie slice of the ball (slightly larger than it), for breaking a ball open. */
const wedge = (i: number) => {
  const r = BALL_R * 1.08;
  const a0 = -Math.PI / 2 + (i * 2 * Math.PI) / WEDGES;
  const a1 = a0 + (2 * Math.PI) / WEDGES;
  const p = (a: number) => `${(r * Math.cos(a)).toFixed(2)} ${(r * Math.sin(a)).toFixed(2)}`;
  return `M0 0L${p(a0)}A${r} ${r} 0 0 1 ${p(a1)}Z`;
};

/**
 * Every ball, stacked. Each is drawn whole (shown at rest) and again as six slices (shown only while the scroll scene
 * splits it open, so no hairlines show where slices meet).
 */
function BallStack() {
  const prefix = "b" + useId().replace(/[^a-zA-Z0-9]/g, "");
  const box = BALL_R * 1.35;
  return (
    <svg className="balls" viewBox={`${-box} ${-box} ${2 * box} ${2 * box}`}>
      <BallDefs prefix={prefix} />
      <defs>
        {Array.from({ length: WEDGES }, (_, i) => (
          <clipPath key={i} id={`${prefix}-w${i}`}>
            <path d={wedge(i)} />
          </clipPath>
        ))}
        {BALLS.map((b, k) => (
          <BallArt key={b.key} ball={b} prefix={prefix} id={`${prefix}-ball${k}`} />
        ))}
      </defs>
      {BALLS.map((b, k) => (
        <g key={b.key} className={`ballx ballx-${k}`}>
          <use className="ball-whole" href={`#${prefix}-ball${k}`} />
          <g className="wedges">
            {Array.from({ length: WEDGES }, (_, i) => (
              <g key={i} className="wedge">
                <use href={`#${prefix}-ball${k}`} clipPath={`url(#${prefix}-w${i})`} />
              </g>
            ))}
          </g>
        </g>
      ))}
    </svg>
  );
}

function Cap({ n, big, unit, children }: { n: number; big: ReactNode; unit: string; children: ReactNode }) {
  return (
    <div className={`scene__cap cap-${n}`}>
      <p className="cap-big">
        {big} {unit && <span className="cap-unit">{unit}</span>}
      </p>
      <p className="cap-text">{children}</p>
    </div>
  );
}
