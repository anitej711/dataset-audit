import { fmt2, fmtInt, fmtSigned } from "../lib/format";

/** W/D/L share as one stacked bar. */
export function RecordBar({ W, D, L }: { W: number; D: number; L: number }) {
  const n = W + D + L || 1;
  const parts = [
    { k: "W", v: W, cls: "rec--w", label: "won" },
    { k: "D", v: D, cls: "rec--d", label: "drawn" },
    { k: "L", v: L, cls: "rec--l", label: "lost" },
  ];
  return (
    <div>
      <div className="recbar" role="img" aria-label={parts.map((p) => `${fmtInt(p.v)} ${p.label}`).join(", ")}>
        {parts.map((p) => (
          <span key={p.k} className={`recbar__seg ${p.cls}`} style={{ flexGrow: p.v }} />
        ))}
      </div>
      <ul className="reclegend">
        {parts.map((p) => (
          <li key={p.k}>
            <span className={`reclegend__sw ${p.cls}`} aria-hidden="true" />
            <strong>{fmtInt(p.v)}</strong> {p.k} <span className="muted">({Math.round((100 * p.v) / n)}%)</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

/** Away → home points per match on a fixed 0–3 scale. */
export function PpgDumbbell({ home, away }: { home: number; away: number }) {
  const x = (v: number) => 12 + (v / 3) * 276;
  return (
    <svg className="minichart" viewBox="0 0 300 52" role="img" aria-label={`Home ${fmt2(home)}, away ${fmt2(away)} points per match`}>
      <line x1={x(0)} x2={x(3)} y1="20" y2="20" className="axis" />
      {[0, 1, 2, 3].map((t) => (
        <g key={t}>
          <line x1={x(t)} x2={x(t)} y1="16" y2="24" className="axis" />
          <text x={x(t)} y="44" className="tick" textAnchor="middle">
            {t}
          </text>
        </g>
      ))}
      <line x1={x(away)} x2={x(home)} y1="20" y2="20" className="accent-stroke" strokeWidth="4" strokeLinecap="round" />
      <circle cx={x(away)} cy="20" r="6" className="dot--hollow" />
      <circle cx={x(home)} cy="20" r="7" className="dot--accent" />
    </svg>
  );
}

/** Club home edge with its 95% CI against the league average (grey) for the same seasons. */
export function EdgeVsLeague({ edge, ci, league }: { edge: number; ci: [number, number] | null; league: number | null }) {
  const vals = [0, edge, league ?? edge, ...(ci ?? [])];
  const lo = Math.min(...vals);
  const hi = Math.max(...vals);
  const pad = Math.max(0.1, (hi - lo) * 0.12);
  const [d0, d1] = [lo - pad, hi + pad];
  const x = (v: number) => 12 + ((v - d0) / (d1 - d0)) * 276;
  const label =
    `Club home edge ${fmtSigned(edge)}` +
    (ci ? `, 95% interval ${fmtSigned(ci[0])} to ${fmtSigned(ci[1])}` : "") +
    (league !== null ? `; league average ${fmtSigned(league)}` : "");
  return (
    <svg className="minichart" viewBox="0 0 300 60" role="img" aria-label={label}>
      <line x1={x(d0)} x2={x(d1)} y1="30" y2="30" className="axis" />
      <line x1={x(0)} x2={x(0)} y1="18" y2="42" className="axis axis--zero" />
      <text x={x(0)} y="56" className="tick" textAnchor="middle">
        0
      </text>
      {league !== null && (
        <g>
          <line x1={x(league)} x2={x(league)} y1="12" y2="48" className="league-stroke" strokeWidth="3" />
          <text x={x(league)} y="9" className="tick tick--league" textAnchor="middle">
            league
          </text>
        </g>
      )}
      {ci && (
        <line x1={x(ci[0])} x2={x(ci[1])} y1="30" y2="30" className="accent-stroke" strokeWidth="3" strokeLinecap="round" opacity="0.7" />
      )}
      <circle cx={x(edge)} cy="30" r="7" className="dot--accent" />
    </svg>
  );
}
