# Milestone 1 — Data Validation Report

_Generated 2026-10-29 16:56 UTC by `python run_pipeline.py`. Re-running regenerates this file._

## Summary

**20 PASS · 7 INFO · 2 WARN · 1 FAIL** (30 checks)

- Football-Data records: **12784** across 34 seasons (1993/94–2026/27); rows carrying a QC flag: **3** (kept, not removed).
- Football-Data site 'Last updated': **29/10/26** (checked 2026-10-29T16:56:17Z).
- 2026/27 is in progress: it is re-downloaded on every run and is **refreshed historical data, not live data**.

Status key: PASS = checked, nothing wrong · INFO = known source quirk, handled, nothing lost · WARN = worth knowing, results unaffected · FAIL = rule broken or sources disagree; rows kept and listed below.

## Checks

| ID | Check | Status | Detail |
|---|---|---|---|
| FD-01 | Every season file obtained and parsed | ✅ PASS | 34/34 season files parsed. |
| FD-02 | No record discarded (records + blank lines = data lines) | ✅ PASS | 12784 records from 13481 data lines; 697 fully blank lines (all commas, no values) were not counted as matches. |
| FD-03 | Rows with fields beyond / outside the named header | ℹ️ INFO | Rows whose unnamed fields were all empty (trimmed safely, nothing lost): {'1993/94': 462, '1994/95': 462, '1995/96': 380, '1996/97': 380, '1997/98': 380, '1998/99': 380, '1999/00': 380, '2002/03': 380, '2003/04': 45, '2004/05': 45}. Rows with non-empty unnamed fields (kept in `_unnamed_fields`): 0 seasons. |
| FD-04 | Short rows: no named column cut off | ℹ️ INFO | Rows missing a named column: 0. Rows missing only unnamed trailing columns (nothing lost): {'1993/94': 79, '1994/95': 79}. |
| FD-05 | File encodings detected and decoded | ℹ️ INFO | utf-8 (29 files); latin-1 (1 files): ['2004/05']; utf-8-sig (4 files): ['2021/22', '2024/25', '2025/26', '2026/27']; utf-8 = all other seasons. |
| FD-06 | Text values with non-breaking or repeated spaces normalised | ℹ️ INFO | 9 values normalised (shown in examples). |
| FD-07 | Required columns present (core 1993+, half-time 1995+, stats 2000+) | ✅ PASS | 0 seasons missing a required column. Duplicate header names: none. |
| FD-08 | Dates parse and fall inside their season (1 Aug – 31 Jul) | ✅ PASS | 0 unparseable, 0 outside season window. dd/mm/yyyy seasons: ['2002/03', '2015/16', '2017/18', '2018/19', '2019/20', '2020/21', '2021/22', '2022/23', '2023/24', '2024/25', '2025/26', '2026/27']; all others dd/mm/yy; seasons mixing both: none. Each date is parsed by its own pattern. |
| FD-09 | Numeric columns contain only numbers | ✅ PASS | 0 non-numeric values. |
| FD-10 | Match count per season (462 for 22-team seasons, otherwise 380) | ✅ PASS | 33 complete seasons checked; current season 2026/27 has 80/380 played (partial by design). |
| FD-11 | Complete seasons: right number of teams, each plays n-1 home and n-1 away | ✅ PASS | 0 seasons unbalanced. |
| FD-12 | No duplicate fixtures, self-matches or wrong division codes | ✅ PASS | 0 duplicate-fixture rows, 0 self-matches, 0 rows not marked E0. |
| FD-13 | FTR matches full-time goals | ✅ PASS | 0 mismatches. |
| FD-14 | HTR matches half-time goals (1995/96+) | ✅ PASS | 0 mismatches. |
| FD-15 | Half-time goals ≤ full-time goals | ✅ PASS | 0 violations. |
| FD-16 | Counts non-negative; shots on target ≤ shots | ❌ FAIL | 0 rows with negative counts, 3 rows with SOT > shots. |
| FD-17 | No missing values in required columns | ✅ PASS | 0 missing values across 0 season/column pairs. Not imputed. |
| FD-18 | Team names are in the canonical list | ✅ PASS | 51 distinct names; unknown: none. |
| FD-19 | Optional columns available (not required) | ℹ️ INFO | Time: 2019/20 → 2026/27 (8 seasons); HxG: 2026/27 → 2026/27 (1 seasons); AxG: 2026/27 → 2026/27 (1 seasons); B365H: 2002/03 → 2026/27 (25 seasons); B365D: 2002/03 → 2026/27 (25 seasons); B365A: 2002/03 → 2026/27 (25 seasons); BbAvH: 2005/06 → 2018/19 (14 seasons); BbAvD: 2005/06 → 2018/19 (14 seasons); BbAvA: 2005/06 → 2018/19 (14 seasons); AvgH: 2019/20 → 2026/27 (8 seasons); AvgD: 2019/20 → 2026/27 (8 seasons); AvgA: 2019/20 → 2026/27 (8 seasons); AvgCH: 2019/20 → 2026/27 (8 seasons); AvgCD: 2019/20 → 2026/27 (8 seasons); AvgCA: 2019/20 → 2026/27 (8 seasons) |
| OF-01 | Every openfootball season obtained, 380 fixtures each | ✅ PASS | 17/17 files parsed. |
| OF-02 | Score representations normalised | ℹ️ INFO | Formats: {'dict_ft_ht': 5717, 'dict_ft_only': 381, 'unplayed': 330, 'bare_list': 32}. Bare-list scores by season: {'2025/26': 27, '2026/27': 5}; values seen: ['0-0']. |
| OF-03 | Every openfootball team name maps to a canonical name | ✅ PASS | 56 raw home names seen; unmapped: none. |
| OF-04 | No duplicate fixtures in openfootball | ✅ PASS | 0 duplicate rows. |
| OF-05 | openfootball dates parse and fall inside their season | ⚠️ WARN | 66 fixtures dated outside their season window, by season: {'2019/20': 66}. |
| XS-01 | Fixture coverage: every FD match found in openfootball | ✅ PASS | Seasons 2010/11–2026/27. Categories: {'FT_AGREE': 6130, 'OF_FUTURE_FIXTURE': 300, 'OF_RESULT_PENDING': 30}. |
| XS-02 | Full-time scores agree | ✅ PASS | 6130/6130 played matches agree (100.00%). |
| XS-03 | Half-time scores agree (where both sources have one) | ✅ PASS | 5717/5717 agree. 413 played matches have no openfootball half-time score. |
| XS-04 | openfootball bare-list scores correspond to FD 0-0 results | ✅ PASS | 32 bare-list matches compared; 0 are not 0-0 in FD. |
| XS-05 | Match dates agree | ⚠️ WARN | 66/6130 played matches have different dates (day differences seen: [-366]; seasons: {'2019/20': 66}). In 66 of them the openfootball date falls outside the season, in 0 the FD date does. FD dates are used; scores are unaffected. |
| XS-06 | Matches with an FD result but no openfootball score yet | ℹ️ INFO | 30 matches. By season: {'2026/27': 30}. Expected if openfootball updates later than Football-Data; anything outside the current season would need checking. |

