# Crowds, Referees and Rules

**An Exploratory Analysis of Home Advantage in the English Premier League**

> **Status:** Milestones 1–4: validation pipeline, college notebook, shared logic + tests, and the portfolio website.

## Website

**https://anitej711.github.io/dataset-audit/**: home advantage club by club across 11 leagues (585 clubs). Pick a
league and a club for a scrolling story of chapters 1–10 against the league average, plus extras (Elo, head-to-head,
goal minutes, season race, records), or compare any two clubs. Static React site built from the precomputed JSON in
`site/public/data/` (aggregates only; refreshed historical data, not live scores).

```bash
cd site && npm install && npm run dev     # http://localhost:5173
npm test                                  # every chapter of every club rendered and checked
npm run build                             # → site/dist
```

Every push to `main` runs the tests, builds `site/` and publishes it to GitHub Pages
(`.github/workflows/deploy-site.yml`). Details: [`site/README.md`](site/README.md).

## College notebook (Milestone 2)

`notebook/crowds_referees_rules.ipynb` is self-contained: it downloads its own data, validates it, runs analyses A1–A10, and writes 13 figures + 23 tables to `outputs/` (zipped as `outputs.zip`).

**Run in Colab:** upload the `.ipynb` to https://colab.research.google.com → *Runtime → Run all*. No other files are needed.

**Edit the notebook:** change the readable sources in `notebook/src/part*.py`, then rebuild:
```bash
pip install jupytext nbclient ipykernel matplotlib scipy statsmodels scikit-learn
python notebook/build_notebook.py                        # rebuild .ipynb
python notebook/build_notebook.py --execute /tmp/run     # rebuild and run top to bottom
```

## Shared analysis package (Milestone 3)

The notebook's logic also lives in `footy/` as plain, tested functions. The notebook stays self-contained for Colab; parity tests prove the two agree.

```bash
python run_pipeline.py        # 1. download + validate raw data
python build_site_data.py     # 2. analyses + model → build/site_data/*.json (validated; nothing written if invalid)
python -m pytest -q           # 3. 87 tests (66 offline unit tests + 21 that need the downloaded data)
```

| Module | Contents |
|---|---|
| `footy/prepare.py` | Raw files → analysis table: derived fields, crowd periods, FD-16 flag, referee names |
| `footy/stats.py` | Bootstrap CIs (explicit seeded RNG), Wilson intervals |
| `footy/analyses.py` | A1–A9 as functions returning the notebook's tables (`tab03`…`tab18`) |
| `footy/model.py` | A10: Elo, rolling form, walk-forward evaluation, upcoming-fixture predictions; leakage guarded by assertions |
| `footy/site_data.py` | Dashboard JSON builder + validator (publication rules enforced) |

**Dashboard data (`build/site_data/`):** `meta.json` (sources, freshness, data-quality checks), `seasons.json`, `teams.json` (team × season with home/away splits), `analyses.json`, `model.json`. **Aggregates only:** no match-level Football-Data rows, and no referee names.

## Portfolio site data: 11 leagues (Milestone 4)

```bash
python run_leagues.py          # download/cache 11 leagues, validate, write reports/multi_league_validation.md
python build_club_data.py      # one story JSON per club per league → site/public/data/
```

| Module | What it does |
|---|---|
| `footy/leagues.py` | League registry and researched crowd windows per country |
| `footy/multi.py` | Download, parse and validate any league (checks L-01 … L-13) |
| `footy/corrections.py` | The one confirmed score correction, same-club spelling merges, and the spot-check log |
| `footy/multi_report.py` | Multi-league validation report |
| `footy/clubs.py` | Display names and kit colours for every club (approximate; used as accents) |
| `footy/club_data.py` | Chapters 1–10 and extras E1–E5 for each club, each with a status: ok / small_sample / not_available |

## Setup

```bash
git clone https://github.com/anitej711/dataset-audit.git
cd dataset-audit
python -m venv .venv && source .venv/bin/activate      # Windows: .venv\Scripts\activate
pip install -r requirements.txt
```

## Run

```bash
python run_pipeline.py             # download (cached) → parse → validate → report
pytest -q                          # offline tests for every parsing rule
python run_pipeline.py --refresh-all   # force re-download of every file
python run_pipeline.py --strict        # exit code 1 if any check FAILs (for CI)
```

### In Google Colab

```python
!git clone https://github.com/anitej711/dataset-audit.git
%cd dataset-audit
!pip install -q -r requirements.txt
!python run_pipeline.py && python -m pytest -q
```

## Output

| Path | In Git? | What it is |
|---|---|---|
| `reports/validation_report.md` | yes | Every check with its status, per-season table, cross-source table, unresolved rows, provenance |
| `reports/validation_results.json` | yes | Same, machine-readable, with every example row |
| `data/raw/` + `manifest.json` | no | Raw downloads, plus URL, time, size and SHA-256 for each file |
| `data/processed/fd_matches.csv` | no | All Football-Data records, with a `qc_flags` column |
| `data/processed/of_matches.csv` | no | openfootball fixtures, normalised |
| `data/processed/cross_source.csv` | no | Match-by-match comparison of the two sources |

## Project layout

```
football-analytics/
├── notebook/
│   ├── crowds_referees_rules.ipynb   # college deliverable (executed)
│   ├── build_notebook.py            # src/*.py → .ipynb (+ optional execute)
│   └── src/part1–4_*.py             # readable notebook source
├── build_site_data.py       # dashboard JSON (M3)
├── run_pipeline.py          # entry point
├── footy/
│   ├── config.py            # seasons, URLs, columns, expectations
│   ├── download.py          # fetch + cache + manifest
│   ├── football_data.py     # robust CSV parser (malformed rows, encodings, dates)
│   ├── openfootball.py      # JSON parser (all score shapes)
│   ├── teams.py             # explicit team-name mapping
│   ├── checks.py            # validation checks
│   └── report.py            # Markdown + JSON report
├── tests/test_parsers.py
├── reports/                 # committed validation report
├── site/                    # portfolio website (Vite + React), see site/README.md
│   └── public/data/         # per-club story JSON (aggregates, built by build_club_data.py)
├── DATA_SOURCES.md          # attribution, licences, known source issues
└── data/                    # raw downloads, git-ignored
```

## Rules the pipeline follows

- **No record is silently dropped or invented.** Rows that fail a check are kept and flagged in `qc_flags`.
- **Football-Data is the primary source; openfootball is only for cross-checking.** Disagreements are listed, not overwritten.
- **Data attribution:** Football-Data.co.uk; cross-check: openfootball (CC0). See `DATA_SOURCES.md`.
