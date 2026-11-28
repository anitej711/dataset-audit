// Entrance animations with anime.js v4 (MIT). This module is only ever loaded with import() (see ./env), so anime
// lives in its own chunk. Motion still runs the chart step transitions; everything here plays once, on entry.
import { animate } from "animejs/animation";
import { createTimeline } from "animejs/timeline";
import { stagger } from "animejs/utils";
import { createDrawable } from "animejs/svg";

/** Words or letters (`.w`) rise in one after another; the container leaves [data-anim="pending"] as they start. */
export function revealWords(container: HTMLElement, each = 45) {
  const parts = container.querySelectorAll<HTMLElement>(".w");
  return animate(parts, {
    opacity: [0, 1],
    y: ["0.6em", "0em"],
    duration: 650,
    delay: stagger(each),
    ease: "out(3)",
    onBegin: () => container.removeAttribute("data-anim"),
  });
}

/** Count from `from` to `to`, writing into the given text node. */
export function countUp(node: Text, from: number, to: number, format: (n: number) => string, duration = 1100) {
  const o = { v: from };
  return animate(o, {
    v: to,
    duration,
    ease: "out(4)",
    onUpdate: () => {
      node.nodeValue = format(o.v);
    },
    onComplete: () => {
      node.nodeValue = format(to);
    },
  });
}

/** Hide solid lines (draw "0 0") now; the returned function draws them in. */
export function prepareDraw(paths: SVGGeometryElement[]): () => void {
  if (paths.length === 0) return () => undefined;
  const drawables = createDrawable(paths, 0, 0);
  return () => {
    animate(drawables, { draw: ["0 0", "0 1"], duration: 1300, delay: stagger(150), ease: "inOut(2)" });
  };
}

/** Marks grow in from nothing one after another (SVG marks use transform-box: fill-box, set in CSS). */
export function popIn(els: Element[], step = 14) {
  if (els.length === 0) return;
  animate(els, { scale: [0, 1], duration: 480, delay: stagger(step), ease: "out(3)" });
}

/** Bars grow up from their base (transform-origin set in CSS). */
export function growBars(els: Element[], step = 40) {
  if (els.length === 0) return;
  animate(els, { scaleY: [0, 1], duration: 700, delay: stagger(step), ease: "out(3)" });
}

/** Cards or rows fade and rise in one after another; long lists stop adding delay after `cap` items. */
export function staggerIn(els: Element[], step = 35, cap = 24) {
  if (els.length === 0) return;
  animate(els, {
    opacity: [0, 1],
    y: [14, 0],
    duration: 550,
    delay: (_t?: unknown, i = 0) => Math.min(i, cap) * step,
    ease: "out(3)",
  });
}

/** A badge drops in slightly rotated and settles with a small overshoot. */
export function settle(els: Element[], step = 30, cap = 24) {
  if (els.length === 0) return;
  animate(els, {
    opacity: [0, 1],
    scale: [0.6, 1],
    rotate: [-10, 0],
    duration: 700,
    delay: (_t?: unknown, i = 0) => Math.min(i, cap) * step,
    ease: "outBack(1.6)",
  });
}

/** Landing intro: wordmark, then the title's words, then the league cards rippling out from the centre of the grid. */
export function playIntro(o: { wordmark: Element | null; title: HTMLElement; cards: Element[]; cols: number }) {
  const rows = Math.max(1, Math.ceil(o.cards.length / Math.max(1, o.cols)));
  const tl = createTimeline({ defaults: { ease: "out(3)" } });
  if (o.wordmark) tl.add(o.wordmark, { opacity: [0, 1], scale: [0.85, 1], duration: 450 });
  tl.add(o.title.querySelectorAll(".w"), {
    opacity: [0, 1],
    y: ["0.6em", "0em"],
    duration: 600,
    delay: stagger(55),
    onBegin: () => o.title.removeAttribute("data-anim"),
  }, o.wordmark ? "-=250" : 0);
  if (o.cards.length > 0)
    tl.add(o.cards, {
      opacity: [0, 1],
      y: [18, 0],
      scale: [0.96, 1],
      duration: 600,
      delay: stagger(60, { grid: [o.cols, rows], from: "center" }),
    }, "-=350");
  return tl;
}

/** Bars or cells grow from an edge (or pop from the centre), one after another. */
export function grow(els: Element[], how: "pop" | "up" | "down" | "right", step = 25, cap = 40) {
  if (els.length === 0) return;
  const prop = how === "right" ? "scaleX" : how === "pop" ? "scale" : "scaleY";
  animate(els, {
    [prop]: [0, 1],
    duration: how === "pop" ? 480 : 650,
    delay: (_t?: unknown, i = 0) => Math.min(i, cap) * step,
    ease: "out(3)",
  });
}

/** Cards fade and rise in a ripple from the centre of their grid. */
export function ripple(cards: Element[], cols: number) {
  const rows = Math.max(1, Math.ceil(cards.length / Math.max(1, cols)));
  animate(cards, {
    opacity: [0, 1],
    y: [18, 0],
    scale: [0.96, 1],
    duration: 600,
    delay: stagger(60, { grid: [cols, rows], from: "center" }),
    ease: "out(3)",
  });
}