## Per-season summary (Football-Data, Premier League)

| season | state | matches | expected | teams | encoding | empty unnamed fields trimmed | blank lines | rows flagged |
|---|---|---|---|---|---|---|---|---|
| 1993/94 | complete | 462 | 462 | 22 | utf-8 | 462 | 90 | 0 |
| 1994/95 | complete | 462 | 462 | 22 | utf-8 | 462 | 90 | 0 |
| 1995/96 | complete | 380 | 380 | 20 | utf-8 | 380 | 172 | 0 |
| 1996/97 | complete | 380 | 380 | 20 | utf-8 | 380 | 172 | 0 |
| 1997/98 | complete | 380 | 380 | 20 | utf-8 | 380 | 0 | 0 |
| 1998/99 | complete | 380 | 380 | 20 | utf-8 | 380 | 0 | 0 |
| 1999/00 | complete | 380 | 380 | 20 | utf-8 | 380 | 172 | 0 |
| 2000/01 | complete | 380 | 380 | 20 | utf-8 | 0 | 0 | 2 |
| 2001/02 | complete | 380 | 380 | 20 | utf-8 | 0 | 0 | 0 |
| 2002/03 | complete | 380 | 380 | 20 | utf-8 | 380 | 0 | 0 |
| 2003/04 | complete | 380 | 380 | 20 | utf-8 | 45 | 0 | 0 |
| 2004/05 | complete | 380 | 380 | 20 | latin-1 | 45 | 0 | 0 |
| 2005/06 | complete | 380 | 380 | 20 | utf-8 | 0 | 0 | 0 |
| 2006/07 | complete | 380 | 380 | 20 | utf-8 | 0 | 0 | 0 |
| 2007/08 | complete | 380 | 380 | 20 | utf-8 | 0 | 0 | 0 |
| 2008/09 | complete | 380 | 380 | 20 | utf-8 | 0 | 0 | 0 |
| 2009/10 | complete | 380 | 380 | 20 | utf-8 | 0 | 0 | 0 |
| 2010/11 | complete | 380 | 380 | 20 | utf-8 | 0 | 0 | 0 |
| 2011/12 | complete | 380 | 380 | 20 | utf-8 | 0 | 0 | 0 |
| 2012/13 | complete | 380 | 380 | 20 | utf-8 | 0 | 0 | 0 |
| 2013/14 | complete | 380 | 380 | 20 | utf-8 | 0 | 0 | 0 |
| 2014/15 | complete | 380 | 380 | 20 | utf-8 | 0 | 1 | 0 |
| 2015/16 | complete | 380 | 380 | 20 | utf-8 | 0 | 0 | 0 |
| 2016/17 | complete | 380 | 380 | 20 | utf-8 | 0 | 0 | 0 |
| 2017/18 | complete | 380 | 380 | 20 | utf-8 | 0 | 0 | 0 |
| 2018/19 | complete | 380 | 380 | 20 | utf-8 | 0 | 0 | 0 |
| 2019/20 | complete | 380 | 380 | 20 | utf-8 | 0 | 0 | 0 |
| 2020/21 | complete | 380 | 380 | 20 | utf-8 | 0 | 0 | 0 |
| 2021/22 | complete | 380 | 380 | 20 | utf-8-sig | 0 | 0 | 1 |
| 2022/23 | complete | 380 | 380 | 20 | utf-8 | 0 | 0 | 0 |
| 2023/24 | complete | 380 | 380 | 20 | utf-8 | 0 | 0 | 0 |
| 2024/25 | complete | 380 | 380 | 20 | utf-8-sig | 0 | 0 | 0 |
| 2025/26 | complete | 380 | 380 | 20 | utf-8-sig | 0 | 0 | 0 |
| 2026/27 | in progress | 80 | 380 | 20 | utf-8-sig | 0 | 0 | 0 |

