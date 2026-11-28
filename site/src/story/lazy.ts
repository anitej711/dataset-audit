import { lazy } from "react";
import { loadAnim } from "../anim/env";

/** The story (charts, Motion, D3, Scrollama) is its own chunk: league and club pickers don't download it. */
export const loadStory = () => {
  void loadAnim().catch(() => undefined); // anime.js too, so chapter entrances never wait for it
  return import("./Story");
};
export const LazyStory = lazy(() => loadStory().then((m) => ({ default: m.Story })));
