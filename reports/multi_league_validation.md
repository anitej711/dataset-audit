# Multi-league validation report

Generated 2026-11-27 17:48 UTC by `python run_leagues.py`. Every number below comes from that run.

Football-Data.co.uk is the source of truth. openfootball (CC0) is an independent cross-check.

## Summary

| League | Matches | Seasons | PASS | WARN | FAIL | INFO | FT agree with openfootball |
|---|---:|---|---:|---:|---:|---:|---|
| Premier League (`E0`) | 12,814 | 1993/94–2026/27 | 10 | 1 | 0 | 2 | 6,130 / 6,130 |
| Championship (`E1`) | 18,420 | 1993/94–2026/27 | 9 | 1 | 0 | 3 | 7,823 / 7,823 |
| League One (`E2`) | 18,243 | 1993/94–2026/27 | 7 | 2 | 0 | 4 | 5,629 / 5,724 |
| League Two (`E3`) | 18,112 | 1993/94–2026/27 | 7 | 2 | 0 | 4 | 5,586 / 5,684 |
| Scottish Premiership (`SC0`) | 7,042 | 1994/95–2026/27 | 10 | 0 | 0 | 3 | 866 / 866 |
| Bundesliga (`D1`) | 10,188 | 1993/94–2026/27 | 9 | 0 | 0 | 4 | 4,932 / 4,932 |
| La Liga (`SP1`) | 12,833 | 1993/94–2026/27 | 9 | 0 | 0 | 4 | 5,379 / 5,379 |
| Serie A (`I1`) | 11,846 | 1993/94–2026/27 | 8 | 2 | 0 | 3 | 4,979 / 4,980 |
| Ligue 1 (`F1`) | 11,946 | 1993/94–2026/27 | 9 | 1 | 0 | 3 | 4,280 / 4,281 |
| Eredivisie (`N1`) | 10,141 | 1993/94–2026/27 | 7 | 1 | 0 | 5 | 2,435 / 2,436 |
| Primeira Liga (`P1`) | 9,362 | 1993/94–2026/27 | 7 | 2 | 0 | 4 | 2,508 / 2,510 |

## Field coverage (seasons where the field is ≥98% complete)

An analysis that needs a field uses only these seasons. Missing values are never imputed.

| League | Half-time | Shots | Corners | Fouls | Cards | Referee | Closing odds |
|---|---|---|---|---|---|---|---|
| `E0` | 1995/96–2026/27 | 2000/01–2026/27 | 2000/01–2026/27 | 2000/01–2026/27 | 2000/01–2026/27 | 2000/01–2026/27 | 2019/20–2026/27 |
| `E1` | 1997/98–2026/27 | 2000/01–2026/27 | 2000/01–2026/27 | 2000/01–2026/27 | 2000/01–2026/27 | 2000/01–2011/12, 2013/14–2026/27 | 2019/20–2026/27 |
| `E2` | 2000/01–2026/27 | 2000/01–2026/27 | 2000/01–2026/27 | 2000/01–2026/27 | 2000/01–2026/27 | 2000/01–2011/12, 2013/14–2026/27 | 2019/20–2026/27 |
| `E3` | 2000/01–2026/27 | 2000/01–2026/27 | 2000/01–2026/27 | 2000/01–2026/27 | 2000/01–2026/27 | 2000/01–2011/12, 2013/14–2026/27 | 2019/20–2026/27 |
| `SC0` | 1995/96–2026/27 | 2000/01–2026/27 | 2000/01–2026/27 | 2000/01–2026/27 | 2000/01–2026/27 | 2000/01–2011/12, 2013/14–2026/27 | 2019/20–2026/27 |
| `D1` | 1995/96–2026/27 | 2000/01–2001/02, 2006/07–2026/27 | 2000/01–2001/02, 2003/04–2026/27 | 2000/01–2001/02, 2003/04–2026/27 | 2000/01–2001/02, 2003/04–2026/27 | 2000/01–2001/02 | 2019/20–2026/27 |
| `SP1` | 1995/96–2026/27 | 2005/06–2026/27 | 2005/06–2026/27 | 2005/06–2026/27 | 2005/06–2026/27 | — | 2019/20–2026/27 |
| `I1` | 1995/96–2026/27 | 2006/07–2026/27 | 2006/07–2026/27 | 2006/07–2026/27 | 2005/06–2026/27 | 2005/06–2006/07 | 2019/20–2026/27 |
| `F1` | 1998/99–2026/27 | 2005/06–2026/27 | 2006/07–2026/27 | 2007/08–2026/27 | 2005/06–2026/27 | — | 2019/20–2026/27 |
| `N1` | 1997/98–2026/27 | 2017/18–2026/27 | 2017/18–2026/27 | 2017/18–2026/27 | 2017/18–2026/27 | — | 2019/20–2026/27 |
| `P1` | 1998/99–2026/27 | 2017/18–2026/27 | 2017/18–2026/27 | 2017/18–2026/27 | 2017/18–2026/27 | — | 2019/20–2026/27 |

