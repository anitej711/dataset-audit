// Home page motion, all anime.js v4 (MIT): the hero intro and draggable ball, two scroll-linked scenes (a passing
// move that ends in a goal; a stadium that does the wave, then empties), and the league grid. Each function only
// touches elements inside the element it's given; HomePage runs them inside an anime scope and reverts it on unmount.
import { animate } from "animejs/animation";
import { createTimeline } from "animejs/timeline";
import { random, stagger } from "animejs/utils";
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
  const hop = (e: Event) => {
    const el = e.currentTarget as HTMLElement;
    animate(el, {
      y: [{ to: "-22%", duration: 160, ease: "out(3)" }, { to: "0%", duration: 700, ease: "outElastic(1, .45)" }],
      rotate: [{ to: random(-14, 14), duration: 160 }, { to: 0, duration: 700, ease: "outElastic(1, .45)" }],
    });
  };
  for (const l of letters) l.addEventListener("pointerenter", hop);

  // Scrolling away: the two title lines drift up and fade, out of step with each other.
  animate(all(hero, ".hero-line"), {
    y: (_t?: unknown, i = 0) => [0, -90 - i * 70],
    opacity: [1, 0],
    ease: "linear",
    autoplay: onScroll({ target: hero, enter: "top top", leave: "bottom top", sync: 0.3 }),
  });
  return () => letters.forEach((l) => l.removeEventListener("pointerenter", hop));
}

/** The ball drops onto the title, then it can be grabbed and flung around the hero. */
export function heroBall(hero: HTMLElement, ball: HTMLElement, hint: HTMLElement | null) {
  const inner = ball.querySelector<SVGElement>(".ball-svg")!;
  animate(ball, { y: [-520, 0], duration: 1500, delay: 600, ease: "outBounce" });
  animate(inner, { rotate: [-300, 0], duration: 1500, delay: 600, ease: "out(3)" });
  if (hint) animate(hint, { opacity: [0, 1], duration: 500, delay: 2200 });
  let grabbed = false;
  createDraggable(ball, {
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
    },
  });
  // The little ball under "Scroll" keeps bouncing.
  animate(all(hero, ".cue-ball"), {
    y: [{ to: -14, duration: 380, ease: "out(2)" }, { to: 0, duration: 520, ease: "outBounce" }],
    loop: true,
    loopDelay: 400,
  });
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
