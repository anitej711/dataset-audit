import { useId, useState, type CSSProperties } from "react";
import crests, { dark } from "virtual:crests";
import { badgeSpec, type Pattern } from "../lib/badge";

/** Crests that are nearly all near-black: drawn on a light plate so they don't vanish on the dark page. */
const DARK = new Set(dark);

interface Props {
  slug: string;
  name: string;
  primary: string;
  secondary: string;
  monogram: string;
  size?: number;
  /** Purely decorative next to the club's name: hide from screen readers. */
  decorative?: boolean;
  className?: string;
}

const SHIELD = "M50 3 94 15v41c0 30-20 48-44 61C26 104 6 86 6 56V15Z";
const INNER = "M50 10.5 87.5 20.8v35.4c0 25.4-16.9 41.1-37.5 52.6C29.4 97.3 12.5 81.6 12.5 56.2V20.8Z";

function PatternShape({ pattern, color }: { pattern: Pattern; color: string }) {
  switch (pattern) {
    case "plain":
      return null;
    case "chief": // band across the top
      return <rect x="0" y="0" width="100" height="33" fill={color} />;
    case "base": // the point of the shield
      return <rect x="0" y="88" width="100" height="40" fill={color} />;
    case "chevron": // low chevron under the monogram
      return <polygon points="0,84 50,99 100,84 100,96 50,111 0,96" fill={color} />;
    case "pile": // wedge from the top edge
      return <polygon points="26,0 74,0 50,33" fill={color} />;
    case "ring": // second inner border
      return <path d={INNER} transform="translate(50 60) scale(0.86) translate(-50 -60)" fill="none" stroke={color} strokeWidth="3.5" />;
    case "canton": // top-left corner
      return <polygon points="0,0 48,0 0,46" fill={color} />;
  }
}

/** Generated shield + monogram in the club's colours. A file in public/crests/{slug}.svg|webp|png overrides it. */
export function Badge({ slug, name, primary, secondary, monogram, size = 48, decorative = false, className }: Props) {
  const uid = useId().replace(/:/g, "");
  const [crestFailed, setCrestFailed] = useState(false);
  const crest = crests[slug];
  const label = decorative ? undefined : `${name} badge`;
  // --bs lets CSS size the light plate behind dark crests relative to the badge.
  const style = { width: size, height: size * 1.2, "--bs": `${size}px` } as CSSProperties;
  const cls = ["badge", className].filter(Boolean).join(" ");

  if (crest && !crestFailed) {
    return (
      <img
        className={cls + " badge--crest" + (DARK.has(slug) ? " badge--plate" : "")}
        style={style}
        src={`${import.meta.env.BASE_URL}crests/${crest}`}
        alt={label ?? ""}
        aria-hidden={decorative || undefined}
        loading="lazy"
        decoding="async"
        onError={() => setCrestFailed(true)}
      />
    );
  }

  const s = badgeSpec(slug, primary, secondary, monogram);
  return (
    <svg
      className={cls}
      style={style}
      viewBox="0 0 100 120"
      role={decorative ? undefined : "img"}
      aria-label={label}
      aria-hidden={decorative || undefined}
      focusable="false"
    >
      <defs>
        <clipPath id={`clip-${uid}`}>
          <path d={INNER} />
        </clipPath>
        <linearGradient id={`sheen-${uid}`} x1="0" y1="0" x2="0.8" y2="1">
          <stop offset="0" stopColor="#fff" stopOpacity="0.22" />
          <stop offset="0.55" stopColor="#fff" stopOpacity="0" />
          <stop offset="1" stopColor="#000" stopOpacity="0.18" />
        </linearGradient>
      </defs>
      <path d={SHIELD} fill={s.trim} stroke="rgb(255 255 255 / 0.18)" strokeWidth="1.5" />
      <path d={INNER} fill={s.field} />
      <g clipPath={`url(#clip-${uid})`}>
        <PatternShape pattern={s.pattern} color={s.trim} />
      </g>
      <path d={INNER} fill={`url(#sheen-${uid})`} />
      <text
        x="50"
        y="61"
        textAnchor="middle"
        dominantBaseline="central"
        fontSize={s.fontSize}
        fontWeight="800"
        letterSpacing="0.5"
        fill={s.ink}
        stroke={s.field}
        strokeWidth="5"
        strokeLinejoin="round"
        paintOrder="stroke"
        className="badge__mono"
      >
        {s.monogram}
      </text>
    </svg>
  );
}
