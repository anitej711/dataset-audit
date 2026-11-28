import type { ReactNode } from "react";
import type { ChapterKey, ClubFile, LeagueFile, Status } from "../data/types";
import { chapterMeta } from "../lib/chapters";
import { ErrorBoundary } from "../components/ErrorBoundary";
import { StatusChip } from "../components/States";
import { Words } from "../anim/react";
import { Term } from "./Term";

/** What every chapter needs to know about the page it is on. */
export interface StoryCtx {
  club: ClubFile["club"];
  leagueName: string;
  /** "the Premier League" / "La Liga" */
  theLeague: string;
  /** Optional league file: grey clouds and display names. Chapters must work without it. */
  league: LeagueFile | null;
  /** Football-Data name → display name (falls back to the input). */
  nameOf: (fd: string) => string;
  /** Football-Data name → the club in this league (colours, slug), when the league file is loaded. */
  clubOf: (fd: string) => LeagueFile["clubs"][number] | undefined;
}

export const chapterId = (key: ChapterKey) => `chapter-${key}`;

export function Chapter({
  id,
  status,
  reason,
  lede,
  headline,
  sample,
  foot,
  children,
}: {
  id: ChapterKey;
  status: Status;
  reason?: string;
  lede: ReactNode;
  /** Plain-language chapters: a plain question as the headline (revealed word by word); `lede` becomes its intro. */
  headline?: string;
  /** Why this chapter is flagged as a small sample (shown only when it is). */
  sample?: ReactNode;
  foot?: ReactNode;
  children?: ReactNode;
}) {
  const meta = chapterMeta(id);
  return (
    <section className={`chapter chapter--${status}`} id={chapterId(id)} aria-labelledby={`${id}-h`}>
      <header className="chapter__head">
        <p className="chapter__n">
          {id.startsWith("e") ? "Extra" : "Chapter"} {meta.label}
          {headline && <span className="chapter__formal"> · {meta.title}</span>}
          {status !== "ok" &&
            (headline && status === "small_sample" ? (
              <Term k="few-games" className="chip chip--small_sample">
                Few games
              </Term>
            ) : (
              <StatusChip status={status} />
            ))}
        </p>
        <h2 id={`${id}-h`} className={`chapter__title${headline ? " chapter__title--plain" : ""}`} tabIndex={-1}>
          {headline ? <Words text={headline} /> : meta.title}
        </h2>
        <p className="chapter__lede">{lede}</p>
      </header>
      {status === "not_available" ? (
        <div className="card chapter__na">
          <p>
            <strong>Not available for this club.</strong> {reason ?? "There is no data for this chapter."}
          </p>
        </div>
      ) : (
        <>
          {status === "small_sample" && sample && (
            <div className="notice notice--warn chapter__sample" role="note">
              <strong>{headline ? "Careful:" : "Small sample."}</strong> {sample}
            </div>
          )}
          <ErrorBoundary
            fallback={(e) => (
              <div className="card state state--error chapter__na" role="alert">
                <p>
                  <strong>This chapter couldn’t be drawn.</strong> The rest of the page is unaffected.
                </p>
                <p className="muted small">
                  <code>{e.message}</code>
                </p>
              </div>
            )}
          >
            {children}
          </ErrorBoundary>
          {foot && <p className="chapter__foot">{foot}</p>}
        </>
      )}
    </section>
  );
}