## Cross-source disagreements

| League | Disagreements | By kind | By season |
|---|---:|---|---|
| `E0` | 0 | — | — |
| `E1` | 0 | — | — |
| `E2` | 95 | {'openfootball_block': 95} | {'2025/26': 95} |
| `E3` | 98 | {'openfootball_block': 98} | {'2025/26': 98} |
| `SC0` | 0 | — | — |
| `D1` | 0 | — | — |
| `SP1` | 0 | — | — |
| `I1` | 1 | {'awarded_result': 1} | {'2020/21': 1} |
| `F1` | 1 | {'awarded_result': 1} | {'2016/17': 1} |
| `N1` | 1 | {'isolated': 1} | {'2023/24': 1} |
| `P1` | 2 | {'isolated': 2} | {'2025/26': 2} |

Kinds: `openfootball_block` = 10 or more disagreements in one season (a run of wrong openfootball results); `awarded_result` = one source holds an awarded 3-0, the other the score on the pitch; `isolated` = anything else.

### Disagreements checked against published match reports

| League | Date | Match (Football-Data) | Finding |
|---|---|---|---|
| `E1` | 2021-09-18 | Huddersfield 0-2 Nott'm Forest | openfootball row was the 2022 play-off final (now excluded) |
| `E2` | 2025-11-08 | Wycombe 4-1 Leyton Orient | inside the Nov-Dec 2025 openfootball error block |
| `E3` | 2025-11-08 | Colchester 0-2 Bromley | inside the Nov-Dec 2025 openfootball error block |
| `N1` | 2023-10-01 | NEC 1-3 Vitesse | ESPN, footballwebpages: 1-3 (openfootball 1-2) |
| `P1` | 2026-05-16 | Moreirense 0-0 AVS | ESPN, Observador: 0-0 (openfootball 0-1) |
| `P1` | 2026-05-16 | Casa Pia 1-1 Rio Ave | oddslot, theScore: 1-1 (openfootball 2-1) |
| `E2` | 2025-11-29 | Huddersfield 3-3 AFC Wimbledon | Sports Mole: 3-3 (openfootball 2-0) |
| `E3` | 2025-11-22 | Fleetwood 3-1 Shrewsbury | Sporting Life, Sky: 3-1 (openfootball 1-0) |
| `I1` | 2020-09-19 | Verona 0-0 Roma | played 0-0; later awarded 3-0 to Verona (Roma fielded an ineligible player) |
| `F1` | 2017-04-16 | Bastia 0-3 Lyon | abandoned at half-time 0-0; awarded 0-3 by the LFP |

### Corrections applied to Football-Data (confirmed by independent match reports)

