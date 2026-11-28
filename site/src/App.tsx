import { lazy, Suspense, useEffect, useRef } from "react";
import { routeKey, useRoute, type Route } from "./router";
import { Footer, Header, Page } from "./components/Layout";
import { NotFound } from "./components/States";
import { ErrorBoundary } from "./components/ErrorBoundary";
import { LeaguePicker } from "./pages/LeaguePicker";
import { ClubPicker } from "./pages/ClubPicker";
import { ClubPage } from "./pages/ClubPage";
import { Loading, Skeleton } from "./components/States";

// The comparison page shares the chart code with the club story, so it loads as its own chunk too.
const ComparePage = lazy(() => import("./compare/ComparePage"));
// The animated home page (anime.js scenes) is its own chunk; the plain league picker shows while it loads.
const HomePage = lazy(() => import("./home/HomePage"));

function View({ route }: { route: Route }) {
  switch (route.name) {
    case "home":
      return (
        <Suspense fallback={<LeaguePicker />}>
          <HomePage />
        </Suspense>
      );
    case "league":
      return <ClubPicker league={route.league} />;
    case "club":
      return <ClubPage league={route.league} club={route.club} chapter={route.chapter} />;
    case "compare":
      return (
        <Suspense
          fallback={
            <Page>
              <Loading what="the comparison page">
                <Skeleton lines={3} className="skeleton--title" />
              </Loading>
            </Page>
          }
        >
          <ComparePage a={route.a} b={route.b} />
        </Suspense>
      );
    case "not_found":
      return (
        <Page>
          <NotFound title="This page doesn’t exist">
            <p>
              Addresses look like <code>#/premier-league/arsenal</code>.
            </p>
          </NotFound>
        </Page>
      );
  }
}

export function App() {
  const route = useRoute();
  const key = routeKey(route);
  const main = useRef<HTMLElement>(null);
  const prevKey = useRef(key);

  // On navigation: back to the top, and move focus to the new page for keyboard and screen-reader users.
  useEffect(() => {
    if (prevKey.current === key) return;
    prevKey.current = key;
    window.scrollTo({ top: 0 });
    main.current?.focus({ preventScroll: true });
  }, [key]);

  // Generic title per route; pages replace it once their data has loaded, NotFound with "Not found".
  useEffect(() => {
    document.title =
      route.name === "home" ? "Football analytics · Home advantage across 11 leagues" : "Football analytics";
  }, [key, route.name]);

  return (
    <>
      <a className="skip-link" href="#main" onClick={(e) => (e.preventDefault(), main.current?.focus())}>
        Skip to content
      </a>
      <Header />
      <main id="main" ref={main} tabIndex={-1}>
        <ErrorBoundary key={key}>
          <View route={route} />
        </ErrorBoundary>
      </main>
      <Footer />
    </>
  );
}
