import { lazy } from "react";

/** The story (charts, Motion, D3, Scrollama) is its own chunk: league and club pickers don't download it. */
export const loadStory = () => import("./Story");
export const LazyStory = lazy(() => loadStory().then((m) => ({ default: m.Story })));