## Cross-source agreement (Football-Data vs openfootball)

Matched on (season, home team, away team) after converting team names to the canonical list.

| season | compared | FT agree | FT mismatch | HT compared | HT mismatch | date differs | OF pending | unmatched |
|---|---|---|---|---|---|---|---|---|
| 2010/11 | 380 | 380 | 0 | 355 | 0 | 0 | 0 | 0 |
| 2011/12 | 380 | 380 | 0 | 353 | 0 | 0 | 0 | 0 |
| 2012/13 | 380 | 380 | 0 | 345 | 0 | 0 | 0 | 0 |
| 2013/14 | 380 | 380 | 0 | 353 | 0 | 0 | 0 | 0 |
| 2014/15 | 380 | 380 | 0 | 349 | 0 | 0 | 0 | 0 |
| 2015/16 | 380 | 380 | 0 | 348 | 0 | 0 | 0 | 0 |
| 2016/17 | 380 | 380 | 0 | 353 | 0 | 0 | 0 | 0 |
| 2017/18 | 380 | 380 | 0 | 348 | 0 | 0 | 0 | 0 |
| 2018/19 | 380 | 380 | 0 | 358 | 0 | 0 | 0 | 0 |
| 2019/20 | 380 | 380 | 0 | 359 | 0 | 66 | 0 | 0 |
| 2020/21 | 380 | 380 | 0 | 350 | 0 | 0 | 0 | 0 |
| 2021/22 | 380 | 380 | 0 | 358 | 0 | 0 | 0 | 0 |
| 2022/23 | 380 | 380 | 0 | 357 | 0 | 0 | 0 | 0 |
| 2023/24 | 380 | 380 | 0 | 369 | 0 | 0 | 0 | 0 |
| 2024/25 | 380 | 380 | 0 | 364 | 0 | 0 | 0 | 0 |
| 2025/26 | 380 | 380 | 0 | 353 | 0 | 0 | 0 | 0 |
| 2026/27 | 50 | 50 | 0 | 45 | 0 | 0 | 30 | 0 |

## Unresolved discrepancies and flagged rows

### FD-16 — Counts non-negative; shots on target ≤ shots (FAIL)

