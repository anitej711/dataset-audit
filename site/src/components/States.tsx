import { useEffect, type ReactNode } from "react";
import type { DataError } from "../data/api";
import { href } from "../router";
import type { Status } from "../data/types";
import { STATUS_LABEL } from "../lib/chapters";

export function Skeleton({ lines = 3, className = "" }: { lines?: number; className?: string }) {
  return (
    <div className={`skeleton ${className}`} aria-hidden="true">
      {Array.from({ length: lines }, (_, i) => (
        <span key={i} className="skeleton__line" style={{ width: `${92 - ((i * 23) % 40)}%` }} />
      ))}
    </div>
  );
}

/** Announces loading to assistive tech while the visual skeleton shows. */
export function Loading({ what, children }: { what: string; children: ReactNode }) {
  return (
    <div aria-busy="true">
      <p className="sr-only" role="status">
        Loading {what}…
      </p>
      {children}
    </div>
  );
}

export function ErrorCard({ error, onRetry, what }: { error: DataError; onRetry: () => void; what: string }) {
  return (
    <section className="card state state--error" role="alert">
      <h2 className="state__title">Couldn’t load {what}</h2>
      <p>{error.message}</p>
      <p className="muted small">
        File: <code>data/{error.path}</code>
      </p>
      <div className="state__actions">
        <button type="button" className="btn btn--primary" onClick={onRetry}>
          Try again
        </button>
        <a className="btn" href={href.home()}>
          All leagues
        </a>
      </div>
    </section>
  );
}

export function NotFound({ title, children, back }: { title: string; children?: ReactNode; back?: ReactNode }) {
  useEffect(() => {
    document.title = "Not found · Football analytics";
  }, []);
  return (
    <section className="card state">
      <p className="eyebrow">Not found</p>
      <h1 className="state__title" tabIndex={-1} data-autofocus>
        {title}
      </h1>
      {children}
      <div className="state__actions">
        {back}
        <a className="btn" href={href.home()}>
          All leagues
        </a>
      </div>
    </section>
  );
}

export function StatusChip({ status }: { status: Status }) {
  return <span className={`chip chip--${status}`}>{STATUS_LABEL[status]}</span>;
}
