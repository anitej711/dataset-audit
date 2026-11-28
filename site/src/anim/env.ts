// Animation plumbing that does NOT pull in anime.js: the library itself loads on demand (./anim, its own chunk),
// so pages in the main bundle can use entrances without making it bigger.

export function animationsOn(): boolean {
  if (typeof window === "undefined" || typeof window.matchMedia !== "function") return false;
  return !window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

/** Call `fn` once, the first time `el` is at least `threshold` visible. Returns a cleanup. */
export function onceVisible(el: Element, fn: () => void, threshold = 0.3): () => void {
  if (typeof IntersectionObserver === "undefined") {
    fn();
    return () => undefined;
  }
  const io = new IntersectionObserver(
    (entries) => {
      if (entries.some((e) => e.isIntersecting)) {
        io.disconnect();
        fn();
      }
    },
    { threshold },
  );
  io.observe(el);
  return () => io.disconnect();
}

type Anim = typeof import("./anim");
let mod: Promise<Anim> | null = null;
export const loadAnim = (): Promise<Anim> => (mod ??= import("./anim"));

/**
 * Run `fn` with anime.js. If it hasn't loaded within `ms` (slow network) or fails to load, run `fallback` instead,
 * which must show the final state; `fn` then never runs. Nothing stays hidden.
 */
export function withAnim(fn: (a: Anim) => void, fallback: () => void, ms = 1500): void {
  let settled = false;
  const timer = setTimeout(() => {
    if (!settled) {
      settled = true;
      fallback();
    }
  }, ms);
  loadAnim().then(
    (a) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      fn(a);
    },
    () => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      fallback();
    },
  );
}

export const hide = (els: Iterable<Element>) => {
  for (const el of els) (el as HTMLElement).style.opacity = "0";
};
export const unhide = (els: Iterable<Element>) => {
  for (const el of els) (el as HTMLElement).style.opacity = "";
};
