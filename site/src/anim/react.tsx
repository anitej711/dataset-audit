// React wrappers for the entrance animations. Nothing here imports anime.js directly: it is loaded on demand, and if
// it can't load (or reduced motion is on) everything shows its final state.
import { Fragment, useLayoutEffect, useRef, type RefObject } from "react";
import { animationsOn, hide, onceVisible, unhide, withAnim } from "./env";

/** Text whose words (or letters) rise in when it first scrolls into view. Plain text without animations. */
export function Words({ text, by = "word", auto = true }: { text: string; by?: "word" | "letter"; auto?: boolean }) {
  const ref = useRef<HTMLSpanElement>(null);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!auto || !el || !animationsOn()) return;
    el.setAttribute("data-anim", "pending");
    const stop = onceVisible(
      el,
      () => withAnim((a) => a.revealWords(el, by === "letter" ? 28 : 45), () => el.removeAttribute("data-anim")),
      0.2,
    );
    return () => {
      stop();
      el.removeAttribute("data-anim");
    };
  }, [text, by, auto]);
  if (by === "letter")
    return (
      <span ref={ref} className="words">
        <span className="sr-only">{text}</span>
        <span aria-hidden="true">
          {[...text].map((ch, i) =>
            ch === " " ? (
              " "
            ) : (
              <span key={i} className="w">
                {ch}
              </span>
            ),
          )}
        </span>
      </span>
    );
  const words = text.split(/\s+/).filter(Boolean);
  return (
    <span ref={ref} className="words">
      {words.map((w, i) => (
        <Fragment key={i}>
          <span className="w">{w}</span>
          {i < words.length - 1 ? " " : null}
        </Fragment>
      ))}
    </span>
  );
}

/**
 * A number that counts up (from `from`, default 0) the first time it is mostly in view. Screen readers get the final
 * value only; the width is reserved up front, so nothing around it moves.
 */
export function Count({ value, format, from = 0 }: { value: number; format: (n: number) => string; from?: number }) {
  const ref = useRef<HTMLSpanElement>(null);
  const fmt = useRef(format);
  fmt.current = format;
  const final = format(value);
  useLayoutEffect(() => {
    const el = ref.current;
    const node = el?.firstChild;
    if (!el || !(node instanceof Text) || !animationsOn()) return;
    const show = () => {
      node.nodeValue = fmt.current(value);
    };
    node.nodeValue = fmt.current(from);
    let anim: { pause: () => unknown } | undefined;
    const stop = onceVisible(
      el,
      () => withAnim((a) => (anim = a.countUp(node, from, value, (n) => fmt.current(n))), show),
      0.6,
    );
    return () => {
      stop();
      anim?.pause();
      show();
    };
  }, [value, from]);
  return (
    <span className="countup">
      <span ref={ref} aria-hidden="true" className="countup__n" style={{ minWidth: `${final.length}ch` }}>
        {final}
      </span>
      <span className="sr-only">{final}</span>
    </span>
  );
}

/** Solid chart lines inside `root` draw themselves the first time the chart is in view. */
export function useDrawOnView(root: RefObject<SVGGElement | null>) {
  useLayoutEffect(() => {
    const g = root.current;
    if (!g || !animationsOn()) return;
    const paths = [...g.querySelectorAll<SVGGeometryElement>(".c-line:not(.c-line--dash)")];
    if (paths.length === 0) return;
    // Hide them until anime is here (it normally is: the story chunk asks for it on load).
    for (const p of paths) p.style.visibility = "hidden";
    const reveal = () => paths.forEach((p) => (p.style.visibility = ""));
    let cancelled = false;
    const stop = onceVisible(
      g.ownerSVGElement ?? g,
      () =>
        withAnim((a) => {
          if (cancelled) return;
          const play = a.prepareDraw(paths);
          reveal();
          play();
        }, reveal),
      0.35,
    );
    return () => {
      cancelled = true;
      stop();
      reveal();
    };
  }, [root]);
}

/** Pop in the marks matching `selector` the first time `when` becomes true (e.g. the step that reveals them). */
export function usePopInOnce(root: RefObject<SVGGElement | null>, selector: string, when: boolean, mode: "pop" | "grow" = "pop") {
  const done = useRef(false);
  useLayoutEffect(() => {
    if (!when || done.current || !root.current || !animationsOn()) return;
    done.current = true;
    const els = [...root.current.querySelectorAll(selector)];
    withAnim((a) => (mode === "grow" ? a.growBars(els) : a.popIn(els)), () => undefined);
  }, [when, root, selector, mode]);
}

/**
 * Children matching `selector` inside `ref` fade and rise in one after another, the first time the container is in
 * view (`ready` lets callers wait for data). `kind: "settle"` gives badges a small drop-and-settle instead.
 */