- `E2` 2012-10-20 Portsmouth v Shrewsbury: Portsmouth 3-1 Shrewsbury (McLeod 90'); Football-Data has 2-1. Evidence: https://www.11v11.com/matches/portsmouth-v-shrewsbury-town-20-october-2012-299246/, https://www.worldfootball.net/report/league-one-2012-2013-portsmouth-fc-shrewsbury-town/liveticker/, https://www.skysports.com/football/portsmouth-vs-shrewsbury-town/262842

Corrected rows carry `corrected = True` and keep the original values in `fd_original`.

### Play-off matches

openfootball includes play-off ties for some divisions; Football-Data does not. They are left out of the cross-check: `E1` 25.

## All checks

### Premier League (`E0`)

| Check | Status | Detail |
|---|---|---|
| L-01 Season files obtained | **PASS** | 34 seasons parsed (1993/94–2026/27); not published by the source before 1993/94. |
| L-02 No record discarded; no analysis column cut off or non-numeric | **PASS** | 12,814 records. Empty extra fields trimmed in 3294 rows. Short rows only missing betting-odds columns: none. Values sitting in unnamed columns (kept in _unnamed_fields; odds-like, analysis columns unaffected): none. |
| L-03 Dates parse and fall inside their season | **PASS** | 0 bad dates. |
| L-04 Completed seasons have a full fixture structure | **PASS** | Unexpected: 0. Known curtailed/cancelled seasons: none. |
| L-05 No duplicate rows or self-matches | **PASS** | 0 rows. |
| L-06 Full-time result letter agrees with goals | **PASS** | 0 mismatches. |
| L-07 Half-time letter agrees with half-time goals; HT ≤ FT | **PASS** | 0 rows. |
| L-08 Counts non-negative; shots on target ≤ shots | **WARN** | 0 negative, 3 SOT > shots (kept; excluded from shot analyses only). |
| L-09 Field coverage by season (an analysis uses only seasons where its fields are ≥98% complete) | **INFO** | half_time: 1995/96–2026/27; shots: 2000/01–2026/27; corners: 2000/01–2026/27; fouls: 2000/01–2026/27; cards: 2000/01–2026/27; referee: 2000/01–2026/27; closing_odds: 2019/20–2026/27. |
| L-10 Cross-check against openfootball (CC0) | **PASS** | 17 seasons; full-time 6,130/6,130 agree; half-time 5,717/5,717; dates differ in 66; 0 openfootball play-off matches left out (not league games); 75 team names mapped by fixture matching, 0 unmapped; 0 completed-season FD matches without an openfootball fixture. Disagreements by kind: none. Football-Data is kept as the source of truth (spot checks of disagreements found it correct); match-level lists on the site use only results both sources agree on. |
| L-13 Every row belongs to this division (Div column) | **PASS** | All rows carry this league's division code. |
| L-12 Same club under two Football-Data spellings merged (footy/corrections.TEAM_ALIASES) | **PASS** | No aliases for this league. |
| L-11 Crowd periods applied (researched windows) | **INFO** | 2019/20: closed 92; 2020/21: closed 360, limited 20 |

### Championship (`E1`)

| Check | Status | Detail |
|---|---|---|
| L-01 Season files obtained | **PASS** | 34 seasons parsed (1993/94–2026/27); not published by the source before 1993/94. |
| L-02 No record discarded; no analysis column cut off or non-numeric | **INFO** | 18,420 records. Empty extra fields trimmed in 4056 rows. Short rows only missing betting-odds columns: {'2002/03': ['B365<2.5', 'B365>2.5']}. Values sitting in unnamed columns (kept in _unnamed_fields; odds-like, analysis columns unaffected): none. |
| L-03 Dates parse and fall inside their season | **PASS** | 0 bad dates. |
| L-04 Completed seasons have a full fixture structure | **PASS** | Unexpected: 0. Known curtailed/cancelled seasons: none. |
| L-05 No duplicate rows or self-matches | **PASS** | 0 rows. |
| L-06 Full-time result letter agrees with goals | **PASS** | 0 mismatches. |
| L-07 Half-time letter agrees with half-time goals; HT ≤ FT | **PASS** | 0 rows. |
| L-08 Counts non-negative; shots on target ≤ shots | **WARN** | 0 negative, 6 SOT > shots (kept; excluded from shot analyses only). |
| L-09 Field coverage by season (an analysis uses only seasons where its fields are ≥98% complete) | **INFO** | half_time: 1997/98–2026/27; shots: 2000/01–2026/27; corners: 2000/01–2026/27; fouls: 2000/01–2026/27; cards: 2000/01–2026/27; referee: 2000/01–2011/12, 2013/14–2026/27; closing_odds: 2019/20–2026/27. 6 scattered missing values inside covered seasons (left missing, never imputed). |
| L-10 Cross-check against openfootball (CC0) | **PASS** | 15 seasons; full-time 7,823/7,823 agree; half-time 7,218/7,225; dates differ in 77; 25 openfootball play-off matches left out (not league games); 93 team names mapped by fixture matching, 0 unmapped; 0 completed-season FD matches without an openfootball fixture. Disagreements by kind: none. Football-Data is kept as the source of truth (spot checks of disagreements found it correct); match-level lists on the site use only results both sources agree on. |
| L-13 Every row belongs to this division (Div column) | **PASS** | All rows carry this league's division code. |
| L-12 Same club under two Football-Data spellings merged (footy/corrections.TEAM_ALIASES) | **PASS** | No aliases for this league. |
| L-11 Crowd periods applied (researched windows) | **INFO** | 2019/20: closed 108; 2020/21: closed 552 |

### League One (`E2`)

| Check | Status | Detail |
|---|---|---|
| L-01 Season files obtained | **PASS** | 34 seasons parsed (1993/94–2026/27); not published by the source before 1993/94. |
| L-02 No record discarded; no analysis column cut off or non-numeric | **INFO** | 18,243 records. Empty extra fields trimmed in 4289 rows. Short rows only missing betting-odds columns: {'2003/04': ['B365AH', 'B365AHA', 'B365AHH', 'GB<2.5', 'GB>2.5', 'GBAH', 'GBAHA', 'GBAHH']}. Values sitting in unnamed columns (kept in _unnamed_fields; odds-like, analysis columns unaffected): none. |
| L-03 Dates parse and fall inside their season | **PASS** | 0 bad dates. |
| L-04 Completed seasons have a full fixture structure | **INFO** | Unexpected: 0. Known curtailed/cancelled seasons: ['2019/20']. |
| L-05 No duplicate rows or self-matches | **PASS** | 0 rows. |
| L-06 Full-time result letter agrees with goals | **PASS** | 0 mismatches. |
| L-07 Half-time letter agrees with half-time goals; HT ≤ FT | **PASS** | 0 rows. |
| L-08 Counts non-negative; shots on target ≤ shots | **WARN** | 0 negative, 3 SOT > shots (kept; excluded from shot analyses only). |
| L-09 Field coverage by season (an analysis uses only seasons where its fields are ≥98% complete) | **INFO** | half_time: 2000/01–2026/27; shots: 2000/01–2026/27; corners: 2000/01–2026/27; fouls: 2000/01–2026/27; cards: 2000/01–2026/27; referee: 2000/01–2011/12, 2013/14–2026/27; closing_odds: 2019/20–2026/27. 4 scattered missing values inside covered seasons (left missing, never imputed). |
| L-10 Cross-check against openfootball (CC0) | **WARN** | 11 seasons; full-time 5,629/5,724 agree; half-time 5,142/5,229; dates differ in 97; 0 openfootball play-off matches left out (not league games); 105 team names mapped by fixture matching, 0 unmapped; 0 completed-season FD matches without an openfootball fixture. Disagreements by kind: {'openfootball_block': 95}. Football-Data is kept as the source of truth (spot checks of disagreements found it correct); match-level lists on the site use only results both sources agree on. |
| L-13 Every row belongs to this division (Div column) | **PASS** | All rows carry this league's division code. |
| L-12 Same club under two Football-Data spellings merged (footy/corrections.TEAM_ALIASES) | **PASS** | No aliases for this league. |
| L-11 Crowd periods applied (researched windows) | **INFO** | 2020/21: closed 552 |

### League Two (`E3`)

| Check | Status | Detail |
|---|---|---|
| L-01 Season files obtained | **PASS** | 34 seasons parsed (1993/94–2026/27); not published by the source before 1993/94. |
| L-02 No record discarded; no analysis column cut off or non-numeric | **INFO** | 18,112 records. Empty extra fields trimmed in 4644 rows. Short rows only missing betting-odds columns: {'2003/04': ['B365AH', 'B365AHA', 'B365AHH', 'GB<2.5', 'GB>2.5', 'GBAH', 'GBAHA', 'GBAHH']}. Values sitting in unnamed columns (kept in _unnamed_fields; odds-like, analysis columns unaffected): {'2025/26': [416]}. |
| L-03 Dates parse and fall inside their season | **PASS** | 0 bad dates. |
| L-04 Completed seasons have a full fixture structure | **INFO** | Unexpected: 0. Known curtailed/cancelled seasons: ['2019/20']. |
| L-05 No duplicate rows or self-matches | **PASS** | 0 rows. |
| L-06 Full-time result letter agrees with goals | **PASS** | 0 mismatches. |
| L-07 Half-time letter agrees with half-time goals; HT ≤ FT | **PASS** | 0 rows. |
| L-08 Counts non-negative; shots on target ≤ shots | **WARN** | 0 negative, 2 SOT > shots (kept; excluded from shot analyses only). |
| L-09 Field coverage by season (an analysis uses only seasons where its fields are ≥98% complete) | **INFO** | half_time: 2000/01–2026/27; shots: 2000/01–2026/27; corners: 2000/01–2026/27; fouls: 2000/01–2026/27; cards: 2000/01–2026/27; referee: 2000/01–2011/12, 2013/14–2026/27; closing_odds: 2019/20–2026/27. 11 scattered missing values inside covered seasons (left missing, never imputed). |
| L-10 Cross-check against openfootball (CC0) | **WARN** | 11 seasons; full-time 5,586/5,684 agree; half-time 5,131/5,214; dates differ in 7; 0 openfootball play-off matches left out (not league games); 80 team names mapped by fixture matching, 0 unmapped; 0 completed-season FD matches without an openfootball fixture. Disagreements by kind: {'openfootball_block': 98}. Football-Data is kept as the source of truth (spot checks of disagreements found it correct); match-level lists on the site use only results both sources agree on. |
| L-13 Every row belongs to this division (Div column) | **PASS** | All rows carry this league's division code. |
| L-12 Same club under two Football-Data spellings merged (footy/corrections.TEAM_ALIASES) | **PASS** | No aliases for this league. |
| L-11 Crowd periods applied (researched windows) | **INFO** | 2020/21: closed 552 |

### Scottish Premiership (`SC0`)

| Check | Status | Detail |
|---|---|---|
| L-01 Season files obtained | **PASS** | 33 seasons parsed (1994/95–2026/27); not published by the source before 1994/95. |
| L-02 No record discarded; no analysis column cut off or non-numeric | **PASS** | 7,042 records. Empty extra fields trimmed in 1579 rows. Short rows only missing betting-odds columns: none. Values sitting in unnamed columns (kept in _unnamed_fields; odds-like, analysis columns unaffected): none. |
| L-03 Dates parse and fall inside their season | **PASS** | 0 bad dates. |
| L-04 Completed seasons have a full fixture structure | **INFO** | Unexpected: 0. Known curtailed/cancelled seasons: ['2019/20']. |
| L-05 No duplicate rows or self-matches | **PASS** | 0 rows. |
| L-06 Full-time result letter agrees with goals | **PASS** | 0 mismatches. |
| L-07 Half-time letter agrees with half-time goals; HT ≤ FT | **PASS** | 0 rows. |
| L-08 Counts non-negative; shots on target ≤ shots | **PASS** | 0 negative, 0 SOT > shots (kept; excluded from shot analyses only). |
| L-09 Field coverage by season (an analysis uses only seasons where its fields are ≥98% complete) | **INFO** | half_time: 1995/96–2026/27; shots: 2000/01–2026/27; corners: 2000/01–2026/27; fouls: 2000/01–2026/27; cards: 2000/01–2026/27; referee: 2000/01–2011/12, 2013/14–2026/27; closing_odds: 2019/20–2026/27. 7 scattered missing values inside covered seasons (left missing, never imputed). |
| L-10 Cross-check against openfootball (CC0) | **PASS** | 5 seasons; full-time 866/866 agree; half-time 803/803; dates differ in 0; 0 openfootball play-off matches left out (not league games); 15 team names mapped by fixture matching, 0 unmapped; 0 completed-season FD matches without an openfootball fixture. Disagreements by kind: none. Football-Data is kept as the source of truth (spot checks of disagreements found it correct); match-level lists on the site use only results both sources agree on. |
| L-13 Every row belongs to this division (Div column) | **PASS** | All rows carry this league's division code. |
| L-12 Same club under two Football-Data spellings merged (footy/corrections.TEAM_ALIASES) | **PASS** | No aliases for this league. |
| L-11 Crowd periods applied (researched windows) | **INFO** | 2020/21: closed 228 |

### Bundesliga (`D1`)

| Check | Status | Detail |
|---|---|---|
| L-01 Season files obtained | **PASS** | 34 seasons parsed (1993/94–2026/27); not published by the source before 1993/94. |
| L-02 No record discarded; no analysis column cut off or non-numeric | **INFO** | 10,188 records. Empty extra fields trimmed in 3382 rows. Short rows only missing betting-odds columns: {'2002/03': ['B365<2.5', 'B365>2.5']}. Values sitting in unnamed columns (kept in _unnamed_fields; odds-like, analysis columns unaffected): none. |
| L-03 Dates parse and fall inside their season | **PASS** | 0 bad dates. |
| L-04 Completed seasons have a full fixture structure | **PASS** | Unexpected: 0. Known curtailed/cancelled seasons: none. |
| L-05 No duplicate rows or self-matches | **PASS** | 0 rows. |
| L-06 Full-time result letter agrees with goals | **PASS** | 0 mismatches. |
| L-07 Half-time letter agrees with half-time goals; HT ≤ FT | **PASS** | 0 rows. |
| L-08 Counts non-negative; shots on target ≤ shots | **PASS** | 0 negative, 0 SOT > shots (kept; excluded from shot analyses only). |
| L-09 Field coverage by season (an analysis uses only seasons where its fields are ≥98% complete) | **INFO** | half_time: 1995/96–2026/27; shots: 2000/01–2001/02, 2006/07–2026/27; corners: 2000/01–2001/02, 2003/04–2026/27; fouls: 2000/01–2001/02, 2003/04–2026/27; cards: 2000/01–2001/02, 2003/04–2026/27; referee: 2000/01–2001/02; closing_odds: 2019/20–2026/27. 6 scattered missing values inside covered seasons (left missing, never imputed). |
| L-10 Cross-check against openfootball (CC0) | **PASS** | 17 seasons; full-time 4,932/4,932 agree; half-time 4,642/4,642; dates differ in 0; 0 openfootball play-off matches left out (not league games); 40 team names mapped by fixture matching, 0 unmapped; 0 completed-season FD matches without an openfootball fixture. Disagreements by kind: none. Football-Data is kept as the source of truth (spot checks of disagreements found it correct); match-level lists on the site use only results both sources agree on. |
| L-13 Every row belongs to this division (Div column) | **PASS** | All rows carry this league's division code. |
| L-12 Same club under two Football-Data spellings merged (footy/corrections.TEAM_ALIASES) | **INFO** | Rows renamed: {"M'Gladbach -> M'gladbach": 34, 'Dusseldorf -> Fortuna Dusseldorf': 68} |
| L-11 Crowd periods applied (researched windows) | **INFO** | 2019/20: closed 82; 2020/21: closed 253, limited 53; 2021/22: limited 306 |

### La Liga (`SP1`)

| Check | Status | Detail |
|---|---|---|
| L-01 Season files obtained | **PASS** | 34 seasons parsed (1993/94–2026/27); not published by the source before 1993/94. |
| L-02 No record discarded; no analysis column cut off or non-numeric | **INFO** | 12,833 records. Empty extra fields trimmed in 3584 rows. Short rows only missing betting-odds columns: {'2001/02': ['WHA', 'WHD', 'WHH'], '2002/03': ['B365<2.5', 'B365>2.5']}. Values sitting in unnamed columns (kept in _unnamed_fields; odds-like, analysis columns unaffected): none. |
| L-03 Dates parse and fall inside their season | **PASS** | 0 bad dates. |
| L-04 Completed seasons have a full fixture structure | **PASS** | Unexpected: 0. Known curtailed/cancelled seasons: none. |
| L-05 No duplicate rows or self-matches | **PASS** | 0 rows. |
| L-06 Full-time result letter agrees with goals | **PASS** | 0 mismatches. |
| L-07 Half-time letter agrees with half-time goals; HT ≤ FT | **PASS** | 0 rows. |
| L-08 Counts non-negative; shots on target ≤ shots | **PASS** | 0 negative, 0 SOT > shots (kept; excluded from shot analyses only). |
| L-09 Field coverage by season (an analysis uses only seasons where its fields are ≥98% complete) | **INFO** | half_time: 1995/96–2026/27; shots: 2005/06–2026/27; corners: 2005/06–2026/27; fouls: 2005/06–2026/27; cards: 2005/06–2026/27; referee: not available; closing_odds: 2019/20–2026/27. 2 scattered missing values inside covered seasons (left missing, never imputed). |
| L-10 Cross-check against openfootball (CC0) | **PASS** | 15 seasons; full-time 5,379/5,379 agree; half-time 4,980/4,981; dates differ in 0; 0 openfootball play-off matches left out (not league games); 44 team names mapped by fixture matching, 0 unmapped; 0 completed-season FD matches without an openfootball fixture. Disagreements by kind: none. Football-Data is kept as the source of truth (spot checks of disagreements found it correct); match-level lists on the site use only results both sources agree on. |
| L-13 Every row belongs to this division (Div column) | **PASS** | All rows carry this league's division code. |
| L-12 Same club under two Football-Data spellings merged (footy/corrections.TEAM_ALIASES) | **INFO** | Rows renamed: {'Villareal -> Villarreal': 38} |
| L-11 Crowd periods applied (researched windows) | **INFO** | 2019/20: closed 110; 2020/21: closed 360, limited 20; 2021/22: limited 380 |

### Serie A (`I1`)

| Check | Status | Detail |
|---|---|---|
| L-01 Season files obtained | **PASS** | 34 seasons parsed (1993/94–2026/27); not published by the source before 1993/94. |
| L-02 No record discarded; no analysis column cut off or non-numeric | **INFO** | 11,846 records. Empty extra fields trimmed in 3208 rows. Short rows only missing betting-odds columns: {'2002/03': ['B365<2.5', 'B365>2.5']}. Values sitting in unnamed columns (kept in _unnamed_fields; odds-like, analysis columns unaffected): none. |
| L-03 Dates parse and fall inside their season | **PASS** | 0 bad dates. |
| L-04 Completed seasons have a full fixture structure | **PASS** | Unexpected: 0. Known curtailed/cancelled seasons: none. |
| L-05 No duplicate rows or self-matches | **PASS** | 0 rows. |
| L-06 Full-time result letter agrees with goals | **PASS** | 0 mismatches. |
| L-07 Half-time letter agrees with half-time goals; HT ≤ FT | **PASS** | 0 rows. |
| L-08 Counts non-negative; shots on target ≤ shots | **WARN** | 0 negative, 1 SOT > shots (kept; excluded from shot analyses only). |
| L-09 Field coverage by season (an analysis uses only seasons where its fields are ≥98% complete) | **INFO** | half_time: 1995/96–2026/27; shots: 2006/07–2026/27; corners: 2006/07–2026/27; fouls: 2006/07–2026/27; cards: 2005/06–2026/27; referee: 2005/06–2006/07; closing_odds: 2019/20–2026/27. 7 scattered missing values inside covered seasons (left missing, never imputed). |
| L-10 Cross-check against openfootball (CC0) | **WARN** | 14 seasons; full-time 4,979/4,980 agree; half-time 4,634/4,637; dates differ in 0; 0 openfootball play-off matches left out (not league games); 47 team names mapped by fixture matching, 0 unmapped; 0 completed-season FD matches without an openfootball fixture. Disagreements by kind: {'awarded_result': 1}. Football-Data is kept as the source of truth (spot checks of disagreements found it correct); match-level lists on the site use only results both sources agree on. |
| L-13 Every row belongs to this division (Div column) | **PASS** | All rows carry this league's division code. |
| L-12 Same club under two Football-Data spellings merged (footy/corrections.TEAM_ALIASES) | **PASS** | No aliases for this league. |
| L-11 Crowd periods applied (researched windows) | **INFO** | 2019/20: closed 124; 2020/21: closed 333, limited 47; 2021/22: limited 380 |

### Ligue 1 (`F1`)

| Check | Status | Detail |
|---|---|---|
| L-01 Season files obtained | **PASS** | 34 seasons parsed (1993/94–2026/27); not published by the source before 1993/94. |
| L-02 No record discarded; no analysis column cut off or non-numeric | **PASS** | 11,946 records. Empty extra fields trimmed in 3387 rows. Short rows only missing betting-odds columns: none. Values sitting in unnamed columns (kept in _unnamed_fields; odds-like, analysis columns unaffected): none. |
| L-03 Dates parse and fall inside their season | **PASS** | 0 bad dates. |
| L-04 Completed seasons have a full fixture structure | **INFO** | Unexpected: 0. Known curtailed/cancelled seasons: ['2019/20']. |
| L-05 No duplicate rows or self-matches | **PASS** | 0 rows. |
| L-06 Full-time result letter agrees with goals | **PASS** | 0 mismatches. |
| L-07 Half-time letter agrees with half-time goals; HT ≤ FT | **PASS** | 0 rows. |
| L-08 Counts non-negative; shots on target ≤ shots | **PASS** | 0 negative, 0 SOT > shots (kept; excluded from shot analyses only). |
| L-09 Field coverage by season (an analysis uses only seasons where its fields are ≥98% complete) | **INFO** | half_time: 1998/99–2026/27; shots: 2005/06–2026/27; corners: 2006/07–2026/27; fouls: 2007/08–2026/27; cards: 2005/06–2026/27; referee: not available; closing_odds: 2019/20–2026/27. 8 scattered missing values inside covered seasons (left missing, never imputed). |
| L-10 Cross-check against openfootball (CC0) | **WARN** | 13 seasons; full-time 4,280/4,281 agree; half-time 3,964/3,964; dates differ in 0; 0 openfootball play-off matches left out (not league games); 42 team names mapped by fixture matching, 0 unmapped; 0 completed-season FD matches without an openfootball fixture. Disagreements by kind: {'awarded_result': 1}. Football-Data is kept as the source of truth (spot checks of disagreements found it correct); match-level lists on the site use only results both sources agree on. |
| L-13 Every row belongs to this division (Div column) | **PASS** | All rows carry this league's division code. |
| L-12 Same club under two Football-Data spellings merged (footy/corrections.TEAM_ALIASES) | **PASS** | No aliases for this league. |
| L-11 Crowd periods applied (researched windows) | **INFO** | 2020/21: closed 281, limited 99; 2021/22: limited 380 |

### Eredivisie (`N1`)

| Check | Status | Detail |
|---|---|---|
| L-01 Season files obtained | **PASS** | 34 seasons parsed (1993/94–2026/27); not published by the source before 1993/94. |
| L-02 No record discarded; no analysis column cut off or non-numeric | **INFO** | 10,141 records. Empty extra fields trimmed in 3574 rows. Short rows only missing betting-odds columns: {'2002/03': ['GB<2.5', 'GB>2.5']}. Values sitting in unnamed columns (kept in _unnamed_fields; odds-like, analysis columns unaffected): none. |
| L-03 Dates parse and fall inside their season | **PASS** | 0 bad dates. |
| L-04 Completed seasons have a full fixture structure | **INFO** | Unexpected: 0. Known curtailed/cancelled seasons: ['2019/20']. |
| L-05 No duplicate rows or self-matches | **PASS** | 0 rows. |
| L-06 Full-time result letter agrees with goals | **PASS** | 0 mismatches. |
| L-07 Half-time letter agrees with half-time goals; HT ≤ FT | **PASS** | 0 rows. |
| L-08 Counts non-negative; shots on target ≤ shots | **PASS** | 0 negative, 0 SOT > shots (kept; excluded from shot analyses only). |
| L-09 Field coverage by season (an analysis uses only seasons where its fields are ≥98% complete) | **INFO** | half_time: 1997/98–2026/27; shots: 2017/18–2026/27; corners: 2017/18–2026/27; fouls: 2017/18–2026/27; cards: 2017/18–2026/27; referee: not available; closing_odds: 2019/20–2026/27. 4 scattered missing values inside covered seasons (left missing, never imputed). |
| L-10 Cross-check against openfootball (CC0) | **WARN** | 9 seasons; full-time 2,435/2,436 agree; half-time 2,316/2,316; dates differ in 1; 0 openfootball play-off matches left out (not league games); 36 team names mapped by fixture matching, 0 unmapped; 0 completed-season FD matches without an openfootball fixture. Disagreements by kind: {'isolated': 1}. Football-Data is kept as the source of truth (spot checks of disagreements found it correct); match-level lists on the site use only results both sources agree on. |
| L-13 Every row belongs to this division (Div column) | **PASS** | All rows carry this league's division code. |
| L-12 Same club under two Football-Data spellings merged (footy/corrections.TEAM_ALIASES) | **INFO** | Rows renamed: {'Roda JC -> Roda': 578, 'Sparta -> Sparta Rotterdam': 476} |
| L-11 Crowd periods applied (researched windows) | **INFO** | 2020/21: closed 235, limited 71; 2021/22: limited 306 |

### Primeira Liga (`P1`)

| Check | Status | Detail |
|---|---|---|
| L-01 Season files obtained | **PASS** | 34 seasons parsed (1993/94–2026/27); not published by the source before 1993/94. |
| L-02 No record discarded; no analysis column cut off or non-numeric | **INFO** | 9,362 records. Empty extra fields trimmed in 3547 rows. Short rows only missing betting-odds columns: none. Values sitting in unnamed columns (kept in _unnamed_fields; odds-like, analysis columns unaffected): {'2003/04': [181]}. |
| L-03 Dates parse and fall inside their season | **PASS** | 0 bad dates. |
| L-04 Completed seasons have a full fixture structure | **PASS** | Unexpected: 0. Known curtailed/cancelled seasons: none. |
| L-05 No duplicate rows or self-matches | **PASS** | 0 rows. |
| L-06 Full-time result letter agrees with goals | **PASS** | 0 mismatches. |
| L-07 Half-time letter agrees with half-time goals; HT ≤ FT | **PASS** | 0 rows. |
| L-08 Counts non-negative; shots on target ≤ shots | **PASS** | 0 negative, 0 SOT > shots (kept; excluded from shot analyses only). |
| L-09 Field coverage by season (an analysis uses only seasons where its fields are ≥98% complete) | **INFO** | half_time: 1998/99–2026/27; shots: 2017/18–2026/27; corners: 2017/18–2026/27; fouls: 2017/18–2026/27; cards: 2017/18–2026/27; referee: not available; closing_odds: 2019/20–2026/27. |
| L-10 Cross-check against openfootball (CC0) | **WARN** | 9 seasons; full-time 2,508/2,510 agree; half-time 2,337/2,337; dates differ in 0; 0 openfootball play-off matches left out (not league games); 36 team names mapped by fixture matching, 0 unmapped; 0 completed-season FD matches without an openfootball fixture. Disagreements by kind: {'isolated': 2}. Football-Data is kept as the source of truth (spot checks of disagreements found it correct); match-level lists on the site use only results both sources agree on. |
| L-13 Every row belongs to this division (Div column) | **WARN** | Files holding another division's data were set aside (not part of this league): {'1993/94': {'SP1': 380}} |
| L-12 Same club under two Football-Data spellings merged (footy/corrections.TEAM_ALIASES) | **INFO** | Rows renamed: {'Campomaior -> Campomaiorense': 34, 'Desp. Chaves -> Chaves': 136, 'Madeira -> Uniao Madeira': 34} |
| L-11 Crowd periods applied (researched windows) | **INFO** | 2019/20: closed 90; 2020/21: closed 295, limited 11; 2021/22: limited 306 |
