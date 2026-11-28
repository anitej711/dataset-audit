// Home page motion, all anime.js v4 (MIT): the hero intro and draggable ball, two scroll-linked scenes (a passing
// move that ends in a goal; a stadium that does the wave, then empties), and the league grid. Each function only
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

/**
 * On arrival the ball rolls in from the left along the top of FOOTBALL (each letter hops as it passes), then bounces
 * to its resting place. From then on it can be grabbed and thrown; letters it touches hop the same way.
 */
export function heroBall(hero: HTMLElement, ball: HTMLElement, hint: HTMLElement | null) {
  const inner = ball.querySelector<SVGElement>(".ball-svg")!;
  const word = all(hero, ".hero-line:not(.hero-line--accent) .hl");
  const kick = kicker(all(hero, ".hl"), ball);
  const W = ball.offsetWidth;
  // Park the ball off the left edge (the hero clips it) until the letters have landed.
  set(ball, { x: -ball.offsetLeft - W * 2 });

  let drag: ReturnType<typeof createDraggable> | null = null;
  let tl: ReturnType<typeof createTimeline> | null = null;
  let gone = false;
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
    // Hero coordinates of the ball's top-left corner along the roll: resting on the letters, slightly sunk in.
    const rollY = first.top - h.top - W * 0.72;
    const startX = -W * 1.6;
    const endX = lastL.right - h.left + W * 0.15;
    const dist = endX - startX;
    const dur = Math.max(900, Math.min(1700, dist / 0.85));
    const turns = Math.round(dist / (Math.PI * W));
    set(ball, { x: startX - restX, y: rollY - restY });
    tl = createTimeline({ onComplete: enableDrag });
    tl.add(ball, { x: endX - restX, duration: dur, ease: "inOut(1.3)", onUpdate: kick }, 0)
      .add(inner, { rotate: [0, turns * 360], duration: dur, ease: "inOut(1.3)" }, 0)
      // Then a little hop up and a bounce down into its resting place.
      .add(ball, { x: 0, duration: 900, ease: "out(2)", onUpdate: kick }, dur)
      .add(ball, { y: [{ to: Math.min(rollY, restY) - restY - W * 0.6, duration: 320, ease: "out(2)" }, { to: 0, duration: 680, ease: "outBounce" }] }, dur)
      .add(inner, { rotate: (turns + 1) * 360, duration: 1000, ease: "out(2)" }, dur);
    if (hint) tl.add(hint, { opacity: [0, 1], duration: 500 }, dur + 900);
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
    window.clearTimeout(t);
    tl?.cancel();
    drag?.revert();
  };
}

/* ---------------------------------------------------------------- scenes */

const linked = (section: HTMLElement) =>
  onScroll({ target: section, enter: "top top", leave: "bottom bottom", sync: 0.5 });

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
    .add(all(section, ".goal-l"), { opacity: [0, 1], scale: [2.6, 1], duration: 90, delay: stagger(14), ease: "out(3)" }, 790);

  counters.forEach((c, i) => {
    const { o, write } = counterTween(c);
    write();
    tl.add(o, { p: [0, 1], duration: 110, onUpdate: write, onRender: write }, [70, 410, 750][i] ?? 70);
  });
  return tl;
}

/** Scene 2: a stand of fans does the wave; scrolling empties the stadium (2020/21), then fills it again. */
export function crowdScene(section: HTMLElement, counters: Counter[], cols: number, rows: number) {
  const fans = all<SVGElement>(section, ".fan");
  const wave = animate(fans, {
    y: [{ to: -9, duration: 260, ease: "out(2)" }, { to: 0, duration: 420, ease: "in(2)" }],
    delay: stagger(26, { grid: [cols, rows], from: "first", axis: "x" }),
    loop: true,
    loopDelay: 700,
  });
  // Only wave while the stadium is on screen.
  wave.pause();
  const io = new IntersectionObserver(([e]) => (e?.isIntersecting ? wave.play() : wave.pause()));
  io.observe(section);

  const tl = createTimeline({ defaults: { ease: "linear" }, autoplay: linked(section) });
  const cap = (n: number) => all(section, `.cap-${n}`);
  tl.add(fans, { opacity: [0, 1], scale: [0.3, 1], duration: 160, delay: stagger(0.4, { from: "random" }) }, 0);
  capIn(tl, cap(1), 60);
  capOut(tl, cap(1), 360);
  tl.add(fans, { opacity: [1, 0.07], scale: [1, 0.55], duration: 200, delay: stagger(0.3, { from: "random" }) }, 360);
  capIn(tl, cap(2), 420);
  capOut(tl, cap(2), 720);
  tl.add(fans, { opacity: [0.07, 1], scale: [0.55, 1], duration: 140, delay: stagger(0.25, { from: "random" }) }, 720);
  capIn(tl, cap(3), 760);

  counters.forEach((c, i) => {
    const { o, write } = counterTween(c);
    write();
    tl.add(o, { p: [0, 1], duration: 120, onUpdate: write, onRender: write }, [80, 440][i] ?? 80);
  });
  return () => {
    io.disconnect();
    wave.pause();
  };
}

/** The grass behind the hero and scenes fades out while the league picker scrolls up into view. */
export function grassFade(grass: HTMLElement, leagues: HTMLElement) {
  animate(grass, {
    opacity: [1, 0],
    ease: "linear",
    autoplay: onScroll({ target: leagues, enter: "bottom top", leave: "55% top", sync: true }),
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
