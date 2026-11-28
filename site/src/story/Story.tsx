import { useEffect, useMemo, useRef, useState } from "react";
import { domAnimation, LazyMotion, MotionConfig, useReducedMotion } from "motion/react";
import type { ChapterKey, ClubFile, LeagueFile } from "../data/types";
import { href } from "../router";
import { CHAPTERS } from "../lib/chapters";
import { theLeague } from "../lib/format";
import { chapterId, type StoryCtx } from "./Chapter";
import { Ch1Home } from "./chapters/Ch1Home";
import { Ch2Crowds } from "./chapters/Ch2Crowds";
import { Ch3Cards } from "./chapters/Ch3Cards";
import { Ch4Rule } from "./chapters/Ch4Rule";
import { Ch5Goals } from "./chapters/Ch5Goals";
import { Ch6HalfTime } from "./chapters/Ch6HalfTime";
import { Ch7Shots } from "./chapters/Ch7Shots";
import { Ch8Corners } from "./chapters/Ch8Corners";
import { Ch9Seasons } from "./chapters/Ch9Seasons";
import { Ch10Model } from "./chapters/Ch10Model";
import { E1Elo } from "./extras/E1Elo";
import { E2HeadToHead } from "./extras/E2HeadToHead";
import { E3GoalMinutes } from "./extras/E3GoalMinutes";
import { E4SeasonRace } from "./extras/E4SeasonRace";
import { E5Records } from "./extras/E5Records";

function scrollToChapter(key: ChapterKey, smooth: boolean) {
  const el = document.getElementById(chapterId(key));
  if (!el) return;
  el.scrollIntoView({ behavior: smooth ? "smooth" : "auto", block: "start" });
  el.querySelector<HTMLElement>("h2")?.focus({ preventScroll: true });
}

/** The last chapter whose top has passed 45% of the viewport height (robust to jumps, unlike enter/leave events). */
function useCurrentChapter(): ChapterKey {
  const [current, setCurrent] = useState<ChapterKey>("ch1");
  useEffect(() => {
    let frame = 0;
    const measure = () => {
      frame = 0;
      const line = window.innerHeight * 0.45;
      let found: ChapterKey = "ch1";
      for (const c of CHAPTERS) {
        const el = document.getElementById(chapterId(c.key));
        if (el && el.getBoundingClientRect().top <= line) found = c.key;
      }
      setCurrent(found);
    };
    const onScroll = () => {
      if (!frame) frame = requestAnimationFrame(measure);
    };
    measure();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
    };
  }, []);
  return current;
}

function ChapterNav({ data, current }: { data: ClubFile; current: ChapterKey }) {
  const list = useRef<HTMLOListElement>(null);
  const reduce = useReducedMotion();

  // Keep the current chapter visible in the (horizontally scrolling) bar without scrolling the page.
  useEffect(() => {
    const ol = list.current;
    const a = ol?.querySelector<HTMLElement>(`[data-key="${current}"]`);
    if (!ol || !a) return;
    const left = a.offsetLeft - ol.clientWidth / 2 + a.offsetWidth / 2;
    ol.scrollTo({ left, behavior: reduce ? "auto" : "smooth" });
  }, [current, reduce]);

  return (
    <nav className="chapter-nav" aria-label="Chapters">
      <ol ref={list}>
        {CHAPTERS.map((c) => {
          const status = data[c.key].status;
          const to = href.chapter(data.league.slug, data.club.slug, c.key);
          return (
            <li key={c.key}>
              <a
                href={to}
                data-key={c.key}
                className={`cn cn--${status}${c.key.startsWith("e") ? " cn--extra" : ""}`}
                aria-current={c.key === current ? "location" : undefined}
                title={`${c.label}. ${c.title}${status === "not_available" ? " (not available)" : status === "small_sample" ? " (small sample)" : ""}`}
                onClick={(e) => {
                  // Same link again: the hash won't change, so scroll ourselves.
                  if (window.location.hash === to) {
                    e.preventDefault();
                    scrollToChapter(c.key, !reduce);
                  }
                }}
              >
                <span className="cn__n">{c.label}</span>
                <span className="cn__t">{c.short}</span>
              </a>
            </li>
          );
        })}
      </ol>
    </nav>
  );
}

/** Chapters 1–10 as one scrolling story, then the extras E1–E5. */
export function Story({ data, league, chapter }: { data: ClubFile; league: LeagueFile | null; chapter?: ChapterKey }) {
  const reduce = useReducedMotion();
  const current = useCurrentChapter();
  const first = useRef(true);

  const ctx: StoryCtx = useMemo(() => {
    const names = new Map((league?.clubs ?? []).map((c) => [c.fd_name, c.name]));
    names.set(data.club.fd_name, data.club.name);
    const clubs = new Map((league?.clubs ?? []).map((c) => [c.fd_name, c]));
    return {
      club: data.club,
      leagueName: data.league.name,
      theLeague: theLeague(data.league.name),
      league,
      nameOf: (fd: string) => names.get(fd) ?? fd,
      clubOf: (fd: string) => clubs.get(fd),
    };
  }, [data, league]);

  // Deep links (#/league/club/ch4): jump on arrival, scroll smoothly when the chapter changes on the page.
  // Deferred a frame so it runs after App's scroll-to-top for a new page.
  useEffect(() => {
    if (!chapter) return;
    const smooth = !first.current && !reduce;
    first.current = false;
    const id = requestAnimationFrame(() => scrollToChapter(chapter, smooth));
    return () => cancelAnimationFrame(id);
  }, [chapter, reduce]);

  return (
    <LazyMotion features={domAnimation} strict>
      <MotionConfig reducedMotion="user" transition={reduce ? { duration: 0 } : { duration: 0.75, ease: [0.22, 1, 0.36, 1] }}>
        <ChapterNav data={data} current={current} />
        <div className="story">
          <Ch1Home ch={data.ch1} ctx={ctx} />
          <Ch2Crowds ch={data.ch2} ctx={ctx} />
          <Ch3Cards ch={data.ch3} ctx={ctx} />
          <Ch4Rule ch={data.ch4} ctx={ctx} />
          <Ch5Goals ch={data.ch5} ctx={ctx} />
          <Ch6HalfTime ch={data.ch6} ctx={ctx} />
          <Ch7Shots ch={data.ch7} ctx={ctx} />
          <Ch8Corners ch={data.ch8} ctx={ctx} />
          <Ch9Seasons ch={data.ch9} ctx={ctx} />
          <Ch10Model ch={data.ch10} ctx={ctx} />
          <div className="story-part">
            <h2 className="story-part__h">Extras</h2>
            <p className="muted">Ratings, opponents, goal minutes, season races and records.</p>
          </div>
          <E1Elo ch={data.e1} ctx={ctx} />
          <E2HeadToHead ch={data.e2} ctx={ctx} leagueSlug={data.league.slug} />
          <E3GoalMinutes ch={data.e3} ctx={ctx} />
          <E4SeasonRace ch={data.e4} ctx={ctx} table={data.ch9.status === "not_available" ? [] : data.ch9.by_season} />
          <E5Records ch={data.e5} ctx={ctx} />
        </div>
      </MotionConfig>
    </LazyMotion>
  );
}
