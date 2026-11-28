// Home page motion, all anime.js v4 (MIT): the hero intro and draggable ball, two scroll-linked scenes (a passing
// move that ends in a goal and a "SIUUUU"; three match balls splitting open into one another), and the league grid. Each function only
// touches elements inside the element it's given; HomePage runs them inside an anime scope and reverts it on unmount.
import { animate } from "animejs/animation";
import { createTimeline } from "animejs/timeline";
import { random, set, stagger } from "animejs/utils";
import { createDrawable, createMotionPath } from "animejs/svg";
import { onScroll } from "animejs/events";
import { createDraggable } from "animejs/draggable";
import { createAnimatable } from "animejs/animatable";

const all = <T extends Element = HTMLElement>(root: ParentNode, sel: string) => [...root.querySelectorAll<T>(sel)];

/** A number in the page that follows a scroll-linked tween: p goes 0 → 1, the text shows p × the current value. */
export interface Counter {
  el: HTMLElement;
  value: () => number | null;
  format: (n: number) => string;
  /** Set by the scene: rewrites the number at the current scroll position (e.g. when the data arrives). */
  redraw?: () => void;
}
const counterTween = (c: Counter) => {
  const o = { p: 0 };
  const write = () => {
    const v = c.value();
    c.el.textContent = v === null ? "…" : c.format(v * o.p);
  };
  c.redraw = write;
  return { o, write };
};

/* ---------------------------------------------------------------- hero */

export function heroIntro(hero: HTMLElement) {
  const letters = all(hero, ".hl");
  const tl = createTimeline({ defaults: { ease: "out(3)" } });
  tl.add(createDrawable(all<SVGGeometryElement>(hero, ".hero-pitch .pl")), { draw: ["0 0", "0 1"], duration: 1600, delay: stagger(70) }, 0)
    .add(
      letters,
      {
        opacity: [0, 1],
        y: ["-130%", "0%"],
        rotate: () => [random(-40, 40), 0],
        scale: [0.4, 1],
        duration: 1300,
        delay: stagger(45, { from: "center" }),
        ease: "outElastic(1, .55)",
      },
      150,
    )
    .add(all(hero, ".hero-reveal"), { opacity: [0, 1], y: [18, 0], duration: 700, delay: stagger(120) }, 950);

  // Letters hop when the pointer passes over them.
  const onEnter = (e: Event) => hop(e.currentTarget as HTMLElement);
  for (const l of letters) l.addEventListener("pointerenter", onEnter);

  // Scrolling away: the two title lines drift up and fade, out of step with each other.
  animate(all(hero, ".hero-line"), {
    y: (_t?: unknown, i = 0) => [0, -90 - i * 70],
    opacity: [1, 0],
    ease: "linear",
    autoplay: onScroll({ target: hero, enter: "top top", leave: "bottom top", sync: 0.3 }),
  });
  return () => letters.forEach((l) => l.removeEventListener("pointerenter", onEnter));
}

/** One title letter jumps and wobbles back (pointer hover, or the ball rolling over it). */
function hop(el: HTMLElement) {
  animate(el, {
    y: [{ to: "-22%", duration: 160, ease: "out(3)" }, { to: "0%", duration: 700, ease: "outElastic(1, .45)" }],
    rotate: [{ to: random(-14, 14), duration: 160 }, { to: 0, duration: 700, ease: "outElastic(1, .45)" }],
  });
}

/**
 * Returns a check to run every frame the ball moves: letters the ball newly touches hop. It tests points along the
 * path since the last frame too, so a fast throw (or a dropped frame) can't skip over a letter.
 */
function kicker(letters: HTMLElement[], ball: HTMLElement) {
  const touching = new Set<HTMLElement>();
  const last = new Map<HTMLElement, number>();
  let prev: [number, number] | null = null;
  return () => {
    const b = ball.getBoundingClientRect();
    const r = b.width * 0.44;
    const cx = b.left + b.width / 2;
    const cy = b.top + b.height / 2;
    const [px, py] = prev ?? [cx, cy];
    prev = [cx, cy];
    const steps = Math.min(40, Math.ceil(Math.hypot(cx - px, cy - py) / (r * 0.5)));
    const now = performance.now();
    for (const l of letters) {
      const q = l.getBoundingClientRect();
      let hit = false;
      for (let k = steps; k >= 0 && !hit; k--) {
        const x = cx + ((px - cx) * k) / Math.max(1, steps);
        const y = cy + ((py - cy) * k) / Math.max(1, steps);
        const nx = Math.max(q.left, Math.min(x, q.right));
        const ny = Math.max(q.top, Math.min(y, q.bottom));
        hit = (nx - x) ** 2 + (ny - y) ** 2 < r * r;
      }
      if (hit && !touching.has(l) && now - (last.get(l) ?? 0) > 450) {
        hop(l);
        last.set(l, now);
      }
      if (hit) touching.add(l);
      else touching.delete(l);
    }
  };
}

