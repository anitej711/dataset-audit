import { Component, type ReactNode } from "react";
import { href } from "../router";

/**
 * A render error shows a card instead of a blank page. Reset by changing `key`.
 * `fallback` replaces the page-level card (used per chapter, so one broken chart doesn't take the page down).
 */
export class ErrorBoundary extends Component<
  { children: ReactNode; fallback?: (error: Error) => ReactNode },
  { error: Error | null }
> {
  state = { error: null as Error | null };

  static getDerivedStateFromError(error: Error) {
    return { error };
  }

  componentDidCatch(error: Error) {
    console.error(this.props.fallback ? "Section failed to render:" : "Page failed to render:", error);
  }

  render() {
    if (!this.state.error) return this.props.children;
    if (this.props.fallback) return this.props.fallback(this.state.error);
    return (
      <div className="wrap page">
        <section className="card state state--error" role="alert">
          <h1 className="state__title">Something went wrong on this page</h1>
          <p>The page hit an unexpected error while drawing. The data files themselves are unchanged.</p>
          <p className="muted small">
            <code>{this.state.error.message}</code>
          </p>
          <div className="state__actions">
            <button type="button" className="btn btn--primary" onClick={() => window.location.reload()}>
              Reload
            </button>
            <a className="btn" href={href.home()}>
              All leagues
            </a>
          </div>
        </section>
      </div>
    );
  }
}