| season | source_line | date_raw | HomeTeam | AwayTeam | HS | HST | AS | AST |
|---|---|---|---|---|---|---|---|---|
| 2000/01 | 82 | 14/10/00 | Coventry | Tottenham | 0 | 5 | 4 | 5 |
| 2000/01 | 319 | 13/04/01 | Bradford | Charlton | 4 | 8 | 3 | 8 |
| 2021/22 | 10 | 15/08/2021 | Newcastle | West Ham | 17 | 3 | 8 | 9 |

### OF-05 — openfootball dates parse and fall inside their season (WARN)

| season | home | away | date_raw |
|---|---|---|---|
| 2019/20 | Bournemouth | Newcastle | 2019-07-01 |
| 2019/20 | Arsenal | Norwich | 2019-07-01 |
| 2019/20 | Everton | Leicester | 2019-07-01 |
| 2019/20 | West Ham | Chelsea | 2019-07-01 |
| 2019/20 | Man City | Liverpool | 2019-07-02 |
| 2019/20 | Sheffield United | Tottenham | 2019-07-02 |
| 2019/20 | Norwich | Brighton | 2019-07-04 |
| 2019/20 | Leicester | Crystal Palace | 2019-07-04 |
| 2019/20 | Man United | Bournemouth | 2019-07-04 |
| 2019/20 | Wolves | Arsenal | 2019-07-04 |
| 2019/20 | Chelsea | Watford | 2019-07-04 |
| 2019/20 | Newcastle | West Ham | 2019-07-05 |
| 2019/20 | Liverpool | Aston Villa | 2019-07-05 |
| 2019/20 | Southampton | Man City | 2019-07-05 |
| 2019/20 | Burnley | Sheffield United | 2019-07-05 |
| 2019/20 | Tottenham | Everton | 2019-07-06 |
| 2019/20 | Watford | Norwich | 2019-07-07 |
| 2019/20 | Arsenal | Leicester | 2019-07-07 |
| 2019/20 | Crystal Palace | Chelsea | 2019-07-07 |
| 2019/20 | Man City | Newcastle | 2019-07-08 |
| 2019/20 | Sheffield United | Wolves | 2019-07-08 |
| 2019/20 | West Ham | Burnley | 2019-07-08 |
| 2019/20 | Brighton | Liverpool | 2019-07-08 |
| 2019/20 | Everton | Southampton | 2019-07-09 |
| 2019/20 | Aston Villa | Man United | 2019-07-09 |
| 2019/20 | Bournemouth | Tottenham | 2019-07-09 |
| 2019/20 | Watford | Newcastle | 2019-07-11 |
| 2019/20 | Liverpool | Burnley | 2019-07-11 |
| 2019/20 | Sheffield United | Chelsea | 2019-07-11 |
| 2019/20 | Brighton | Man City | 2019-07-11 |
| 2019/20 | Norwich | West Ham | 2019-07-11 |
| 2019/20 | Wolves | Everton | 2019-07-12 |
| 2019/20 | Aston Villa | Crystal Palace | 2019-07-12 |
| 2019/20 | Tottenham | Arsenal | 2019-07-12 |
| 2019/20 | Bournemouth | Leicester | 2019-07-12 |
| 2019/20 | Man United | Southampton | 2019-07-13 |
| 2019/20 | Chelsea | Norwich | 2019-07-14 |
| 2019/20 | Man City | Bournemouth | 2019-07-15 |
| 2019/20 | Newcastle | Tottenham | 2019-07-15 |
| 2019/20 | Arsenal | Liverpool | 2019-07-15 |


_…26 more in `reports/validation_results.json`._

### XS-05 — Match dates agree (WARN)

