# Data sources and attribution

## 1. Football-Data.co.uk — primary source

- **What:** Premier League (`E0`) results, half-time scores, match statistics, referees and betting odds.
- **Files:** `https://www.football-data.co.uk/mmz4281/{season}/E0.csv`, e.g. `2526` = 2025/26.
- **Seasons used:** 1993/94 – 2026/27.
- **Field key:** https://www.football-data.co.uk/notes.txt
- **Licence:** none stated. The site says its data is free; its disclaimer covers accuracy and betting liability only.
  - Because redistribution rights aren't stated, **raw and processed match files are not committed to Git** (`data/` is git-ignored).
  - Anyone can rebuild them with `python run_pipeline.py`.
- **Attribution line** (use on every chart and page): *Data: Football-Data.co.uk*

## 2. openfootball — cross-check source

- **What:** fixtures and full/half-time scores, used to independently verify Football-Data results.
- **Files:** `https://raw.githubusercontent.com/openfootball/football.json/master/{YYYY-YY}/en.1.json`
- **Seasons used:** 2010/11 – 2026/27 (the range `football.json` covers).
- **Licence:** CC0 1.0 (public domain). Attribution isn't required but is given anyway.
- **Attribution line:** *Cross-check: openfootball (CC0)*

## 3. Wikipedia / Wikimedia Commons — club crests and league logos (site images only)

