import { useId, useLayoutEffect, useRef, useState, type ReactNode } from "react";

/** Short definitions for the few terms the plain text can't avoid. */
export const GLOSSARY = {
  points:
    "Teams get 3 points for a win, 1 for a draw and none for a defeat. Points per game is a simple measure of how well a team did.",
  "home-edge":
    "Points per home game minus points per away game. Above zero means the team did better at home; zero means no difference.",
  interval:
    "A 95% interval is the range the true figure very likely sits in, given how many games there were. Narrow means precise; wide means it could easily be luck.",
  bootstrap:
    "How the interval is worked out: the same matches are re-drawn at random a thousand times to see how far the figure moves by chance.",
  "goal-difference": "Goals scored minus goals conceded.",
  correlation:
    "A number from −1 to 1 for how closely two things rise and fall together. Near 0 means hardly at all; near 1 means very closely.",
  "short-season": "A season that was cut short or ended early, so it has fewer games than usual.",
  "closed-doors": "Games played in empty stadiums, mostly in 2020 and 2021 because of COVID-19 rules.",
  "stoppage-time":
    "Minutes the referee adds at the end of each half to make up for time lost to injuries, substitutions, goal celebrations and so on.",
  "clean-sheet": "A game in which the team didn’t let in a goal.",
  "shot-on-target": "A shot that went in, or would have gone in if the goalkeeper or a defender on the line hadn’t stopped it.",
  corner: "A kick from the corner of the pitch, given when a defending player puts the ball out over their own goal line.",
  elo: "A strength rating that rises when a team does better than expected in a game and falls when it does worse. Results against strong teams count for more.",
  model:
    "A forecasting formula that, before each game, gives each team a chance of winning, drawing and losing, based on their ratings and recent form.",
  "expected-points":
    "The points a team would get on average if its games went the way the model’s chances say: 3 × the chance of a win + 1 × the chance of a draw.",
  wilson: "A standard way to work out a 95% interval for a percentage.",
  "few-games":
    "This figure rests on only a few games or seasons, so a handful of results could move it a lot. Read it as a rough guide.",
} as const;
export type TermKey = keyof typeof GLOSSARY;

/**
 * A term with a definition: shown on hover and keyboard focus, toggled by tap or Enter, closed with Escape.
 * Screen readers get the definition as the button's description.
 */
export function Term({ k, children, className = "" }: { k: TermKey; children: ReactNode; className?: string }) {
  const id = useId();
  const [open, setOpen] = useState(false);
  const tip = useRef<HTMLSpanElement>(null);

  // Keep the bubble inside the viewport (phones): shift it sideways if it would spill over an edge.
  useLayoutEffect(() => {
    const el = tip.current;
    if (!el || !open) return;
    el.style.setProperty("--shift", "0px");
    const r = el.getBoundingClientRect();
    const pad = 8;
    const shift = r.left < pad ? pad - r.left : r.right > window.innerWidth - pad ? window.innerWidth - pad - r.right : 0;
    el.style.setProperty("--shift", `${shift}px`);
  }, [open]);

  return (
    <span className="term" onMouseEnter={() => setOpen(true)} onMouseLeave={() => setOpen(false)}>
      <button
        type="button"
        className={`term__btn ${className}`}
        aria-describedby={id}
        aria-expanded={open}
        onClick={() => setOpen(true)} /* tap on touch screens; tap elsewhere (blur) or Escape closes */
        onFocus={() => setOpen(true)}
        onBlur={() => setOpen(false)}
        onKeyDown={(e) => {
          if (e.key === "Escape") setOpen(false);
        }}
      >
        {children}
      </button>
      <span ref={tip} id={id} role="tooltip" className={`term__tip${open ? " is-open" : ""}`}>
        {GLOSSARY[k]}
      </span>
    </span>
  );
}