| season | home | away | fd_date | of_date | date_diff_days |
|---|---|---|---|---|---|
| 2019/20 | Arsenal | Leicester | 2020-07-07 | 2019-07-07 | -366.0 |
| 2019/20 | Arsenal | Liverpool | 2020-07-15 | 2019-07-15 | -366.0 |
| 2019/20 | Arsenal | Norwich | 2020-07-01 | 2019-07-01 | -366.0 |
| 2019/20 | Arsenal | Watford | 2020-07-26 | 2019-07-26 | -366.0 |
| 2019/20 | Aston Villa | Arsenal | 2020-07-21 | 2019-07-21 | -366.0 |
| 2019/20 | Aston Villa | Crystal Palace | 2020-07-12 | 2019-07-12 | -366.0 |
| 2019/20 | Aston Villa | Man United | 2020-07-09 | 2019-07-09 | -366.0 |
| 2019/20 | Bournemouth | Leicester | 2020-07-12 | 2019-07-12 | -366.0 |
| 2019/20 | Bournemouth | Newcastle | 2020-07-01 | 2019-07-01 | -366.0 |
| 2019/20 | Bournemouth | Southampton | 2020-07-19 | 2019-07-19 | -366.0 |
| 2019/20 | Bournemouth | Tottenham | 2020-07-09 | 2019-07-09 | -366.0 |
| 2019/20 | Brighton | Liverpool | 2020-07-08 | 2019-07-08 | -366.0 |
| 2019/20 | Brighton | Man City | 2020-07-11 | 2019-07-11 | -366.0 |
| 2019/20 | Brighton | Newcastle | 2020-07-20 | 2019-07-20 | -366.0 |
| 2019/20 | Burnley | Brighton | 2020-07-26 | 2019-07-26 | -366.0 |
| 2019/20 | Burnley | Sheffield United | 2020-07-05 | 2019-07-05 | -366.0 |
| 2019/20 | Burnley | Wolves | 2020-07-15 | 2019-07-15 | -366.0 |
| 2019/20 | Chelsea | Norwich | 2020-07-14 | 2019-07-14 | -366.0 |
| 2019/20 | Chelsea | Watford | 2020-07-04 | 2019-07-04 | -366.0 |
| 2019/20 | Chelsea | Wolves | 2020-07-26 | 2019-07-26 | -366.0 |
| 2019/20 | Crystal Palace | Chelsea | 2020-07-07 | 2019-07-07 | -366.0 |
| 2019/20 | Crystal Palace | Man United | 2020-07-16 | 2019-07-16 | -366.0 |
| 2019/20 | Crystal Palace | Tottenham | 2020-07-26 | 2019-07-26 | -366.0 |
| 2019/20 | Everton | Aston Villa | 2020-07-16 | 2019-07-16 | -366.0 |
| 2019/20 | Everton | Bournemouth | 2020-07-26 | 2019-07-26 | -366.0 |
| 2019/20 | Everton | Leicester | 2020-07-01 | 2019-07-01 | -366.0 |
| 2019/20 | Everton | Southampton | 2020-07-09 | 2019-07-09 | -366.0 |
| 2019/20 | Leicester | Crystal Palace | 2020-07-04 | 2019-07-04 | -366.0 |
| 2019/20 | Leicester | Man United | 2020-07-26 | 2019-07-26 | -366.0 |
| 2019/20 | Leicester | Sheffield United | 2020-07-16 | 2019-07-16 | -366.0 |
| 2019/20 | Liverpool | Aston Villa | 2020-07-05 | 2019-07-05 | -366.0 |
| 2019/20 | Liverpool | Burnley | 2020-07-11 | 2019-07-11 | -366.0 |
| 2019/20 | Liverpool | Chelsea | 2020-07-22 | 2019-07-22 | -366.0 |
| 2019/20 | Man City | Bournemouth | 2020-07-15 | 2019-07-15 | -366.0 |
| 2019/20 | Man City | Liverpool | 2020-07-02 | 2019-07-02 | -366.0 |
| 2019/20 | Man City | Newcastle | 2020-07-08 | 2019-07-08 | -366.0 |
| 2019/20 | Man City | Norwich | 2020-07-26 | 2019-07-26 | -366.0 |
| 2019/20 | Man United | Bournemouth | 2020-07-04 | 2019-07-04 | -366.0 |
| 2019/20 | Man United | Southampton | 2020-07-13 | 2019-07-13 | -366.0 |
| 2019/20 | Man United | West Ham | 2020-07-22 | 2019-07-22 | -366.0 |


_…26 more in `reports/validation_results.json`._

## Handled quirks (details)

### FD-06 — Text values with non-breaking or repeated spaces normalised

| season | line | column | raw |
|---|---|---|---|
| 2004/05 | 337 | Referee | '\xa0U Rennie' |
| 2004/05 | 338 | Referee | '\xa0C Foy' |
| 2004/05 | 339 | Referee | '\xa0A Wiley' |
| 2004/05 | 340 | Referee | '\xa0D Gallagher' |
| 2004/05 | 341 | Referee | "\xa0A D'Urso" |
| 2004/05 | 342 | Referee | '\xa0H Webb' |
| 2004/05 | 343 | Referee | '\xa0M Atkinson' |
| 2004/05 | 344 | Referee | '\xa0N Barry' |
| 2004/05 | 345 | Referee | '\xa0S Dunn' |