Images, not data: the site shows each club's crest and each league's logo, taken from the lead image of its English
Wikipedia article by `tools/fetch_logos.py` (406 of 407 clubs; FC Felgueiras has no usable image and keeps the
site's generated badge; all 11 leagues). Most are non-free on Wikipedia (327 crests, 7 league logos), which hosts them
under its own fair-use rules; that does not licence reuse, so they are shown here only to identify the club or league,
as trademarks of their owners. The rest are public domain or CC BY-SA (5 crests; author and licence link recorded).
Every file's article, file page, licence and author is in `site/public/crests/SOURCES.json`; every club, matched or
not, is in `reports/logos.md`.

## 4. Wikimedia Commons — match-ball photos and maker logos (home page images only)

Three photos of match balls (Adidas Tango, Nike Merlin, Adidas Al Rihla), CC BY-SA 2.0 / 4.0, cut out from their
backgrounds by `tools/fetch_balls.py`; each is credited (author and licence) under the ball and, with links, in the
footer, and listed in `site/public/balls/SOURCES.json`. The Nike and Adidas logos are public-domain files on Commons but
trademarks of their owners, shown only to identify each ball's maker.

## Freshness: historical, refreshed, and *not* live

| Data | Status | How it updates |
|---|---|---|
| Completed seasons | Cached historical | Downloaded once; SHA-256 recorded in `data/raw/manifest.json` |
| 2026/27 | Refreshed historical | Re-downloaded on every pipeline run |
| Live scores | Out of scope | Neither source is live |

- Football-Data's own "Last updated" date is read from its England page on each run and printed in `reports/validation_report.md`.
- openfootball usually lags behind Football-Data. Check XS-06 lists matches that openfootball hasn't scored yet.

## Known source issues (found by the validation pipeline)

| Issue | Where | Handling |
|---|---|---|
| Rows with more fields than the header (all extra fields empty) | 2003/04, 2004/05 (45 rows each) | Empty extras trimmed. `pandas.read_csv` would silently drop these 90 matches |
| Blank column names in the header | 1993/94 – 2002/03 | Values checked to be empty, then ignored |
| UTF-8 BOM / Latin-1 encoding | BOM in 2021/22+ (not every season); Latin-1 in 2004/05 | Detected per file |
| Non-breaking spaces in referee names | 2004/05 | Normalised and listed (FD-06) |
| Two date formats | dd/mm/yyyy in 2002/03, 2015/16, 2017/18+; dd/mm/yy otherwise | Each value parsed by its own pattern |
| Shots on target > shots | 3 rows (2000/01 ×2, 2021/22 ×1) | **Unresolved.** Kept and flagged FD-16; leave out of shot analyses only |
| openfootball 0-0 stored as a bare list `[0, 0]` | 2025/26 (27), 2026/27 (5 so far) | Normalised; verified to equal FD 0-0 results (XS-04) |
| openfootball dates one year early | 66 July-2020 matches of 2019/20 | Football-Data dates used; flagged in OF-05 / XS-05 |

The counts above are from the run documented in `reports/validation_report.md`. Re-run the pipeline to refresh them.

## What the dashboard publishes (Milestone 3 policy, enforced by `footy/site_data.validate_bundle`)

- **Aggregates only.** The finest grain is team × season (× home/away). No match-level Football-Data rows are published, because no redistribution licence is stated.
- **Referee names are omitted** from referee-level data and IDs are shuffled. Match counts are public, so this isn't strong anonymity; the point is not to label individuals, because a funnel-plot outlier is not evidence of bias.
- **Freshness:** every bundle carries Football-Data's "last updated" date and the label "Refreshed historical data (updated weekly), not live scores".
- **Upcoming-fixture predictions** use openfootball's CC0 fixture list (dates may change). They are labelled model estimates, not betting advice.

---

# Portfolio site: 11 leagues (Milestone 4)

The college notebook uses the Premier League only. The portfolio site adds ten more leagues from the same two free sources.
Validation: `python run_leagues.py` → `reports/multi_league_validation.md` (re-run it to refresh every number below).

| Code | League | Football-Data file | openfootball file |
|---|---|---|---|
| E0 | Premier League | `E0.csv` | `en.1.json` |
| E1 | Championship | `E1.csv` | `en.2.json` |
| E2 | League One | `E2.csv` | `en.3.json` |
| E3 | League Two | `E3.csv` | `en.4.json` |
| SC0 | Scottish Premiership | `SC0.csv` | `sco.1.json` |
| D1 | Bundesliga | `D1.csv` | `de.1.json` |
| SP1 | La Liga | `SP1.csv` | `es.1.json` |
| I1 | Serie A | `I1.csv` | `it.1.json` |
| F1 | Ligue 1 | `F1.csv` | `fr.1.json` |
| N1 | Eredivisie | `N1.csv` | `nl.1.json` |
| P1 | Primeira Liga | `P1.csv` | `pt.1.json` |

## What each league can support

- **Referee data** is complete only for the four English divisions and Scotland (from 2000/01). Germany has two seasons (2000/01–2001/02) and Italy two (2005/06–2006/07). The referee chapter is therefore shown for England and Scotland only.
- **Shots, corners, fouls, cards** start in 2000/01 (England, Scotland), 2005/06–2007/08 (Spain, Italy, France) and 2017/18 (Netherlands, Portugal). Germany has no shots for 2002/03–2005/06.
- **2023/24 stoppage-time directive** chapter: English divisions only (Premier League and EFL both adopted it).
- **2019/20** was cancelled in France and the Netherlands, and curtailed in Scotland, League One and League Two. These seasons are kept and labelled; season-level comparisons skip them.

## Crowd periods by country

Labels are by match date. `limited` matches are left out of both the "closed" and the "crowds" groups.
Pilot or partial-crowd matchdays are labelled `limited` as a whole, so a few closed-door matches are dropped rather than misfiled.

| Country | Closed | Limited (excluded) | Sources |
|---|---|---|---|
| England | 1 Jun 2020 – 17 May 2021 | 18–31 May 2021 (≤10,000 home fans, final two rounds) | [NBC Sports](https://www.nbcsports.com/soccer/news/premier-league-fans-return-stadiums), [Premier League](https://premierleague.com/news/2141938) |
| Scotland | 1 Aug 2020 – 16 May 2021 | — (a few test events; see note) | [Wikipedia 2020–21 Scottish Premiership](https://www.wikiwand.com/en/articles/2020%E2%80%9321_Scottish_Premiership), [BBC](https://bbc.in/2FVYKNd) |
| Germany | 16 May – 27 Jun 2020; 2 Nov 2020 – 22 May 2021 | 18 Sep – 1 Nov 2020 (≤20% trial); 2021/22 (caps, later ghost games) | [theScore/AFP](https://www.thescore.com/news/2021808), [Borussia Mönchengladbach](https://www.borussia.de/en/news/news/2020-09-16-borussia-prepare-for-fans-return-to-stadium) |
| Spain | 11 Jun – 19 Jul 2020; 12 Sep 2020 – 14 May 2021 | 15–23 May 2021 (≤30%, ≤5,000); 2021/22 (40% start) | [LaLiga](https://www.laliga.com/en-GB/news/laliga-hopes-that-the-return-of-supporters-to-stadiums-becomes-more-flexible-as-soon-as-possible), [The Stadium Business](https://www.thestadiumbusiness.com/2021/08/05/fans-to-return-across-laliga-as-40-capacity-limit-set) |
| Italy | 20 Jun – 2 Aug 2020; 26 Oct 2020 – 23 May 2021 | 19 Sep – 25 Oct 2020 (≤1,000); 2021/22 caps | [Inside World Football](https://www.insideworldfootball.com/2020/09/21/coronavirus-rules-relaxed-allow-1000-fans-serie-matches/), [AP via Fox Sports](https://www.foxsports.com/articles/soccer/italy-going-back-to-games-with-no-fans-due-to-virus-cases) |
| France | 30 Oct 2020 – 15 May 2021 | 21 Aug – 29 Oct 2020 (≤5,000, local closures); 16–23 May 2021; 2021/22 | [theScore/AFP](https://www.thescore.com/fra_fed/news/2001141), [coliseum](https://www.coliseum-online.com/lfp-seeks-damages-over-fans-limit/amp/) |
| Netherlands | 29 Sep 2020 – 22 Apr 2021 | 12–28 Sep 2020 (about one-third capacity); 23 Apr – 16 May 2021; 2021/22 | [DutchNews (Jun 2020)](https://www.dutchnews.nl/2020/06/dutch-fa-says-new-football-season-will-start-on-september-12), [DutchNews (Sep 2020)](https://www.dutchnews.nl/news/2020/09/new-coronavirus-measures-no-fans-at-matches-bars-to-shut-at-10pm) |
| Portugal | 3 Jun – 26 Jul 2020; 18 Sep 2020 – 19 May 2021 except the two pilot matchdays | 3 Oct 2020 and 23–25 Oct 2020 (Santa Clara home games with ~1,000 fans); 2021/22 (33% start) | [Renascença](https://rr.pt/2020/09/29/futebol-nacional/santa-clara-confirma-publico-nas-bancadas-contra-o-gil-vicente/noticia/208994/), [The Portugal News](https://www.theportugalnews.com/news/public-presence-confirmed-at-santa-clara-sporting/56344), [Wikipedia 2020–21 Primeira Liga](https://en.wikipedia.org/wiki/2020%E2%80%9321_Primeira_Liga) |

Notes:
- England's Dec 2020 tier-2 matches (≤2,000 fans) stay in "closed" in the main analysis and are tested separately (`dec2020` sensitivity), as in the notebook.
- Scotland held small test events at a couple of grounds in autumn 2020; the season is labelled closed as a whole. This is the coarsest window in the table.
- The 2021/22 seasons outside England are labelled `limited` as a whole because restrictions changed often and differed by region.

## Known source issues across the 11 leagues

| Issue | Where | Handling |
|---|---|---|
| openfootball wrong for a block of results | League One (95) and League Two (98) 2025/26, Nov 2025 – Apr 2026 | Football-Data kept. Four spot checks against match reports all agreed with Football-Data |
| openfootball includes play-off ties | Championship (25 matches) | Left out of the cross-check |
| Awarded results | Verona–Roma 2020/21 (FD 0-0 on the pitch), Bastia–Lyon 2016/17 (FD 0-3 awarded) | Football-Data kept; listed |
| Football-Data score wrong | League One 2012/13 Portsmouth–Shrewsbury (FD 2-1, actually 3-1) | Corrected in `footy/corrections.py` with three sources; flagged `corrected` |
| A Portugal file holding Spanish data | `P1_9394.csv` contains La Liga 1993/94 (`Div = SP1`, 380 rows) | Set aside (check L-13); Primeira Liga starts in 1994/95 |
| Same club under two spellings | e.g. `Roda JC`/`Roda`, `Sparta`/`Sparta Rotterdam`, `Villareal`/`Villarreal` (8 pairs, `footy/corrections.TEAM_ALIASES`) | Merged to the later spelling (check L-12). Similar names that are different clubs are kept apart (VfB vs RB Leipzig, Reggiana vs Reggina, AC vs Gazélec Ajaccio, CD Aves vs AVS) |
| Short rows cutting betting-odds columns | 2001/02–2003/04 files in several leagues | Only odds affected; analysis columns intact (L-02 INFO) |
| Odds-like values in unnamed columns | Primeira Liga 2003/04 line 181; League Two 2025/26 line 416 | Kept in `_unnamed_fields`; core fields checked |
| Shots on target > shots | E1 6, E2 3, E3 2, I1 1 rows (plus the 3 EPL rows) | Kept, flagged; left out of shot analyses only |

## What the site publishes for match-level extras (E4, E5)

The "biggest wins / runs" and "season race" chapters need individual results. They use only **openfootball (CC0)** results that **agree with Football-Data**, from 2010/11 on. Disagreeing results are not shown. Before 2010/11 those chapters say the data is not available.
