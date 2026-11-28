# Portfolio site (Milestone 4)

Static React site that reads the precomputed JSON in `public/data/` (written by `python build_club_data.py`).
No backend, no live data: one JSON file is fetched per page.

```bash
npm install
npm run dev         # http://localhost:5173
npm test            # vitest (~2 min): renders every chapter, extra and comparison for all 585 clubs, colours, routes, wording
npm run build       # typecheck + production build → dist/ (relative paths: works on GitHub Pages or Vercel)
npm run preview     # serve dist/ locally
```

Stack: Vite 8, React 19, TypeScript 7, Vitest 5, Inter (self-hosted via Fontsource). The story adds D3 (`d3-scale`,
`d3-shape`: maths only, React draws the SVG), Motion (Framer Motion) for transitions and Scrollama for scroll steps.
The story is its own lazily loaded chunk, so the league and club pickers don't download it.

## Routes (hash routing)

| Route | Page | Data fetched |
|---|---|---|
| `#/` | League picker | `data/index.json` |
| `#/<league>` | Club picker (search; current-season clubs first, then former) | `data/<league>/league.json` |
| `#/<league>/<club>` | Club page: hero, then chapters 1–10 as a scroll story | `data/<league>/<club>.json` (+ `league.json` for grey clouds and display names) |
| `#/<league>/<club>/<chapter>` | Same page, scrolled to a chapter or extra (`ch1`…`ch10`, `e1`…`e5`) | nothing extra |
| `#/compare` · `#/compare/<league>/<club>` | Club comparison: choose the clubs | `index.json`, one `league.json` at a time |
| `#/compare/<league>/<club>/vs/<league>/<club>` | Two clubs side by side | the two club files |

Unknown leagues or clubs show a not-found card; failed downloads show an error card with Retry.

## The story (chapters 1–10)

- `src/story/Story.tsx`: chapter nav and the ten chapters. `src/story/chapters/Ch*.tsx`: one file per chapter; every
  sentence is generated from the club's JSON (club figures in the club colour, league figures in grey).
- `src/story/Scrolly.tsx`: sticky chart + scrolling steps (Scrollama). The chart redraws for the active step; the
  step text carries every number, so nothing is chart-only.
- `src/charts/`: slope, dot rows, stacked bars, season lines, mirrored histogram, matrix, model bars.
- Each chapter shows `small_sample` with a warning and `not_available` as a card with the reason from the data. A
  chapter that fails to draw shows an error card without taking the page down.
- `test/story-*.test.tsx` render every step of every club on the server at a desktop size, a phone size and without
  `league.json`, and fail on any crash or NaN/undefined in the output.

## Extras (E1–E5)

After chapter 10 on every club page: Elo history against the league median and top (E1), a sortable, searchable
head-to-head grid (E2), goal minutes for 2025/26 (E3, Premier League and Bundesliga only), the season race with a
season picker and per-match hover (E4) and records and runs (E5). E4 and E5 use openfootball results only where they
agree with Football-Data; seasons left out are listed under E4.

## Club comparison

`src/compare/`: `metrics.ts` defines the ~20 compared figures (hero, chapters 1–10, Elo when both clubs are in the same
league, longest unbeaten run). Each club is shown against its own league over its own seasons (grey marks). Two clubs
with similar colours: club B switches to its other kit colour or a stand-in (`pairAccents` in `src/lib/color.ts`,
checked for every pair of clubs in `test/pair.test.ts`).

## Home page

`src/home/`: a giant animated "Football analytics" title (letters drop in with an elastic bounce and hop when the
pointer passes; a ball drops onto the page and can be grabbed and thrown), then two scroll-linked scenes, then the
league picker. Scenes are anime.js timelines tied to scroll (`onScroll` with `sync`) on pinned stages:

1. **The pitch:** the markings draw themselves, the players arrive, and a passing move is played upfield along an SVG
   path into the net ("GOAL"), while captions count up the number of games, clubs and leagues.
2. **The crowd:** a stand of fans does a Mexican wave (grid stagger); scrolling empties the stadium for 2020/21, with
   the league-wide home edge then and normally, and fills it again.

Every number is computed in the browser from the league files (`summary.ts`, tested in `test/home.test.tsx`): games
in completed seasons, home and away points per game, the 2020/21 home edge, and whether 2020/21 really was the lowest
season. The league cards ripple in from the centre and tilt toward the pointer. The page is its own chunk (about
20 KB gzip plus anime.js); the plain league picker shows while it loads. With reduced motion it is an ordinary page:
the drawings appear finished and every caption is listed.

## Plain language and animation

- Every chapter and extra leads with a plain question as its headline. Each step shows one big number (it counts up)
  and one plain sentence; every precise figure (intervals, ratings, exact rates) sits in a collapsed
  "For the stats-minded" part under it. Terms that can't be avoided have a definition on hover, focus or tap
  (`src/story/Term.tsx`). Plain wording only rounds the number beside it (`src/story/plain.ts`, tested in
  `test/plain.test.ts`): "about half a point" is never more than 1/12 of a point off.
- Entrances use anime.js v4 (MIT): landing intro (wordmark, title words, league cards rippling from the centre),
  club tiles and badges, the hero (name letters, badge, count-ups), chapter headlines word by word, big numbers
  counting up, chart lines drawing themselves, dots and bars growing in, extras and comparison rows staggering in.
  Motion still runs the chart step transitions.
- anime.js lives in its own chunk (`src/anim/anim.ts`, ~16 KB gzip), loaded on demand (`src/anim/env.ts`); if it is
  slow or fails, everything shows its final state after 1.5 s. With `prefers-reduced-motion`, nothing is hidden or
  animated. Only opacity and transforms animate, and numbers reserve their width, so nothing shifts.

## Accessibility and performance

- axe-core finds no violations on the main pages (run in the dev server: load `/node_modules/axe-core/axe.min.js`
  in the console and call `axe.run()`). Step cards keep full text contrast; every chart has a text summary, and
  numbers that only appear in a chart are in a "The numbers behind the chart" table under it.
- Hover details on charts also open on tap. Charts respect `prefers-reduced-motion` (transitions off).
- Pages fit a 320 px-wide screen without sideways scrolling.
- Payloads: main JS 83 KB gzip; anime.js 16 KB (on demand); a club page adds its JSON (~6–14 KB gzip), its league file
  (~10 KB) and, once, the story code (~80 KB). Opening a club renders the whole story in one ~0.1 s task on a desktop.

## Deploy

GitHub Pages via `.github/workflows/deploy-site.yml` at the repository root: every push to `main` runs `npm ci`,
`npm test` and `npm run build` in `site/` and publishes `site/dist`. Relative asset paths (`base: "./"`) and hash
routing mean it works at any sub-path with no server rewrites.

## Club colours

`src/lib/color.ts` turns the kit colours into a text-safe accent:

1. Use the primary colour if it has a hue; otherwise the secondary if that has one; if both are black/white/grey, a near-white neutral.
2. Lighten it (same hue) until text in it is at least 4.5:1 against every dark surface.

The league average is always grey (`--league`). `test/data.test.ts` checks every club in the data.

## Badges and crests

Every club gets an original generated shield (kit colours + monogram from the JSON); no real crests are bundled.

To use a real crest for a club, add `public/crests/<club-slug>.svg` (or `.png`). The build picks it up automatically
(`virtual:crests` in `vite.config.ts`; SVG wins over PNG) and the generated shield is used for every club without one.
Only add crest files you have the rights to publish.