type Box = { l: number; t: number; r: number; b: number };

/**
 * Puts "kick me!" in the first free spot near the ball's resting place (above it, then to its left, then below; never
 * over the title or the buttons) and draws a hand-drawn arrow from the words to the edge of the ball, so it points at
 * the ball whatever the window size. Coordinates are the hero's, in px.
 */
function placeKickHint(hero: HTMLElement, ball: HTMLElement, hint: HTMLElement) {
  const text = hint.querySelector<HTMLElement>(".kick-hint__text")!;
  const svg = hint.querySelector<SVGSVGElement>(".kick-hint__arrow")!;
  const [line, head] = all<SVGPathElement>(svg, ".kick-hint__line");
  const h = hero.getBoundingClientRect();
  const W = ball.offsetWidth;
  const bx = ball.offsetLeft;
  const by = ball.offsetTop;
  const cx = bx + W / 2;
  const cy = by + W / 2;
  const tw = text.offsetWidth;
  const th = text.offsetHeight;
  const pad = 10;
  const blockers: Box[] = all(hero, ".hl, .eyebrow, .hero-x__sub, .hero-x__actions, .scroll-cue").map((el) => {
    const r = el.getBoundingClientRect();
    return { l: r.left - h.left, t: r.top - h.top, r: r.right - h.left, b: r.bottom - h.top };
  });
  const free = ({ x, y }: { x: number; y: number }) =>
    x >= pad &&
    y >= pad &&
    x + tw <= h.width - pad &&
    y + th <= h.height - pad &&
    !blockers.some((b) => x < b.r + pad && x + tw > b.l - pad && y < b.b + pad && y + th > b.t - pad);
  const spots = [
    { x: cx - tw - W * 0.2, y: by - th - W * 0.55 }, // above, to the left
    { x: cx - tw / 2, y: by - th - W * 0.6 }, // straight above
    { x: bx - tw - W * 0.8, y: cy - th - W * 0.35 }, // to the left
    { x: cx - tw / 2, y: by + W + W * 0.5 }, // below
    { x: bx - tw - W * 0.8, y: by + W + W * 0.2 }, // below, to the left
  ];
  const at = spots.find(free) ?? spots[0]!;
  text.style.left = `${at.x}px`;
  text.style.top = `${at.y}px`;

  // From the side of the words that faces the ball, to just short of the ball's edge.
  const tx = at.x + tw / 2;
  const ty = at.y + th / 2;
  const dx = cx - tx;
  const dy = cy - ty;
  const vertical = Math.abs(dy) * tw > Math.abs(dx) * th;
  const sx = vertical ? tx + dx * 0.15 : tx + Math.sign(dx) * (tw / 2 + 6);
  const sy = vertical ? ty + Math.sign(dy) * (th / 2 + 6) : ty + dy * 0.15;
  const len = Math.hypot(cx - sx, cy - sy);
  const ux = (cx - sx) / len;
  const uy = (cy - sy) / len;
  const ex = cx - ux * W * 0.62;
  const ey = cy - uy * W * 0.62;
  // Bow the line outwards (towards the right, away from the title) for a hand-drawn swoop.
  let nx = -uy;
  let ny = ux;
  if (nx < 0) [nx, ny] = [-nx, -ny];
  const bow = Math.min(60, len * 0.35);
  const c1x = sx + (ex - sx) * 0.2 + nx * bow;
  const c1y = sy + (ey - sy) * 0.2 + ny * bow;
  const c2x = sx + (ex - sx) * 0.8 + nx * bow * 0.5;
  const c2y = sy + (ey - sy) * 0.8 + ny * bow * 0.5;
  const f = (n: number) => n.toFixed(1);
  line!.setAttribute("d", `M${f(sx)} ${f(sy)}C${f(c1x)} ${f(c1y)} ${f(c2x)} ${f(c2y)} ${f(ex)} ${f(ey)}`);
  // Arrowhead: two short strokes back from the tip, either side of the line's final direction.
  const ang = Math.atan2(ey - c2y, ex - c2x);
  const hl = Math.max(10, Math.min(18, W * 0.2));
  const wing = (a: number) => `${f(ex - hl * Math.cos(ang + a))} ${f(ey - hl * Math.sin(ang + a))}`;
  head!.setAttribute("d", `M${wing(0.5)}L${f(ex)} ${f(ey)}L${wing(-0.5)}`);
  svg.setAttribute("viewBox", `0 0 ${f(h.width)} ${f(h.height)}`);
}

