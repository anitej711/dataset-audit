import { useEffect, useRef, type ReactNode, type RefObject } from "react";
import { api, useResource } from "../data/api";
import { href, useRoute } from "../router";
import { fmtDate } from "../lib/format";
import { BALLS } from "../home/balls";

export const FRESHNESS = "Refreshed historical data (updated weekly), not live scores";

function useFreshness() {
  const index = useResource("index", api.index);
  return {
    label: index.state === "ready" ? index.data.freshness : FRESHNESS,
    generated: index.state === "ready" ? index.data.generated : null,
  };
}

/** The freshness label in full on wide screens, shortened on narrow ones (screen readers always get it in full). */
export function FreshnessPill() {
  const { label } = useFreshness();
  return (
    <p className="freshness" title={`${label}. Built from historical match files; nothing on this site is live.`}>
      <span className="freshness__dot" aria-hidden="true" />
      <span className="freshness__full">{label}</span>
      <span className="freshness__short" aria-hidden="true">
        Weekly data · not live
      </span>
    </p>
  );
}

/** Publishes the pinned header's height as --header-h (0 when it scrolls away on phones), for sticky elements below it. */
function useHeaderHeightVar() {
  const ref = useRef<HTMLElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const update = () => {
      const pinned = getComputedStyle(el).position === "sticky";
      document.documentElement.style.setProperty("--header-h", `${pinned ? el.offsetHeight : 0}px`);
    };
    update();
    const ro = new ResizeObserver(update);
    ro.observe(el);
    window.addEventListener("resize", update);
    return () => {
      ro.disconnect();
      window.removeEventListener("resize", update);
    };
  }, []);
  return ref;
}

/**
 * On the home page the header starts see-through, so the grass behind the hero runs up under it, and turns into the
 * usual translucent bar over the first few hundred pixels of scrolling (--hdr goes 0 → 1). Everywhere else it is 1.
 */
function useHeaderFade(ref: RefObject<HTMLElement | null>, on: boolean) {
  useEffect(() => {
    const el = ref.current;
    if (!el || !on) return;
    let frame = 0;
    const write = () => {
      frame = 0;
      el.style.setProperty("--hdr", Math.min(1, window.scrollY / 320).toFixed(3));
    };
    const onScroll = () => {
      if (!frame) frame = requestAnimationFrame(write);
    };
    write();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      window.removeEventListener("scroll", onScroll);
      cancelAnimationFrame(frame);
      el.style.removeProperty("--hdr");
    };
  }, [ref, on]);
}

export function Header() {
  const ref = useHeaderHeightVar();
  const route = useRoute();
  useHeaderFade(ref, route.name === "home");
  const inLeagues = route.name === "home" || route.name === "league" || route.name === "club";
  return (
    <header className="site-header" ref={ref}>
      <div className="site-header__inner">
        <a className="wordmark" href={href.home()}>
          <svg className="wordmark__mark" viewBox="0 0 100 120" aria-hidden="true">
            <path d="M50 3 94 15v41c0 30-20 48-44 61C26 104 6 86 6 56V15Z" fill="currentColor" />
            <path d="M14 60h72" stroke="var(--bg)" strokeWidth="6" />
            <circle cx="50" cy="60" r="15" fill="none" stroke="var(--bg)" strokeWidth="6" />
          </svg>
          <span>
            <span className="wordmark__name">Football analytics</span>
            <span className="wordmark__sub">Home advantage · 11 leagues</span>
          </span>
        </a>
        <nav className="site-nav" aria-label="Main">
          <a href={href.home()} aria-current={inLeagues ? "page" : undefined}>
            Leagues
          </a>
          <a href={href.compare()} aria-current={route.name === "compare" ? "page" : undefined}>
            Compare<span className="site-nav__more"> clubs</span>
          </a>
        </nav>
        <FreshnessPill />
      </div>
    </header>
  );
}

export function Footer() {
  const { label, generated } = useFreshness();
  return (
    <footer className="site-footer">
      <div className="wrap site-footer__grid">
        <section>
          <h2 className="site-footer__h">Sources</h2>
          <ul className="plain-list">
            <li>
              Data:{" "}
              <a href="https://www.football-data.co.uk/" rel="noopener" target="_blank">
                Football-Data.co.uk
              </a>{" "}
              <span className="muted">— primary source. Only aggregates are published here; no match rows.</span>
            </li>
            <li>
              Cross-check, fixtures and match lists:{" "}
              <a href="https://github.com/openfootball/football.json" rel="noopener" target="_blank">
                openfootball
              </a>{" "}
              <span className="muted">(CC0) — only results that agree with Football-Data.</span>
            </li>
          </ul>
        </section>
        <section>
          <h2 className="site-footer__h">Freshness</h2>
          <p>{label}.</p>
          {generated && <p className="muted">Data files built {fmtDate(generated)}.</p>}
        </section>
        <section>
          <h2 className="site-footer__h">About the logos</h2>
          <p className="muted">
            Club crests and league logos come from Wikipedia and Wikimedia Commons (
            <a href={`${import.meta.env.BASE_URL}crests/SOURCES.json`}>sources and licences</a>). They are trademarks of
            their owners, shown only to identify them. Clubs without one get a generated shield in approximate kit
            colours. This site is not affiliated with any club, league, ball maker or data provider.
          </p>
          <p className="muted">
            Ball photos on the home page, from Wikimedia Commons, cut out from their backgrounds:{" "}
            {BALLS.map((b, i) => (
              <span key={b.key}>
                {i > 0 && "; "}
                <a href={b.credit.filePage} rel="noopener" target="_blank">
                  {b.name}
                </a>{" "}
                by {b.credit.author} (
                <a href={b.credit.licenceUrl} rel="noopener license" target="_blank">
                  {b.credit.licence}
                </a>
                )
              </span>
            ))}
            . The Nike and Adidas logos are their trademarks.
          </p>
        </section>
      </div>
    </footer>
  );
}

export function Breadcrumbs({ items }: { items: { label: string; to?: string }[] }) {
  return (
    <nav className="crumbs" aria-label="Breadcrumb">
      <ol>
        {items.map((it, i) => (
          <li key={i}>
            {it.to ? (
              <a href={it.to}>{it.label}</a>
            ) : (
              <span aria-current="page">{it.label}</span>
            )}
          </li>
        ))}
      </ol>
    </nav>
  );
}

export function Page({ children }: { children: ReactNode }) {
  return <div className="wrap page">{children}</div>;
}