### XS-06 — Matches with an FD result but no openfootball score yet

| season | home | away | fd_date |
|---|---|---|---|
| 2026/27 | Arsenal | Everton | 2026-10-24 |
| 2026/27 | Arsenal | Leeds | 2026-10-10 |
| 2026/27 | Aston Villa | Brentford | 2026-10-10 |
| 2026/27 | Aston Villa | Man City | 2026-10-24 |
| 2026/27 | Bournemouth | Sunderland | 2026-10-18 |
| 2026/27 | Brentford | Liverpool | 2026-10-17 |
| 2026/27 | Brighton | Crystal Palace | 2026-10-18 |
| 2026/27 | Chelsea | Bournemouth | 2026-10-10 |
| 2026/27 | Chelsea | Tottenham | 2026-10-24 |
| 2026/27 | Coventry | Fulham | 2026-10-24 |
| 2026/27 | Coventry | Newcastle | 2026-10-12 |
| 2026/27 | Crystal Palace | Newcastle | 2026-10-25 |
| 2026/27 | Crystal Palace | Nott'm Forest | 2026-10-11 |
| 2026/27 | Everton | Chelsea | 2026-10-17 |
| 2026/27 | Fulham | Hull | 2026-10-17 |
| 2026/27 | Hull | Brentford | 2026-10-25 |
| 2026/27 | Hull | Everton | 2026-10-11 |
| 2026/27 | Ipswich | Fulham | 2026-10-10 |
| 2026/27 | Ipswich | Nott'm Forest | 2026-10-23 |
| 2026/27 | Leeds | Man United | 2026-10-18 |

## Provenance