/**
 * On arrival the ball rolls in from the left along the bottom of FOOTBALL (each letter hops as it passes), then bounces
 * to its resting place, where a hand-drawn "kick me!" arrow points at it. From then on it can be grabbed and thrown;
 * letters it touches hop the same way.
 */
export function heroBall(hero: HTMLElement, ball: HTMLElement, hint: HTMLElement | null) {
  const inner = ball.querySelector<SVGElement>(".ball-svg")!;
  const word = all(hero, ".hero-line:not(.hero-line--accent) .hl");
  const kick = kicker(all(hero, ".hl"), ball);
  const W = ball.offsetWidth;
  let gone = false;
  // Park the ball off the left edge (the hero clips it) until the letters have landed.
  set(ball, { x: -ball.offsetLeft - W * 2 });
  // The note is placed from the ball's resting place; again once the handwriting font arrives, and on resize.
  const place = () => {
    if (hint && !gone) placeKickHint(hero, ball, hint);
  };
  void document.fonts?.ready.then(place);
  window.addEventListener("resize", place);

  let drag: ReturnType<typeof createDraggable> | null = null;
  let tl: ReturnType<typeof createTimeline> | null = null;
  const enableDrag = () => {
    if (gone) return;
    let grabbed = false;
    drag = createDraggable(ball, {
      container: hero,
      containerPadding: 8,
      releaseStiffness: 40,
      releaseDamping: 7,
      velocityMultiplier: 1.4,
      onGrab: () => {
        if (!grabbed && hint) animate(hint, { opacity: 0, duration: 300 });
        grabbed = true;
      },
      onUpdate: (d) => {
        inner.style.transform = `rotate(${d.x * 1.4}deg)`;
        kick();
      },
    });
  };

  const roll = () => {
    const h = hero.getBoundingClientRect();
    const first = word[0]?.getBoundingClientRect();
    const lastL = word.at(-1)?.getBoundingClientRect();
    if (!first || !lastL) return enableDrag();
    const restX = ball.offsetLeft;
    const restY = ball.offsetTop;
    // Hero coordinates of the ball's top-left corner along the roll: its centre runs along the lower part of the letters.
    const rollY = first.top - h.top + first.height * 0.8 - W / 2;
    const startX = -W * 1.6;
    const endX = lastL.right - h.left + W * 0.15;
    const dist = endX - startX;
    const dur = Math.max(900, Math.min(1700, dist / 0.85));
    const turns = Math.round(dist / (Math.PI * W));
    set(ball, { x: startX - restX, y: rollY - restY });
    place();
    tl = createTimeline({ onComplete: enableDrag });
    tl.add(ball, { x: endX - restX, duration: dur, ease: "inOut(1.3)", onUpdate: kick }, 0)
      .add(inner, { rotate: [0, turns * 360], duration: dur, ease: "inOut(1.3)" }, 0)
      // Then a little hop up and a bounce down into its resting place.
      .add(ball, { x: 0, duration: 900, ease: "out(2)", onUpdate: kick }, dur)
      .add(ball, { y: [{ to: Math.min(rollY, restY) - restY - W * 0.6, duration: 320, ease: "out(2)" }, { to: 0, duration: 680, ease: "outBounce" }] }, dur)
      .add(inner, { rotate: (turns + 1) * 360, duration: 1000, ease: "out(2)" }, dur);
    if (hint) {
      tl.add(hint, { opacity: [0, 1], duration: 200 }, dur + 950)
        .add(hint.querySelector(".kick-hint__text")!, { opacity: [0, 1], rotate: [-18, -8], scale: [0.7, 1], duration: 500, ease: "outBack(2)" }, dur + 950)
        .add(createDrawable(all<SVGGeometryElement>(hint, ".kick-hint__line")), { draw: ["0 0", "0 1"], duration: 420, delay: stagger(380), ease: "inOut(2)" }, dur + 1150);
    }
  };
  // Start once the title's letters have (nearly) settled.
  const t = window.setTimeout(roll, 1500);

  // The little ball under "Scroll" keeps bouncing.
  animate(all(hero, ".cue-ball"), {
    y: [{ to: -14, duration: 380, ease: "out(2)" }, { to: 0, duration: 520, ease: "outBounce" }],
    loop: true,
    loopDelay: 400,
  });
  return () => {
    gone = true;
    window.removeEventListener("resize", place);
    window.clearTimeout(t);
    tl?.cancel();
    drag?.revert();
  };
}

