"""Multi-league data layer: download, parse, label, validate, cross-check.

Reuses the audited Milestone 1 parsers (football_data.parse_season,
openfootball.parse_season) unchanged. The Premier League path used by the
college notebook is untouched; tests check that this layer reproduces it.

Team names: Football-Data spellings are canonical. openfootball names are
mapped by MATCHING FIXTURES (same season, date and score), not by fuzzy text:
each openfootball name is assigned the Football-Data name it co-occurs with
in at least 3 matched fixtures and at least 80% of its matches. Anything
weaker stays unmapped and is reported.
"""
import collections
import json
from concurrent.futures import ThreadPoolExecutor

import numpy as np
import pandas as pd

from . import config, download, football_data, openfootball, prepare
from .leagues import DEC2020, LEAGUES, League, crowd_labels, season_window

FD_URL = "https://www.football-data.co.uk/mmz4281/{code}/{league}.csv"
OF_URL = "https://raw.githubusercontent.com/openfootball/football.json/master/{folder}/{file}.json"
YEARS = list(range(config.FIRST_START_YEAR, config.CURRENT_START_YEAR + 1))


def fd_path(lg: League, y: int):
    return config.RAW_DIR / "football-data" / f"{lg.code}_{config.fd_code(y)}.csv"


def of_path(lg: League, y: int, full=False):
    return config.RAW_DIR / "openfootball" / f"{lg.of_code.replace('.', '')}{'-full' if full else ''}_{config.of_folder(y)}.json"


# ------------------------------------------------------------------ download
def download_all(leagues=None, refresh_all=False, workers=12) -> dict:
    manifest = download.load_manifest()
    jobs = []
    for lg in (leagues or LEAGUES.values()):
        for y in YEARS:
            force = refresh_all or y == config.CURRENT_START_YEAR
            jobs.append((FD_URL.format(code=config.fd_code(y), league=lg.code), fd_path(lg, y), force))
            if lg.of_code and y >= 2010:
                jobs.append((OF_URL.format(folder=config.of_folder(y), file=lg.of_code), of_path(lg, y), force))
        if lg.of_code:   # goal-minute files (only some leagues/seasons exist)
            jobs.append((OF_URL.format(folder="2025-26", file=lg.of_code + "-full"), of_path(lg, 2025, True), refresh_all))
    with ThreadPoolExecutor(workers) as ex:
        list(ex.map(lambda j: download.fetch(j[0], j[1], j[2], manifest), jobs))
    manifest["_football_data_page"] = download.fetch_fd_last_updated()
    download.save_manifest(manifest)
    return manifest


def availability(manifest: dict, path) -> str:
    """'ok' | 'absent' (404: the source has no such file) | 'failed'."""
    e = manifest.get(str(path.relative_to(config.ROOT)), {})
    if e.get("status") in ("downloaded", "cached", "stale_cache") and path.exists():
        return "ok"
    return "absent" if "404" in str(e.get("error", "")) else "failed"


# ------------------------------------------------------------------ parse + label
def load_league(lg: League) -> tuple[pd.DataFrame, dict]:
    frames, notes = [], {}
    for y in YEARS:
        p = fd_path(lg, y)
        if p.exists() and p.stat().st_size > 200:
            df, n = football_data.parse_season(p.read_bytes(), y, p.name)
            frames.append(df); notes[y] = n
    if not frames:
        return pd.DataFrame(), notes
    fd = pd.concat(frames, ignore_index=True)
    # a file that holds another division's data (Div column) is not this league: set aside and reported (L-13)
    wrong = fd.Div.notna() & (fd.Div != lg.code)
    for y in notes:
        notes[y]["wrong_division_rows"] = {}
    if wrong.any():
        for (y, dv), n in fd[wrong].groupby(["start_year", "Div"]).size().items():
            notes[int(y)]["wrong_division_rows"][dv] = int(n)
        fd = fd[~wrong].reset_index(drop=True)
    from . import corrections
    fd = corrections.apply(fd, lg.code)
    fd, aliased = corrections.apply_aliases(fd, lg.code)
    for y in notes:
        notes[y]["team_aliases"] = aliased if y == min(notes) else {}
    m = prepare.add_derived(fd)
    m["league"] = lg.code
    m["crowd"] = crowd_labels(lg, m.date)
    m["dec2020"] = m.date.between(*DEC2020) if lg.country == "England" else False
    return m, notes