export function useStaggerIn(
  ref: RefObject<HTMLElement | null>,
  selector: string,
  { ready = true, kind = "rise", step }: { ready?: boolean; kind?: "rise" | "settle"; step?: number } = {},
) {
  const done = useRef(false);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!ready || done.current || !el || !animationsOn()) return;
    const items = [...el.querySelectorAll(selector)];
    if (items.length === 0) return;
    hide(items);
    let started = false;
    const stop = onceVisible(
      el,
      () => {
        started = done.current = true;
        withAnim((a) => (kind === "settle" ? a.settle(items, step) : a.staggerIn(items, step)), () => unhide(items));
      },
      0.05,
    );
    return () => {
      stop();
      if (!started) unhide(items); // e.g. StrictMode's test unmount: the next run hides them again
    };
  }, [ready, ref, selector, kind, step]);
}

/** Start fetching anime.js early (e.g. when the story chunk loads), so entrances never wait for it. */
export { loadAnim as preloadAnim } from "./env";

const ORIGIN = { pop: "50% 50%", up: "50% 100%", down: "50% 0%", right: "0% 50%" } as const;
const START = { pop: "scale(0)", up: "scaleY(0)", down: "scaleY(0)", right: "scaleX(0)" } as const;

/**
 * Chart entrance, once, the first time the chart is in view: solid lines draw themselves and the marks matching each
 * selector pop or grow in one after another. Marks are pre-shrunk (transform only, no layout change) until then.
 */
export function useEntrance(
  root: RefObject<SVGGElement | null>,
  marks: { sel: string; how: keyof typeof ORIGIN }[] = [],
  draw = true,
) {
  const key = marks.map((m) => `${m.sel}:${m.how}`).join("|") + (draw ? "|draw" : "");
  useLayoutEffect(() => {
    const g = root.current;
    if (!g || !animationsOn()) return;
    const groups = marks.map((m) => ({ how: m.how, els: [...g.querySelectorAll<SVGElement>(m.sel)] }));
    const paths = draw ? [...g.querySelectorAll<SVGGeometryElement>(".c-line:not(.c-line--dash)")] : [];
    for (const { how, els } of groups)
      for (const el of els) {
        el.style.transformBox = "fill-box";
        el.style.transformOrigin = ORIGIN[how];
        el.style.transform = START[how];
      }
    for (const p of paths) p.style.visibility = "hidden";
    const reset = () => {
      for (const { els } of groups) for (const el of els) el.style.transform = "";
      for (const p of paths) p.style.visibility = "";
    };
    let started = false;
    const stop = onceVisible(
      g.ownerSVGElement ?? g,
      () => {
        started = true;
        withAnim((a) => {
          const play = a.prepareDraw(paths);
          for (const p of paths) p.style.visibility = "";
          play();
          for (const { how, els } of groups) a.grow(els, how);
        }, reset);
      },
      0.3,
    );
    return () => {
      stop();
      if (!started) reset();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- `key` captures `marks` and `draw`
  }, [root, key]);
}

let introPlayed = false;

/**
 * Landing intro, once per visit: the header wordmark and the title's words (`.w` inside `title`) play straight away;
 * the league cards (children of `grid`) ripple out from the centre once they have loaded.
 */
export function useIntro(title: RefObject<HTMLElement | null>, grid: RefObject<HTMLElement | null>, cardsReady: boolean) {
  const phase = useRef<"idle" | "head" | "done">(introPlayed ? "done" : "idle");
  useLayoutEffect(() => {
    const t = title.current;
    if (phase.current !== "idle" || !t || !animationsOn()) return;
    const wordmark = document.querySelector(".site-header .wordmark");
    t.setAttribute("data-anim", "pending");
    if (wordmark) hide([wordmark]);
    const reveal = () => {
      t.removeAttribute("data-anim");
      if (wordmark) unhide([wordmark]);
    };
    phase.current = "head";
    introPlayed = true;
    withAnim((a) => a.playIntro({ wordmark, title: t, cards: [], cols: 1 }), reveal);
  }, [title]);
  useLayoutEffect(() => {
    const g = grid.current;
    if (!cardsReady || phase.current !== "head" || !g || !animationsOn()) return;
    phase.current = "done";
    const cards = [...g.children];
    if (cards.length === 0) return;
    const firstTop = (cards[0] as HTMLElement).offsetTop;
    const cols = Math.max(1, cards.filter((c) => (c as HTMLElement).offsetTop === firstTop).length);
    hide(cards);
    withAnim((a) => a.ripple(cards, cols), () => unhide(cards));
  }, [cardsReady, grid]);
}