/* ---------------------------------------------------------------- scenes */

const linked = (section: HTMLElement) =>
  onScroll({ target: section, enter: "top top", leave: "bottom bottom", sync: 0.5 });

/** Ends a scroll timeline at `at`, so whatever finished before then stays on screen for the rest of the scroll. */
const holdUntil = (tl: ReturnType<typeof createTimeline>, at: number) => tl.add({ v: 0 }, { v: 1, duration: 1 }, at);

const capIn = (tl: ReturnType<typeof createTimeline>, el: Element[], at: number) =>
  tl.add(el, { opacity: [0, 1], y: [40, 0], duration: 70, ease: "out(2)" }, at);
const capOut = (tl: ReturnType<typeof createTimeline>, el: Element[], at: number) =>
  tl.add(el, { opacity: [1, 0], y: [0, -40], duration: 60, ease: "in(2)" }, at);

/** Scene 1: the pitch draws itself, the players arrive, the ball is passed upfield and into the net. */
export function pitchScene(section: HTMLElement, counters: Counter[]) {
  const svg = section.querySelector("svg.pitch")!;
  const run = svg.querySelector<SVGPathElement>(".run")!;
  const tl = createTimeline({ defaults: { ease: "linear" }, autoplay: linked(section) });
  const cap = (n: number) => all(section, `.cap-${n}`);

  tl.add(createDrawable(all<SVGGeometryElement>(svg, ".pl")), { draw: ["0 0", "0 1"], duration: 240, delay: stagger(6) }, 0);
  capIn(tl, cap(1), 60);
  tl.add(all(svg, ".p-home"), { scale: [0, 1], duration: 70, delay: stagger(9) }, 200)
    .add(all(svg, ".p-away"), { scale: [0, 1], duration: 70, delay: stagger(9) }, 240);
  capOut(tl, cap(1), 360);
  capIn(tl, cap(2), 400);
  // The ball fades in already on the path (the motion tween starts at the same moment).
  tl.add(all(svg, ".pball"), { ...createMotionPath(run), duration: 400, ease: "inOut(1.4)" }, 380)
    .add(all(svg, ".pball"), { opacity: [0, 1], duration: 20 }, 380)
    .add(createDrawable(all<SVGGeometryElement>(svg, ".trail")), { draw: ["0 0", "0 1"], duration: 400, ease: "inOut(1.4)" }, 380);
  capOut(tl, cap(2), 700);
  capIn(tl, cap(3), 740);
  tl.add(all(svg, ".net-line"), { x: [0, 7], duration: 50, delay: stagger(3), ease: "out(2)" }, 780)
    .add(all(svg, ".net-line"), { x: [7, 0], duration: 90, delay: stagger(3), ease: "outElastic(1, .4)" }, 830)
    .add(all(section, ".goal-l"), { opacity: [0, 1], scale: [2.6, 1], duration: 70, delay: stagger(10), ease: "out(3)" }, 785)
    // Then the celebration: GOAL blows away and SIUUUU jumps in, letter by letter.
    .add(all(section, ".goal-l"), { opacity: [1, 0], scale: [1, 1.5], y: ["0%", "-30%"], duration: 40, delay: stagger(5) }, 895)
    .add(
      all(section, ".siu-l"),
      {
        opacity: [0, 1],
        y: ["70%", "0%"],
        scale: [0.3, 1],
        rotate: () => [random(-25, 25), 0],
        duration: 70,
        delay: stagger(9),
        ease: "outBack(2.2)",
      },
      910,
    );
  holdUntil(tl, 1130);

  counters.forEach((c, i) => {
    const { o, write } = counterTween(c);
    write();
    tl.add(o, { p: [0, 1], duration: 110, onUpdate: write, onRender: write }, [70, 410, 750][i] ?? 70);
  });
  return tl;
}

/**
 * Scene 2: three match balls, one per caption. Scrolling splits each ball into six slices that fly apart while the
 * next ball spins up out of the middle, and the caption beside it changes with it.
 */