| file | status | fetched (UTC) | bytes | sha256 | url |
|---|---|---|---|---|---|
| data/raw/football-data/E0_0001.csv | cached | 2026-10-29T10:33:23Z | 62076 | e2a73bae006d | https://www.football-data.co.uk/mmz4281/0001/E0.csv |
| data/raw/football-data/E0_0102.csv | cached | 2026-10-29T10:33:25Z | 66230 | 7a2e26a1a64d | https://www.football-data.co.uk/mmz4281/0102/E0.csv |
| data/raw/football-data/E0_0203.csv | cached | 2026-10-29T10:33:26Z | 72322 | 32cb2daf8b3a | https://www.football-data.co.uk/mmz4281/0203/E0.csv |
| data/raw/football-data/E0_0304.csv | cached | 2026-10-29T10:33:27Z | 85438 | 29daeb6ded98 | https://www.football-data.co.uk/mmz4281/0304/E0.csv |
| data/raw/football-data/E0_0405.csv | cached | 2026-10-29T10:33:29Z | 85894 | 85241d09c572 | https://www.football-data.co.uk/mmz4281/0405/E0.csv |
| data/raw/football-data/E0_0506.csv | cached | 2026-10-29T10:33:30Z | 102129 | b497db70d969 | https://www.football-data.co.uk/mmz4281/0506/E0.csv |
| data/raw/football-data/E0_0607.csv | cached | 2026-10-29T10:33:32Z | 102043 | 947b2c56da78 | https://www.football-data.co.uk/mmz4281/0607/E0.csv |
| data/raw/football-data/E0_0708.csv | cached | 2026-10-29T10:33:33Z | 105683 | 5945e40bef43 | https://www.football-data.co.uk/mmz4281/0708/E0.csv |
| data/raw/football-data/E0_0809.csv | cached | 2026-10-29T10:33:35Z | 106205 | b78dcd1c522f | https://www.football-data.co.uk/mmz4281/0809/E0.csv |
| data/raw/football-data/E0_0910.csv | cached | 2026-10-29T10:33:36Z | 105752 | e8349af783aa | https://www.football-data.co.uk/mmz4281/0910/E0.csv |
| data/raw/football-data/E0_1011.csv | cached | 2026-10-29T10:33:38Z | 106586 | 8f5d37651aca | https://www.football-data.co.uk/mmz4281/1011/E0.csv |
| data/raw/football-data/E0_1112.csv | cached | 2026-10-29T10:33:39Z | 106303 | 6cdb9963c311 | https://www.football-data.co.uk/mmz4281/1112/E0.csv |
| data/raw/football-data/E0_1213.csv | cached | 2026-10-29T10:33:41Z | 113085 | 1df561d34a9b | https://www.football-data.co.uk/mmz4281/1213/E0.csv |
| data/raw/football-data/E0_1314.csv | cached | 2026-10-29T10:33:42Z | 103642 | 3cf16078fde2 | https://www.football-data.co.uk/mmz4281/1314/E0.csv |
| data/raw/football-data/E0_1415.csv | cached | 2026-10-29T10:33:44Z | 100899 | 76b7858051ff | https://www.football-data.co.uk/mmz4281/1415/E0.csv |
| data/raw/football-data/E0_1516.csv | cached | 2026-10-29T10:33:45Z | 100656 | bd3502a18c38 | https://www.football-data.co.uk/mmz4281/1516/E0.csv |
| data/raw/football-data/E0_1617.csv | cached | 2026-10-29T10:33:48Z | 99990 | 9625a7652b5f | https://www.football-data.co.uk/mmz4281/1617/E0.csv |
| data/raw/football-data/E0_1718.csv | cached | 2026-10-29T10:33:49Z | 100734 | 4f3389365ef3 | https://www.football-data.co.uk/mmz4281/1718/E0.csv |
| data/raw/football-data/E0_1819.csv | cached | 2026-10-29T10:33:50Z | 96144 | 7c096b3c2ecd | https://www.football-data.co.uk/mmz4281/1819/E0.csv |
| data/raw/football-data/E0_1920.csv | cached | 2026-10-29T10:33:52Z | 175475 | 100037618b94 | https://www.football-data.co.uk/mmz4281/1920/E0.csv |
| data/raw/football-data/E0_2021.csv | cached | 2026-10-29T10:33:53Z | 175815 | 5afe63f69401 | https://www.football-data.co.uk/mmz4281/2021/E0.csv |
| data/raw/football-data/E0_2122.csv | cached | 2026-10-29T10:33:55Z | 175363 | 335afcbabeb2 | https://www.football-data.co.uk/mmz4281/2122/E0.csv |
| data/raw/football-data/E0_2223.csv | cached | 2026-10-29T10:33:56Z | 176180 | 8442792d3b61 | https://www.football-data.co.uk/mmz4281/2223/E0.csv |
| data/raw/football-data/E0_2324.csv | cached | 2026-10-29T10:33:58Z | 172196 | b2e057b0ed95 | https://www.football-data.co.uk/mmz4281/2324/E0.csv |
| data/raw/football-data/E0_2425.csv | cached | 2026-10-29T10:34:00Z | 197110 | d0c8ce4a96d8 | https://www.football-data.co.uk/mmz4281/2425/E0.csv |
| data/raw/football-data/E0_2526.csv | cached | 2026-10-29T10:34:02Z | 203438 | 3e3a8352f9ad | https://www.football-data.co.uk/mmz4281/2526/E0.csv |
| data/raw/football-data/E0_2627.csv | downloaded | 2026-10-29T16:56:16Z | 39368 | 4cd9d41c75bd | https://www.football-data.co.uk/mmz4281/2627/E0.csv |
| data/raw/football-data/E0_9394.csv | cached | 2026-10-29T10:33:14Z | 26382 | 431f64f3272c | https://www.football-data.co.uk/mmz4281/9394/E0.csv |
| data/raw/football-data/E0_9495.csv | cached | 2026-10-29T10:33:15Z | 26676 | 1a13a383905b | https://www.football-data.co.uk/mmz4281/9495/E0.csv |
| data/raw/football-data/E0_9596.csv | cached | 2026-10-29T10:33:16Z | 23120 | 5fced3d4fdd5 | https://www.football-data.co.uk/mmz4281/9596/E0.csv |
| data/raw/football-data/E0_9697.csv | cached | 2026-10-29T10:33:18Z | 23386 | 9819155cefcb | https://www.football-data.co.uk/mmz4281/9697/E0.csv |
| data/raw/football-data/E0_9798.csv | cached | 2026-10-29T10:33:19Z | 21157 | edf7b268a490 | https://www.football-data.co.uk/mmz4281/9798/E0.csv |
| data/raw/football-data/E0_9899.csv | cached | 2026-10-29T10:33:20Z | 21385 | 93461480fab8 | https://www.football-data.co.uk/mmz4281/9899/E0.csv |
| data/raw/football-data/E0_9900.csv | cached | 2026-10-29T10:33:22Z | 23504 | 9e364370db2f | https://www.football-data.co.uk/mmz4281/9900/E0.csv |
| data/raw/openfootball/en1-full_2025-26.json | cached | None | 1029891 | cbc433be6594 | https://raw.githubusercontent.com/openfootball/football.json/master/2025-26/en.1-full.json |
| data/raw/openfootball/en1_2010-11.json | cached | 2026-10-29T10:34:04Z | 114555 | a94631cc82fd | https://raw.githubusercontent.com/openfootball/football.json/master/2010-11/en.1.json |
| data/raw/openfootball/en1_2011-12.json | cached | 2026-10-29T10:34:04Z | 114481 | 94e29260ec35 | https://raw.githubusercontent.com/openfootball/football.json/master/2011-12/en.1.json |
| data/raw/openfootball/en1_2012-13.json | cached | 2026-10-29T10:34:04Z | 113425 | d41f9131f9dd | https://raw.githubusercontent.com/openfootball/football.json/master/2012-13/en.1.json |
| data/raw/openfootball/en1_2013-14.json | cached | 2026-10-29T10:34:05Z | 113569 | 821ea8a8a078 | https://raw.githubusercontent.com/openfootball/football.json/master/2013-14/en.1.json |
| data/raw/openfootball/en1_2014-15.json | cached | 2026-10-29T10:34:05Z | 113725 | 2f24151bffd3 | https://raw.githubusercontent.com/openfootball/football.json/master/2014-15/en.1.json |
| data/raw/openfootball/en1_2015-16.json | cached | 2026-10-29T10:34:05Z | 113631 | 4d8ab70f5d2c | https://raw.githubusercontent.com/openfootball/football.json/master/2015-16/en.1.json |
| data/raw/openfootball/en1_2016-17.json | cached | 2026-10-29T10:34:06Z | 113759 | 9c8cdb273556 | https://raw.githubusercontent.com/openfootball/football.json/master/2016-17/en.1.json |
| data/raw/openfootball/en1_2017-18.json | cached | 2026-10-29T10:34:06Z | 114087 | b635f2442a94 | https://raw.githubusercontent.com/openfootball/football.json/master/2017-18/en.1.json |
| data/raw/openfootball/en1_2018-19.json | cached | 2026-10-29T10:34:07Z | 114723 | e2224d86f060 | https://raw.githubusercontent.com/openfootball/football.json/master/2018-19/en.1.json |
| data/raw/openfootball/en1_2019-20.json | cached | 2026-10-29T10:34:07Z | 114817 | 9e1695f85ce5 | https://raw.githubusercontent.com/openfootball/football.json/master/2019-20/en.1.json |
| data/raw/openfootball/en1_2020-21.json | cached | 2026-10-29T10:34:07Z | 115947 | 21ddf26b4846 | https://raw.githubusercontent.com/openfootball/football.json/master/2020-21/en.1.json |
| data/raw/openfootball/en1_2021-22.json | cached | 2026-10-29T10:34:08Z | 115863 | fbdfd426fa18 | https://raw.githubusercontent.com/openfootball/football.json/master/2021-22/en.1.json |
| data/raw/openfootball/en1_2022-23.json | cached | 2026-10-29T10:34:08Z | 116149 | 8d09f0f98469 | https://raw.githubusercontent.com/openfootball/football.json/master/2022-23/en.1.json |
| data/raw/openfootball/en1_2023-24.json | cached | 2026-10-29T10:34:09Z | 116669 | 03e13eafbf78 | https://raw.githubusercontent.com/openfootball/football.json/master/2023-24/en.1.json |
| data/raw/openfootball/en1_2024-25.json | cached | 2026-10-29T10:34:09Z | 110141 | c3d18f552d83 | https://raw.githubusercontent.com/openfootball/football.json/master/2024-25/en.1.json |
| data/raw/openfootball/en1_2025-26.json | cached | 2026-10-29T10:34:09Z | 108493 | d6070bdf7315 | https://raw.githubusercontent.com/openfootball/football.json/master/2025-26/en.1.json |
| data/raw/openfootball/en1_2026-27.json | downloaded | 2026-10-29T16:56:16Z | 55359 | bb91f0ab3e83 | https://raw.githubusercontent.com/openfootball/football.json/master/2026-27/en.1.json |


## Attribution

- Match results, statistics and odds: **Football-Data.co.uk** (https://www.football-data.co.uk). Free to download; no redistribution licence is stated, so raw files are not committed to Git.
- Cross-check data: **openfootball** (https://github.com/openfootball/football.json), CC0 1.0 public-domain dedication.