def load_of_league(lg: League) -> tuple[pd.DataFrame, dict]:
    frames, notes = [], {}
    for y in YEARS:
        if not lg.of_code:
            break
        p = of_path(lg, y)
        if p.exists():
            df, n = openfootball.parse_season(p.read_bytes(), y, p.name)
            frames.append(df); notes[y] = n
    of = pd.concat(frames, ignore_index=True) if frames else pd.DataFrame()
    if not of.empty:
        # play-off ties are not league matches and Football-Data does not include them
        txt = (of["stage"].fillna("") + " " + of["round"].fillna("")).str.lower()
        of["is_playoff"] = txt.str.contains(r"play-?offs?|final", regex=True)
    return of, notes


def derive_team_map(fd: pd.DataFrame, of: pd.DataFrame, min_votes=3, min_share=0.8, seed=None) -> tuple[dict, list]:
    """openfootball name -> Football-Data name, from fixtures matched on (season, date, score)."""
    if of.empty:
        return {}, []
    played = of[of.ft_home.notna()]
    key = ["start_year", "date", "ft_home", "ft_away"]
    f = fd.rename(columns={"FTHG": "ft_home", "FTAG": "ft_away"})[key + ["HomeTeam", "AwayTeam"]]
    j = played.merge(f, on=key, how="inner")
    # a (season, date, score) key shared by several fixtures is ambiguous: drop it
    j = j[~j.duplicated(key, keep=False)]
    votes = collections.defaultdict(collections.Counter)
    for _, r in j.iterrows():
        votes[r.home_raw][r.HomeTeam] += 1
        votes[r.away_raw][r.AwayTeam] += 1
    mapping, problems = dict(seed or {}), []
    for name, c in votes.items():
        if name in mapping:
            continue
        best, n = c.most_common(1)[0]
        if n >= min_votes and n / sum(c.values()) >= min_share:
            mapping[name] = best
        else:
            problems.append({"openfootball_name": name, "votes": dict(c.most_common(3))})
    # two openfootball names may legitimately map to one FD name (e.g. "Arsenal" / "Arsenal FC"), never the reverse
    for name in set(played.home_raw) | set(played.away_raw):
        if name not in mapping and not any(p["openfootball_name"] == name for p in problems):
            problems.append({"openfootball_name": name, "votes": {}})
    return mapping, problems


# ------------------------------------------------------------------ validation
def R(cid, title, status, detail, examples=None):
    return {"id": cid, "title": title, "status": status, "detail": detail, "examples": examples or []}