export function ballScene(section: HTMLElement, counters: Counter[]) {
  const balls = all<SVGGElement>(section, ".ballx");
  const labels = all(section, ".ball-label");
  const tl = createTimeline({ defaults: { ease: "linear" }, autoplay: linked(section) });
  const cap = (n: number) => all(section, `.cap-${n}`);
  const n = balls.length;
  const span = 1000 / n; // each ball (and its caption) gets an equal share of the scroll
  capIn(tl, cap(1), 30);
  for (let k = 0; k < n - 1; k++) {
    const at = (k + 1) * span - 60;
    const slices = all<SVGGElement>(balls[k]!, ".wedge");
    // Slice i spans the angles from -90deg + 60deg * i; it flies out along the middle of that span.
    const dir = (i: number) => -Math.PI / 2 + ((i + 0.5) * 2 * Math.PI) / slices.length;
    // Swap the whole ball for its six slices just as it starts to split (and back, scrolling up).
    tl.add(all(balls[k]!, ".ball-whole"), { opacity: [1, 0], duration: 1 }, at)
      .add(all(balls[k]!, ".wedges"), { opacity: [0, 1], duration: 1 }, at)
      .add(
        slices,
        {
          x: (_t: unknown, i = 0) => [0, Math.cos(dir(i)) * 75],
          y: (_t: unknown, i = 0) => [0, Math.sin(dir(i)) * 75],
          rotate: (_t: unknown, i = 0) => [0, i % 2 ? 30 : -30],
          opacity: [1, 0],
          duration: 90,
          ease: "in(1.5)",
        },
        at,
      )
      .add(balls[k + 1]!, { opacity: [0, 1], scale: [0.3, 1], rotate: [-150, 0], duration: 100, ease: "out(2)" }, at + 25)
      .add(labels[k]!, { opacity: [1, 0], y: [0, -14], duration: 35 }, at)
      .add(labels[k + 1]!, { opacity: [0, 1], y: [14, 0], duration: 45 }, at + 60);
    capOut(tl, cap(k + 1), at - 10);
    capIn(tl, cap(k + 2), at + 70);
  }

  counters.forEach((c, i) => {
    const { o, write } = counterTween(c);
    write();
    tl.add(o, { p: [0, 1], duration: 120, onUpdate: write, onRender: write }, [50, span + 30][i] ?? 50);
  });
  holdUntil(tl, 1000);
  return tl;
}

/** The grass behind the hero and scenes fades out while the league picker scrolls up into view. */
export function grassFade(grass: HTMLElement, leagues: HTMLElement) {
  animate(grass, {
    opacity: [1, 0],
    ease: "inOut(1.5)",
    autoplay: onScroll({ target: leagues, enter: "bottom top", leave: "20% top", sync: true }),
  });
}

/* ---------------------------------------------------------------- leagues */

/** The heading's letters and the cards ripple in once; cards then tilt toward the pointer. */
export function leagueGrid(section: HTMLElement, cols: number) {
  const cards = all(section, ".league-grid > li");
  const trigger = () => onScroll({ target: section, enter: "85% top", repeat: false });
  animate(all(section, ".lh"), {
    opacity: [0, 1],
    y: ["90%", "0%"],
    rotate: () => [random(-20, 20), 0],
    duration: 900,
    delay: stagger(28),
    ease: "outElastic(1, .7)",
    autoplay: trigger(),
  });
  animate(cards, {
    opacity: [0, 1],
    y: [40, 0],
    scale: [0.85, 1],
    duration: 800,
    delay: stagger(70, { grid: [cols, Math.ceil(cards.length / Math.max(1, cols))], from: "center" }),
    ease: "outElastic(1, .8)",
    autoplay: trigger(),
  });
  const off: (() => void)[] = [];
  for (const li of cards) {
    const card = li.querySelector<HTMLElement>(".league-card");
    if (!card) continue;
    const tilt = createAnimatable(card, { rotateX: 350, rotateY: 350, ease: "out(3)" });
    const set = (x: number, y: number) => {
      tilt.rotateX?.(x);
      tilt.rotateY?.(y);
    };
    const move = (e: PointerEvent) => {
      const r = card.getBoundingClientRect();
      set(-((e.clientY - r.top) / r.height - 0.5) * 14, ((e.clientX - r.left) / r.width - 0.5) * 14);
    };
    const leave = () => set(0, 0);
    card.addEventListener("pointermove", move);
    card.addEventListener("pointerleave", leave);
    off.push(() => {
      card.removeEventListener("pointermove", move);
      card.removeEventListener("pointerleave", leave);
    });
  }
  return () => off.forEach((f) => f());
}
