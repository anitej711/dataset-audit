import { useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from "react";
import { scaleLinear } from "d3-scale";
import { line } from "d3-shape";
import { m } from "motion/react";
import type { ClubFile, E4, RaceSeason, TableRow } from "../../data/types";
import { ChartBox, inset, Legend, Tip, XAxis, YAxis, type Size } from "../../charts/core";
import { fmtDate, ordinal, plural } from "../../lib/format";
import { seasonTick, startYear } from "../../lib/season";
import { Chapter, type StoryCtx } from "../Chapter";
import { C, L } from "../text";
import { Lead } from "../Scrolly";
import { useEntrance } from "../../anim/react";

export function E4SeasonRace({ ch, ctx, table }: { ch: ClubFile["e4"]; ctx: StoryCtx; table: TableRow[] }) {
  const headline = `How did ${ctx.club.name}’s seasons unfold?`;
  const lede = (
    <>
      Their points piling up game by game through a season, with the champions’ line to compare. Pick a season.
    </>
  );
  const skipped: E4["skipped"] = ("skipped" in ch ? ch.skipped : undefined) ?? [];
  const skippedNote =
    skipped.length > 0 ? (
      <>
        Left out because not every result could be confirmed by both sources:{" "}
        {skipped.map((s, i) => (
          <span key={s.season} title={s.reason}>
            {i > 0 && ", "}
            {s.season}
          </span>
        ))}
        .{" "}
      </>
    ) : null;
  if (ch.status === "not_available")
    return <Chapter id="e4" status={ch.status} reason={ch.reason} lede={lede} headline={headline} />;
  return (
    <Chapter
      id="e4"
      status={ch.status}
      lede={lede}
      headline={headline}
      foot={
        <>
          {skippedNote}Source: {ch.source}. Seasons are shown only when every result agrees.
        </>
      }
    >
      <E4Body d={ch} ctx={ctx} table={table} />
    </Chapter>
  );
}

function E4Body({ d, ctx, table }: { d: E4; ctx: StoryCtx; table: TableRow[] }) {
  const { club } = ctx;
  const seasons = d.seasons;
  const done = seasons.filter((s) => !s.current);
  const [pick, setPick] = useState((done.at(-1) ?? seasons.at(-1)!).season);
  const s = seasons.find((x) => x.season === pick) ?? seasons.at(-1)!;
  const row = table.find((r) => r.season === s.season);
  const pts = s.points.at(-1) ?? 0;
  const champ = s.champion;
  const cpts = champ?.points.at(-1);
  const strip = useRef<HTMLDivElement>(null);

  // Keep the chosen season visible in the scrolling strip (without scrolling the page).
  useEffect(() => {
    const el = strip.current;
    const b = el?.querySelector<HTMLElement>('[aria-pressed="true"]');
    if (el && b) el.scrollLeft = b.offsetLeft - el.clientWidth / 2 + b.offsetWidth / 2;
  }, [s.season]);

  return (
    <div className="extra">
      <div className="race__seasons seg" role="group" aria-label="Season" ref={strip}>
        {seasons.map((x) => (
          <button key={x.season} type="button" className="seg__btn" aria-pressed={x.season === s.season} onClick={() => setPick(x.season)}>
            {seasonTick(startYear(x.season))}
            {x.current && <span className="sr-only"> (in progress)</span>}
            {x.current && " •"}
          </button>
        ))}
      </div>
      <div aria-live="polite">
        <Lead
          title={s.current ? `${s.season} so far` : s.season}
          big={{ value: pts, format: (n: number) => String(Math.round(n)), unit: `points from ${plural(s.points.length, "game")}` }}
          plain={
            s.current ? (
              <>
                Up to {fmtDate(s.matches.at(-1)![0])}. Later results aren’t confirmed by both sources yet, so they aren’t
                shown.
              </>
            ) : (
              <>
                {row && <>They finished {ordinal(row.pos)} of {row.teams}. </>}
                {champ && cpts !== undefined ? (
                  <>
                    The champions, {ctx.nameOf(champ.team)}, finished on {cpts}: {cpts - pts} more.
                  </>
                ) : row?.pos === 1 ? (
                  <>{club.name} were the champions.</>
                ) : (
                  <>The champions’ line isn’t shown: not all of their results could be confirmed by both sources.</>
                )}
              </>
            )
          }
          nerd={
            <p>
              {s.season}: <C>{pts}</C> points from {s.points.length} matches
              {row && (
                <>
                  , final position <C>{ordinal(row.pos)}</C> of {row.teams}
                </>
              )}
              {champ && cpts !== undefined && (
                <>
                  ; champions {ctx.nameOf(champ.team)} <L>{cpts}</L>
                </>
              )}
              . Hover or tap the chart for each game.
            </p>
          }
        />
      </div>
      <figure className="extra__figure">
        <Legend
          items={[
            { kind: "club", label: club.name },
            ...(champ ? [{ kind: "league-dash" as const, label: `Champions: ${ctx.nameOf(champ.team)}` }] : []),
          ]}
        />
        <div className="extra__chart">
          <ChartBox label={`${club.name}'s cumulative points through ${s.season}, match by match.`}>
            {(size) => <RaceChart size={size} s={s} name={club.name} champName={champ ? ctx.nameOf(champ.team) : ""} nameOf={ctx.nameOf} />}
          </ChartBox>
        </div>
      </figure>
      <details className="season-table">
        <summary>All {plural(s.matches.length, "result")} in {s.season}</summary>
        <div className="table-scroll" tabIndex={0} role="region" aria-label={`${club.name}, ${s.season}: results`}>
          <table>
            <caption className="sr-only">
              {club.name}, {s.season}: results in order
            </caption>
            <thead>
              <tr>
                <th scope="col">#</th>
                <th scope="col" className="left">
                  Date
                </th>
                <th scope="col" className="left">
                  Opponent
                </th>
                <th scope="col">Score</th>
                <th scope="col">Points</th>
              </tr>
            </thead>
            <tbody>
              {s.matches.map(([date, opp, venue, gf, ga], i) => (
                <tr key={i}>
                  <th scope="row">{i + 1}</th>
                  <td className="left">{fmtDate(date)}</td>
                  <td className="left">
                    {venue === "H" ? "v" : "at"} {ctx.nameOf(opp)}
                  </td>
                  <td>
                    {gf}–{ga} <span className="muted">{gf > ga ? "W" : gf === ga ? "D" : "L"}</span>
                  </td>
                  <td>
                    <strong>{s.points[i]}</strong>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
    </div>
  );
}

function RaceChart({
  size,
  s,
  name,
  champName,
  nameOf,
}: {
  size: Size;
  s: RaceSeason;
  name: string;
  champName: string;
  nameOf: (fd: string) => string;
}) {
  const [hover, setHover] = useState<{ i: number; py: number } | null>(null);
  const box = inset(size, 30, 40, 36, 40);
  const champ = s.champion?.points ?? [];
  const n = Math.max(s.points.length, champ.length, 1);
  const x = scaleLinear().domain([0, n]).range([box.x0, box.x1]);
  const top = Math.max(3, ...s.points, ...champ);
  const y = scaleLinear().domain([0, top * 1.06]).range([box.y1, box.y0]).nice();
  // Cumulative points from match 0 (0 points) to the last match.
  const withStart = (pts: number[]) =>
    line<number>()
      .x((_, i) => x(i))
      .y((v) => y(v))([0, ...pts]) ?? "";
  const step = n > 30 ? 10 : 5;
  const xt = Array.from({ length: Math.floor(n / step) + 1 }, (_, k) => k * step).filter((t) => t > 0);

  const hi = hover?.i;
  const m0 = hi !== undefined ? s.matches[hi - 1] : undefined;
  // Hover with a mouse, tap or drag on a touch screen.
  const track = (e: ReactPointerEvent<SVGRectElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    const i = Math.round(x.invert(box.x0 + e.clientX - r.left));
    setHover({ i: Math.min(n, Math.max(1, i)), py: box.y0 + e.clientY - r.top });
  };

  const root = useRef<SVGGElement>(null);
  useEntrance(root, [], true);
  return (
    <g ref={root}>
      <YAxis y={y} box={box} ticks={y.ticks(5)} format={String} label="Points so far" />
      <XAxis x={x} box={box} ticks={xt} format={String} label="Game number" />
      {champ.length > 0 && (
        <>
          <m.path initial={false} animate={{ d: withStart(champ) }} className="c-line c-line--league c-line--dash" />
          <text x={x(champ.length) + 6} y={y(champ.at(-1)!)} dy="0.32em" className="c-val c-val--league">
            {champ.at(-1)}
          </text>
        </>
      )}
      <m.path initial={false} animate={{ d: withStart(s.points) }} className="c-line c-line--club c-line--thick" />
      <text x={x(s.points.length) + 6} y={y(s.points.at(-1) ?? 0)} dy="0.32em" className="c-val c-val--club">
        {s.points.at(-1) ?? 0}
      </text>
      <rect
        x={box.x0}
        y={box.y0}
        width={box.x1 - box.x0}
        height={box.y1 - box.y0}
        fill="transparent"
        onPointerMove={track}
        onPointerDown={track}
        onPointerLeave={() => setHover(null)}
      />
      {hi !== undefined && (
        <g pointerEvents="none">
          <line x1={x(hi)} x2={x(hi)} y1={box.y0} y2={box.y1} className="c-guide" />
          {s.points[hi - 1] !== undefined && <circle cx={x(hi)} cy={y(s.points[hi - 1]!)} r={5} className="c-dot c-dot--club" />}
          {champ[hi - 1] !== undefined && <circle cx={x(hi)} cy={y(champ[hi - 1]!)} r={4} className="c-dot c-dot--league" />}
          <Tip
            x={x(hi)}
            y={hover!.py}
            box={box}
            lines={[
              `Match ${hi}${m0 ? ` · ${fmtDate(m0[0])}` : ""}`,
              ...(m0 ? [`${m0[2] === "H" ? "v" : "at"} ${nameOf(m0[1])}  ${m0[3]}–${m0[4]}`] : []),
              ...(s.points[hi - 1] !== undefined ? [`${name}: ${s.points[hi - 1]} pts`] : []),
              ...(champ[hi - 1] !== undefined ? [`${champName}: ${champ[hi - 1]} pts`] : []),
            ]}
          />
        </g>
      )}
    </g>
  );
}