def validate_league(lg: League, m: pd.DataFrame, notes: dict, of: pd.DataFrame, manifest: dict) -> tuple[list, pd.DataFrame, dict]:
    out = []
    S = config.season_label
    m["qc_flags"] = ""

    def flag(mask, cid):
        m.loc[mask, "qc_flags"] = m.loc[mask, "qc_flags"].apply(lambda s: f"{s};{cid}" if s else cid)

    # files
    avail = {y: availability(manifest, fd_path(lg, y)) for y in YEARS}
    failed = [S(y) for y, a in avail.items() if a == "failed"]
    first = min(notes) if notes else None
    gaps = [S(y) for y in YEARS if first and y > first and y not in notes]
    out.append(R("L-01", "Season files obtained", "FAIL" if failed or gaps else "PASS",
                 f"{len(notes)} seasons parsed ({S(first)}–{S(max(notes))}); not published by the source before {S(first)}."
                 + (f" Download failures: {failed}." if failed else "") + (f" Gaps: {gaps}." if gaps else "")))
    # record accounting + unnamed fields + short rows + non-numeric
    bad_acct = [S(y) for y, n in notes.items() if (m.start_year == y).sum() + len(n["blank_lines"]) + sum(n.get("wrong_division_rows", {}).values()) != n["data_lines"]]
    ANALYSIS = set(config.CORE_COLS + config.HALF_TIME_COLS + config.STATS_COLS + ["AvgCH", "AvgCD", "AvgCA"])
    nonempty = {S(y): n["rows_with_nonempty_unnamed"][:10] for y, n in notes.items() if n["rows_with_nonempty_unnamed"]}
    cut = {S(y): sorted(n.get("short_rows_cut_cols", set())) for y, n in notes.items() if n["short_rows"]}
    cut_analysis = {s: [c for c in cols if c in ANALYSIS] for s, cols in cut.items() if any(c in ANALYSIS for c in cols)}
    nonnum = {S(y): {c: v[:5] for c, v in n["non_numeric_values"].items() if c in ANALYSIS} for y, n in notes.items()}
    nonnum = {k: v for k, v in nonnum.items() if v}
    trimmed = sum(n["rows_with_empty_unnamed"] for n in notes.values())
    hard = bool(bad_acct or cut_analysis or nonnum)
    out.append(R("L-02", "No record discarded; no analysis column cut off or non-numeric",
                 "FAIL" if hard else ("INFO" if cut or nonempty else "PASS"),
                 f"{len(m):,} records. Empty extra fields trimmed in {trimmed} rows. "
                 f"Short rows only missing betting-odds columns: {cut or 'none'}. "
                 f"Values sitting in unnamed columns (kept in _unnamed_fields; odds-like, analysis columns unaffected): {nonempty or 'none'}.",
                 [{"unbalanced": bad_acct, "analysis_cols_cut": cut_analysis, "non_numeric": nonnum}] if hard else []))
    # dates
    lo, hi = season_window(m.start_year)
    bad_date = m.date.isna() | ~m.date.between(lo, hi)
    flag(bad_date, "L-03")
    out.append(R("L-03", "Dates parse and fall inside their season", "FAIL" if bad_date.any() else "PASS",
                 f"{int(bad_date.sum())} bad dates.", m.loc[bad_date, ["season", "date_raw", "HomeTeam", "AwayTeam"]].astype(str).to_dict("records")[:20]))
    # structure per completed season
    struct_bad, short_known = [], []
    for y, g in m[m.complete].groupby("start_year"):
        teams = sorted(set(g.HomeTeam) | set(g.AwayTeam)); n = len(teams)
        played = pd.concat([g.HomeTeam, g.AwayTeam]).value_counts()
        if lg.fmt == "rr":
            pairs = g.groupby(["HomeTeam", "AwayTeam"]).size()
            ok = len(g) == n * (n - 1) and (pairs == 1).all()
        else:
            ok = played.nunique() == 1 and played.iloc[0] in (36, 38) and not g.duplicated(["date", "HomeTeam", "AwayTeam"]).any()
        if not ok:
            item = {"season": S(y), "teams": n, "matches": len(g), "games_per_team": sorted(set(played.tolist()))}
            (short_known if y in lg.known_short_seasons else struct_bad).append(
                {**item, "note": lg.known_short_seasons.get(y, "")})
    out.append(R("L-04", "Completed seasons have a full fixture structure", "FAIL" if struct_bad else ("INFO" if short_known else "PASS"),
                 f"Unexpected: {len(struct_bad)}. Known curtailed/cancelled seasons: {[s['season'] for s in short_known] or 'none'}.",
                 struct_bad + short_known))
    dup = m.duplicated(["start_year", "date", "HomeTeam", "AwayTeam"], keep=False) | (m.HomeTeam == m.AwayTeam)
    flag(dup, "L-05")
    out.append(R("L-05", "No duplicate rows or self-matches", "FAIL" if dup.any() else "PASS", f"{int(dup.sum())} rows.",
                 m.loc[dup, ["season", "date_raw", "HomeTeam", "AwayTeam"]].astype(str).to_dict("records")[:20]))
    # logic
    def mismatch(letter, h, a):
        imp = np.select([h > a, h < a, h == a], ["H", "A", "D"], "?")
        return (letter.astype(str) != imp) | letter.isna() | h.isna() | a.isna()
    ft_bad = mismatch(m.FTR, m.FTHG, m.FTAG)
    has_ht = m.HTHG.notna() & m.HTAG.notna() if "HTHG" in m else pd.Series(False, index=m.index)
    ht_bad = has_ht & (mismatch(m.HTR, m.HTHG, m.HTAG) | (m.HTHG > m.FTHG) | (m.HTAG > m.FTAG))
    flag(ft_bad, "L-06"); flag(ht_bad, "L-07")
    out.append(R("L-06", "Full-time result letter agrees with goals", "FAIL" if ft_bad.any() else "PASS", f"{int(ft_bad.sum())} mismatches.",
                 m.loc[ft_bad, ["season", "date_raw", "HomeTeam", "AwayTeam", "FTHG", "FTAG", "FTR"]].astype(str).to_dict("records")[:20]))
    out.append(R("L-07", "Half-time letter agrees with half-time goals; HT ≤ FT", "FAIL" if ht_bad.any() else "PASS", f"{int(ht_bad.sum())} rows.",
                 m.loc[ht_bad, ["season", "date_raw", "HomeTeam", "AwayTeam", "HTHG", "HTAG", "HTR", "FTHG", "FTAG"]].astype(str).to_dict("records")[:20]))
    stat_cols = [c for c in config.INT_COLS if c in m]
    neg = (m[stat_cols] < 0).fillna(False).any(axis=1)
    sot = ~m.shots_valid
    flag(neg | sot, "L-08")
    out.append(R("L-08", "Counts non-negative; shots on target ≤ shots", "FAIL" if neg.any() else ("WARN" if sot.any() else "PASS"),
                 f"{int(neg.sum())} negative, {int(sot.sum())} SOT > shots (kept; excluded from shot analyses only).",
                 m.loc[neg | sot, ["season", "date_raw", "HomeTeam", "AwayTeam", "HS", "HST", "AS", "AST"]].astype(str).to_dict("records")[:30]))
    # field coverage: first full season per field group, and holes afterwards
    groups = {"half_time": ["HTHG", "HTAG"], "shots": ["HS", "AS", "HST", "AST"], "corners": ["HC", "AC"],
              "fouls": ["HF", "AF"], "cards": ["HY", "AY", "HR", "AR"], "referee": ["Referee"], "closing_odds": ["AvgCH", "AvgCD", "AvgCA"]}
    coverage, holes = {}, []
    for gname, cols in groups.items():
        if not all(c in m for c in cols):
            coverage[gname] = []
            continue
        per = m.groupby("start_year")[cols].apply(lambda d: d.notna().all(axis=1).mean())
        coverage[gname] = [int(y) for y in per[per >= 0.98].index]          # season usable for this field
        for y in coverage[gname]:
            if per[y] < 1:
                holes.append({"field": gname, "season": S(y), "missing_rows": int(round((1 - per[y]) * (m.start_year == y).sum()))})

    def ranges(ys):
        if not ys:
            return "not available"
        out_, start = [], ys[0]
        for a, b in zip(ys, ys[1:] + [None]):
            if b != a + 1:
                out_.append(S(start) if start == a else f"{S(start)}–{S(a)}"); start = b
        return ", ".join(out_)
    out.append(R("L-09", "Field coverage by season (an analysis uses only seasons where its fields are ≥98% complete)",
                 "INFO", "; ".join(f"{k}: {ranges(v)}" for k, v in coverage.items())
                 + (f". {sum(h['missing_rows'] for h in holes)} scattered missing values inside covered seasons (left missing, never imputed)." if holes else "."),
                 holes[:40]))
    # cross-source
    xs_stats = {"of_seasons": 0, "compared": 0, "ft_agree": 0, "ht_compared": 0, "ht_agree": 0, "date_diff": 0}
    from .teams import OPENFOOTBALL_TO_CANONICAL
    seed = {k: v for k, v in OPENFOOTBALL_TO_CANONICAL.items() if v in set(m.HomeTeam)} if lg.country == "England" else None
    mapping, problems = derive_team_map(m, of[~of.is_playoff] if not of.empty else of, seed=seed)
    if of.empty:
        out.append(R("L-10", "Cross-check against openfootball", "INFO", "openfootball has no files for this league."))
    else:
        n_playoff = int(of.is_playoff.sum())
        o = of[~of.is_playoff].copy()
        o["HomeTeam"], o["AwayTeam"] = o.home_raw.map(mapping), o.away_raw.map(mapping)
        j = m[m.start_year.isin(o.start_year.unique())].merge(
            o[["start_year", "HomeTeam", "AwayTeam", "date", "ft_home", "ft_away", "ht_home", "ht_away", "score_format"]].rename(columns={"date": "of_date"}),
            on=["start_year", "HomeTeam", "AwayTeam"], how="left", indicator=True)
        if lg.fmt == "split":   # repeated pairings: also require the same date to pair rows
            j = j[(j._merge == "left_only") | (j.of_date == j.date)]
        both = j.FTHG.notna() & j.ft_home.notna()
        ft_ok = both & (j.FTHG == j.ft_home) & (j.FTAG == j.ft_away)
        htb = both & j.ht_home.notna() & j.HTHG.notna()
        ht_ok = htb & (j.HTHG == j.ht_home) & (j.HTAG == j.ht_away)
        xs_stats = {"of_seasons": int(o.start_year.nunique()), "compared": int(both.sum()), "ft_agree": int(ft_ok.sum()),
                    "playoff_excluded": n_playoff,
                    "ht_compared": int(htb.sum()), "ht_agree": int(ht_ok.sum()),
                    "date_diff": int((both & (j.of_date != j.date)).sum())}
        mism = j[both & ~ft_ok][["season", "date", "HomeTeam", "AwayTeam", "FTHG", "FTAG", "ft_home", "ft_away"]]
        unmatched = int((j.start_year.isin(o.start_year.unique()) & j._merge.eq("left_only") & j.complete).sum())
        # classify each disagreement (Football-Data stays the source of truth in every case)
        per_season = mism.groupby("season").size()
        AW = ((3, 0), (0, 3))
        def kind(r):
            if per_season.get(r.season, 0) >= 10:
                return "openfootball_block"    # a run of wrong openfootball results in one season
            if ((r.ft_home, r.ft_away) in AW) != ((r.FTHG, r.FTAG) in AW):
                return "awarded_result"        # one source holds the awarded 3-0, the other the score on the pitch
            return "isolated"
        mism = mism.assign(kind=[kind(r) for r in mism.itertuples()])
        xs_stats["mismatch_kinds"] = mism.kind.value_counts().to_dict()
        xs_stats["mismatch_by_season"] = {k: int(v) for k, v in per_season.items()}
        rate = len(mism) / max(1, xs_stats["compared"])
        status = "PASS" if not len(mism) and not problems and not unmatched else ("WARN" if rate <= 0.02 and not unmatched else "FAIL")
        out.append(R("L-10", "Cross-check against openfootball (CC0)", status,
                     f"{xs_stats['of_seasons']} seasons; full-time {xs_stats['ft_agree']:,}/{xs_stats['compared']:,} agree; "
                     f"half-time {xs_stats['ht_agree']:,}/{xs_stats['ht_compared']:,}; dates differ in {xs_stats['date_diff']}; "
                     f"{n_playoff} openfootball play-off matches left out (not league games); "
                     f"{len(mapping)} team names mapped by fixture matching, {len(problems)} unmapped; "
                     f"{unmatched} completed-season FD matches without an openfootball fixture. "
                     f"Disagreements by kind: {xs_stats['mismatch_kinds'] or 'none'}. "
                     f"Football-Data is kept as the source of truth (spot checks of disagreements found it correct); "
                     f"match-level lists on the site use only results both sources agree on.",
                     mism.astype(str).to_dict("records")[:30] + problems[:20]))
    wd = {S(y): n["wrong_division_rows"] for y, n in notes.items() if n.get("wrong_division_rows")}
    out.append(R("L-13", "Every row belongs to this division (Div column)", "WARN" if wd else "PASS",
                 f"Files holding another division's data were set aside (not part of this league): {wd}" if wd
                 else "All rows carry this league's division code."))
    al = next((n["team_aliases"] for n in notes.values() if n.get("team_aliases")), {})
    out.append(R("L-12", "Same club under two Football-Data spellings merged (footy/corrections.TEAM_ALIASES)",
                 "INFO" if al else "PASS", f"Rows renamed: {al}" if al else "No aliases for this league."))
    # crowd labels
    cl = m.groupby(["start_year", "crowd"]).size().unstack(fill_value=0)
    cl = cl[[c for c in ("closed", "limited") if c in cl]]
    cl = cl[(cl > 0).any(axis=1)] if len(cl.columns) else cl
    out.append(R("L-11", "Crowd periods applied (researched windows)", "INFO",
                 "; ".join(f"{S(y)}: " + ", ".join(f"{c} {int(v)}" for c, v in r.items() if v) for y, r in cl.iterrows()) or "none"))
    m["cross_checked"] = "not_available"
    if not of.empty:
        k = lambda d: list(zip(d.start_year.astype(int), d.date, d.HomeTeam, d.AwayTeam))
        agreed, disagree = set(k(j[ft_ok])), set(k(j[both & ~ft_ok]))
        m["cross_checked"] = ["agree" if x in agreed else ("disagree" if x in disagree else "not_available") for x in k(m)]
    meta = {"coverage": coverage, "cross_source": xs_stats, "team_map": mapping, "unmapped": problems,
            "mismatches": (mism.astype(str).to_dict("records") if not of.empty else []),
            "seasons": [int(y) for y in sorted(notes)]}
    return out, m, meta


def run(leagues=None, refresh=False, download_first=True) -> dict:
    manifest = download_all(leagues, refresh) if download_first else download.load_manifest()
    results = {}
    for lg in (leagues or LEAGUES.values()):
        m, notes = load_league(lg)
        of, _ = load_of_league(lg)
        checks, m, meta = validate_league(lg, m, notes, of, manifest)
        results[lg.code] = {"league": lg, "matches": m, "of": of, "checks": checks, "meta": meta}
    return results
