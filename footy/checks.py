"""Validation checks. Each check returns one result dict:

    {"id", "title", "status", "detail", "examples"}

status meanings:
    PASS  the check ran and found nothing wrong
    INFO  a known source quirk that the pipeline handled; nothing was lost
    WARN  something worth knowing that doesn't make the data wrong (e.g. a
          date disagreement between the sources)
    FAIL  the data breaks a rule, or the two sources disagree on a result;
          the affected rows are kept and listed as unresolved

FD checks also add the check ID to the `qc_flags` column of each affected
row, so no row is removed and every flagged row can be traced.
"""
import pandas as pd

from . import config


def result(check_id, title, status, detail, examples=None):
    return {"id": check_id, "title": title, "status": status, "detail": detail,
            "examples": examples or []}


def _rows(df, mask, cols):
    """Small list of dicts describing offending rows, for the report."""
    keep = [c for c in ["season", "source_line", "date_raw", "HomeTeam", "AwayTeam"] + cols if c in df.columns]
    return df.loc[mask, keep].astype(str).to_dict("records")


def _flag(df, mask, check_id):
    df.loc[mask, "qc_flags"] = df.loc[mask, "qc_flags"].apply(lambda s: f"{s};{check_id}" if s else check_id)


def _complete(df):
    return df["start_year"] != config.CURRENT_START_YEAR


# ============================================================ Football-Data
def check_football_data(fd: pd.DataFrame, notes: dict, manifest: dict) -> list[dict]:
    """`fd` is all seasons concatenated; `notes` maps start_year -> parser notes."""
    out = []
    fd["qc_flags"] = ""

    # FD-01 every season file was obtained and parsed
    missing = [config.season_label(y) for y in config.SEASONS if y not in notes]
    stale = [k for k, v in manifest.items() if k.startswith("data/raw/football-data") and v.get("status") == "stale_cache"]
    out.append(result("FD-01", "Every season file obtained and parsed",
                      "FAIL" if missing else ("WARN" if stale else "PASS"),
                      f"{len(notes)}/{len(config.SEASONS)} season files parsed."
                      + (f" Missing: {missing}." if missing else "")
                      + (f" Refresh failed, older cached copy used: {stale}." if stale else "")))

    # FD-02 record accounting: every non-blank line became exactly one record
    acct = []
    for y, n in sorted(notes.items()):
        recs = int((fd["start_year"] == y).sum())
        acct.append({"season": config.season_label(y), "data_lines": n["data_lines"],
                     "records": recs, "blank_lines": len(n["blank_lines"]),
                     "balanced": recs + len(n["blank_lines"]) == n["data_lines"]})
    bad = [a for a in acct if not a["balanced"]]
    blanks = sum(a["blank_lines"] for a in acct)
    out.append(result("FD-02", "No record discarded (records + blank lines = data lines)",
                      "FAIL" if bad else "PASS",
                      f"{len(fd)} records from {sum(a['data_lines'] for a in acct)} data lines; "
                      f"{blanks} fully blank lines (all commas, no values) were not counted as matches.",
                      bad))

    # FD-03 unnamed / extra fields (the 2003/04 and 2004/05 issue)
    empty_unnamed = {config.season_label(y): n["rows_with_empty_unnamed"]
                     for y, n in notes.items() if n["rows_with_empty_unnamed"]}
    nonempty = [{"season": config.season_label(y), "lines": n["rows_with_nonempty_unnamed"][:20]}
                for y, n in notes.items() if n["rows_with_nonempty_unnamed"]]
    out.append(result("FD-03", "Rows with fields beyond / outside the named header",
                      "FAIL" if nonempty else "INFO",
                      "Rows whose unnamed fields were all empty (trimmed safely, nothing lost): "
                      f"{empty_unnamed}. Rows with non-empty unnamed fields (kept in `_unnamed_fields`): "
                      f"{len(nonempty)} seasons.", nonempty))

    # FD-04 short rows
    short = [{"season": config.season_label(y), "lines": n["short_rows"]} for y, n in notes.items() if n["short_rows"]]
    harmless = {config.season_label(y): n["short_rows_only_unnamed_missing"]
                for y, n in notes.items() if n["short_rows_only_unnamed_missing"]}
    out.append(result("FD-04", "Short rows: no named column cut off",
                      "FAIL" if short else ("INFO" if harmless else "PASS"),
                      f"Rows missing a named column: {sum(len(s['lines']) for s in short)}. "
                      f"Rows missing only unnamed trailing columns (nothing lost): {harmless or 'none'}.", short))

    # FD-05 encodings and BOMs
    enc = {}
    for y, n in sorted(notes.items()):
        enc.setdefault(n["encoding"], []).append(config.season_label(y))
    out.append(result("FD-05", "File encodings detected and decoded",
                      "INFO", "; ".join(f"{k} ({len(v)} files)" + ("" if k == "utf-8" else f": {v}")
                                        for k, v in enc.items()) + "; utf-8 = all other seasons."))

    # FD-06 text normalisation (non-breaking / repeated spaces)
    cleaned = [{"season": config.season_label(y), "line": l, "column": c, "raw": repr(v)}
               for y, n in sorted(notes.items()) for l, c, v in n["text_values_cleaned"]]
    out.append(result("FD-06", "Text values with non-breaking or repeated spaces normalised",
                      "INFO" if cleaned else "PASS",
                      f"{len(cleaned)} values normalised (shown in examples).", cleaned))

    # FD-07 required columns exist in each season
    gaps = []
    for y, n in sorted(notes.items()):
        miss = [c for c in config.required_cols(y) if c not in n["columns_present"]]
        if miss:
            gaps.append({"season": config.season_label(y), "missing_columns": miss})
    dup_hdr = {config.season_label(y): n["duplicate_header_names"] for y, n in notes.items() if n["duplicate_header_names"]}
    out.append(result("FD-07", "Required columns present (core 1993+, half-time 1995+, stats 2000+)",
                      "FAIL" if gaps else "PASS",
                      f"{len(gaps)} seasons missing a required column. Duplicate header names: {dup_hdr or 'none'}.",
                      gaps))

    # FD-08 dates parse and fall inside the season window (1 Jul -> 31 Jul next year)
    bad_date = fd["date"].isna()
    lo, hi = config.season_window(fd["start_year"])
    outside = fd["date"].notna() & ((fd["date"] < lo) | (fd["date"] > hi))
    _flag(fd, bad_date | outside, "FD-08")
    lengths = fd.groupby("season")["date_raw"].agg(lambda s: sorted(set(s.astype(str).str.len())))
    four = [s for s, l in lengths.items() if l == [10]]
    mixed = [s for s, l in lengths.items() if len(l) > 1]
    out.append(result("FD-08", "Dates parse and fall inside their season (1 Aug – 31 Jul)",
                      "FAIL" if (bad_date | outside).any() else "PASS",
                      f"{int(bad_date.sum())} unparseable, {int(outside.sum())} outside season window. "
                      f"dd/mm/yyyy seasons: {four}; all others dd/mm/yy; seasons mixing both: {mixed or 'none'}. "
                      "Each date is parsed by its own pattern.",
                      _rows(fd, bad_date | outside, ["date"])))

    # FD-09 non-numeric values in numeric columns
    nn = [{"season": config.season_label(y), "column": c, "values": v[:10]}
          for y, n in notes.items() for c, v in n["non_numeric_values"].items()]
    out.append(result("FD-09", "Numeric columns contain only numbers",
                      "FAIL" if nn else "PASS", f"{sum(len(x['values']) for x in nn)} non-numeric values.", nn))

    # FD-10 match counts per season
    counts = fd.groupby("start_year").size()
    wrong = []
    for y, c in counts.items():
        exp = config.expected_matches(y)
        if (y != config.CURRENT_START_YEAR and c != exp) or (y == config.CURRENT_START_YEAR and c > exp):
            wrong.append({"season": config.season_label(y), "matches": int(c), "expected": exp})
    cur = int(counts.get(config.CURRENT_START_YEAR, 0))
    out.append(result("FD-10", "Match count per season (462 for 22-team seasons, otherwise 380)",
                      "FAIL" if wrong else "PASS",
                      f"{len(counts) - (config.CURRENT_START_YEAR in counts)} complete seasons checked; "
                      f"current season {config.season_label(config.CURRENT_START_YEAR)} has {cur}/380 played "
                      "(partial by design).", wrong))

    # FD-11 team count and home/away balance in complete seasons
    unbalanced = []
    for y, g in fd[_complete(fd)].groupby("start_year"):
        n = config.expected_teams(y)
        home, away = g["HomeTeam"].value_counts(), g["AwayTeam"].value_counts()
        teams = set(home.index) | set(away.index)
        off = {t: (int(home.get(t, 0)), int(away.get(t, 0))) for t in teams
               if home.get(t, 0) != n - 1 or away.get(t, 0) != n - 1}
        if len(teams) != n or off:
            unbalanced.append({"season": config.season_label(y), "teams": len(teams), "expected": n, "off": off})
    out.append(result("FD-11", "Complete seasons: right number of teams, each plays n-1 home and n-1 away",
                      "FAIL" if unbalanced else "PASS", f"{len(unbalanced)} seasons unbalanced.", unbalanced))

    # FD-12 duplicates, self-matches, wrong division
    dup = fd.duplicated(["start_year", "HomeTeam", "AwayTeam"], keep=False)
    selfm = fd["HomeTeam"] == fd["AwayTeam"]
    wrong_div = fd["Div"] != "E0"
    _flag(fd, dup | selfm | wrong_div, "FD-12")
    out.append(result("FD-12", "No duplicate fixtures, self-matches or wrong division codes",
                      "FAIL" if (dup | selfm | wrong_div).any() else "PASS",
                      f"{int(dup.sum())} duplicate-fixture rows, {int(selfm.sum())} self-matches, "
                      f"{int(wrong_div.sum())} rows not marked E0.",
                      _rows(fd, dup | selfm | wrong_div, ["Div"])))

    # FD-13 / FD-14 result letters agree with the scores
    def letter_mismatch(letter, h, a):
        """True where the result letter disagrees with the goals, or anything is missing."""
        out = []
        for l, x, y in zip(letter, h, a):
            if pd.isna(l) or pd.isna(x) or pd.isna(y):
                out.append(True)
            else:
                out.append(l != ("H" if x > y else "A" if x < y else "D"))
        return pd.Series(out, index=letter.index)

    ft_bad = letter_mismatch(fd["FTR"], fd["FTHG"], fd["FTAG"])
    _flag(fd, ft_bad, "FD-13")
    out.append(result("FD-13", "FTR matches full-time goals",
                      "FAIL" if ft_bad.any() else "PASS", f"{int(ft_bad.sum())} mismatches.",
                      _rows(fd, ft_bad, ["FTHG", "FTAG", "FTR"])))

    has_ht = fd["start_year"] >= 1995
    ht_bad = has_ht & letter_mismatch(fd["HTR"], fd["HTHG"], fd["HTAG"])
    _flag(fd, ht_bad, "FD-14")
    out.append(result("FD-14", "HTR matches half-time goals (1995/96+)",
                      "FAIL" if ht_bad.any() else "PASS", f"{int(ht_bad.sum())} mismatches.",
                      _rows(fd, ht_bad, ["HTHG", "HTAG", "HTR"])))

    # FD-15 half-time goals can't exceed full-time goals
    ht_gt = has_ht & ((fd["HTHG"] > fd["FTHG"]) | (fd["HTAG"] > fd["FTAG"])).fillna(False)
    _flag(fd, ht_gt, "FD-15")
    out.append(result("FD-15", "Half-time goals ≤ full-time goals",
                      "FAIL" if ht_gt.any() else "PASS", f"{int(ht_gt.sum())} violations.",
                      _rows(fd, ht_gt, ["HTHG", "HTAG", "FTHG", "FTAG"])))

    # FD-16 stats are non-negative and shots on target ≤ shots
    stat_cols = [c for c in config.INT_COLS if c in fd.columns]
    neg = (fd[stat_cols] < 0).fillna(False).any(axis=1)
    sot = ((fd["HST"] > fd["HS"]) | (fd["AST"] > fd["AS"])).fillna(False)
    _flag(fd, neg | sot, "FD-16")
    out.append(result("FD-16", "Counts non-negative; shots on target ≤ shots",
                      "FAIL" if (neg | sot).any() else "PASS",
                      f"{int(neg.sum())} rows with negative counts, {int(sot.sum())} rows with SOT > shots.",
                      _rows(fd, neg | sot, ["HS", "HST", "AS", "AST"])))

    # FD-17 missing values in required columns (only where the column is required)
    miss = []
    for y, g in fd.groupby("start_year"):
        for c in config.required_cols(y):
            if c in g.columns and g[c].isna().any():
                m = g[c].isna()
                _flag(fd, fd.index.isin(g.index[m]), "FD-17")
                miss.append({"season": config.season_label(y), "column": c, "missing": int(m.sum()),
                             "lines": g.loc[m, "source_line"].tolist()[:10]})
    out.append(result("FD-17", "No missing values in required columns",
                      "FAIL" if miss else "PASS",
                      f"{sum(m['missing'] for m in miss)} missing values across {len(miss)} season/column pairs. "
                      "Not imputed.", miss))

    # FD-18 team names are known canonical names
    from .teams import CANONICAL_TEAMS
    names = set(fd["HomeTeam"].dropna()) | set(fd["AwayTeam"].dropna())
    unknown = sorted(names - CANONICAL_TEAMS)
    out.append(result("FD-18", "Team names are in the canonical list",
                      "FAIL" if unknown else "PASS",
                      f"{len(names)} distinct names; unknown: {unknown or 'none'}."))

    # FD-19 optional column availability (information for later milestones)
    avail = {}
    for c in config.OPTIONAL_COLS:
        yrs = [y for y, n in notes.items() if c in n["columns_present"]]
        avail[c] = f"{config.season_label(min(yrs))} → {config.season_label(max(yrs))} ({len(yrs)} seasons)" if yrs else "never"
    out.append(result("FD-19", "Optional columns available (not required)", "INFO",
                      "; ".join(f"{k}: {v}" for k, v in avail.items())))
    return out


# ============================================================ openfootball
def check_openfootball(of: pd.DataFrame, notes: dict, manifest: dict) -> list[dict]:
    out = []
    missing = [config.season_label(y) for y in config.OF_SEASONS if y not in notes]
    stale = [k for k, v in manifest.items() if k.startswith("data/raw/openfootball") and v.get("status") == "stale_cache"]
    wrong_n = [{"season": config.season_label(y), "fixtures": n["fixtures"]} for y, n in notes.items() if n["fixtures"] != 380]
    out.append(result("OF-01", "Every openfootball season obtained, 380 fixtures each",
                      "FAIL" if missing or wrong_n else ("WARN" if stale else "PASS"),
                      f"{len(notes)}/{len(config.OF_SEASONS)} files parsed." + (f" Missing: {missing}." if missing else "")
                      + (f" Refresh failed, older cached copy used: {stale}." if stale else ""), wrong_n))

    formats = of["score_format"].value_counts().to_dict()
    bare_by_season = {config.season_label(y): n["score_formats"].get("bare_list", 0)
                      for y, n in notes.items() if n["score_formats"].get("bare_list")}
    bare_values = sorted({v for n in notes.values() for v in n["bare_list_scores_seen"]})
    unrec = of["score_format"] == "unrecognised"
    out.append(result("OF-02", "Score representations normalised",
                      "FAIL" if unrec.any() else "INFO",
                      f"Formats: {formats}. Bare-list scores by season: {bare_by_season}; values seen: {bare_values}.",
                      of.loc[unrec, ["season", "source_index", "home_raw", "away_raw"]].astype(str).to_dict("records")))

    unmapped = sorted(set(of.loc[of["home"].isna(), "home_raw"]) | set(of.loc[of["away"].isna(), "away_raw"]))
    out.append(result("OF-03", "Every openfootball team name maps to a canonical name",
                      "FAIL" if unmapped else "PASS",
                      f"{of['home_raw'].nunique()} raw home names seen; unmapped: {unmapped or 'none'}."))

    dup = of.duplicated(["start_year", "home", "away"], keep=False) & of["home"].notna()
    out.append(result("OF-04", "No duplicate fixtures in openfootball",
                      "FAIL" if dup.any() else "PASS", f"{int(dup.sum())} duplicate rows.",
                      of.loc[dup, ["season", "home", "away", "date_raw"]].astype(str).to_dict("records")))

    # OF-05 same season-window rule as FD-08. openfootball is only the
    # cross-check source, so a bad date there is a WARN, not a FAIL.
    lo, hi = config.season_window(of["start_year"])
    bad = of["date"].isna() | (of["date"] < lo) | (of["date"] > hi)
    by_season = of.loc[bad].groupby("season").size().to_dict()
    out.append(result("OF-05", "openfootball dates parse and fall inside their season",
                      "WARN" if bad.any() else "PASS",
                      f"{int(bad.sum())} fixtures dated outside their season window, by season: {by_season or 'none'}.",
                      of.loc[bad, ["season", "home", "away", "date_raw"]].astype(str).to_dict("records")))
    return out


# ============================================================ cross-source
def cross_source(fd: pd.DataFrame, of: pd.DataFrame) -> tuple[pd.DataFrame, list[dict]]:
    """Match FD and OF on (season, home, away), the one fixture key that both share."""
    years = sorted(set(config.OF_SEASONS) & set(fd["start_year"]))
    left = fd[fd["start_year"].isin(years)][
        ["start_year", "season", "date", "HomeTeam", "AwayTeam", "FTHG", "FTAG", "HTHG", "HTAG", "source_line"]
    ].rename(columns={"HomeTeam": "home", "AwayTeam": "away", "date": "fd_date"})
    right = of[of["home"].notna() & of["away"].notna()][
        ["start_year", "date", "home", "away", "ft_home", "ft_away", "ht_home", "ht_away", "score_format", "source_index"]
    ].rename(columns={"date": "of_date"})
    m = left.merge(right, on=["start_year", "home", "away"], how="outer", indicator=True)
    m["season"] = m["start_year"].map(config.season_label)

    fd_played = m["FTHG"].notna()
    of_played = m["ft_home"].notna()
    both = fd_played & of_played

    def cat(r):
        if r["_merge"] == "left_only":
            return "FD_ONLY_NO_OF_FIXTURE"
        if r["_merge"] == "right_only":
            return "OF_ONLY_PLAYED" if pd.notna(r["ft_home"]) else "OF_FUTURE_FIXTURE"
        if pd.isna(r["FTHG"]) and pd.isna(r["ft_home"]):
            return "BOTH_UNPLAYED"
        if pd.isna(r["ft_home"]):
            return "OF_RESULT_PENDING"
        if pd.isna(r["FTHG"]):
            return "OF_ONLY_PLAYED"
        if (r["FTHG"], r["FTAG"]) != (r["ft_home"], r["ft_away"]):
            return "FT_MISMATCH"
        return "FT_AGREE"
    m["category"] = m.apply(cat, axis=1)

    ht_both = both & m["HTHG"].notna() & m["ht_home"].notna()
    m["ht_agree"] = pd.NA
    m.loc[ht_both, "ht_agree"] = ((m.loc[ht_both, "HTHG"] == m.loc[ht_both, "ht_home"]) &
                                  (m.loc[ht_both, "HTAG"] == m.loc[ht_both, "ht_away"]))
    m["date_diff_days"] = (m["of_date"] - m["fd_date"]).dt.days

    out = []
    cats = m["category"].value_counts().to_dict()
    agree = int((m["category"] == "FT_AGREE").sum())
    compared = int(both.sum())
    out.append(result("XS-01", "Fixture coverage: every FD match found in openfootball",
                      "FAIL" if cats.get("FD_ONLY_NO_OF_FIXTURE") or cats.get("OF_ONLY_PLAYED") else "PASS",
                      f"Seasons {config.season_label(years[0])}–{config.season_label(years[-1])}. Categories: {cats}.",
                      m.loc[m["category"].isin(["FD_ONLY_NO_OF_FIXTURE", "OF_ONLY_PLAYED"]),
                            ["season", "home", "away", "category"]].astype(str).to_dict("records")))

    ft_bad = m["category"] == "FT_MISMATCH"
    out.append(result("XS-02", "Full-time scores agree",
                      "FAIL" if ft_bad.any() else "PASS",
                      f"{agree}/{compared} played matches agree ({agree / compared:.2%})." if compared else "nothing compared",
                      m.loc[ft_bad, ["season", "home", "away", "FTHG", "FTAG", "ft_home", "ft_away", "source_line"]]
                      .astype(str).to_dict("records")))

    ht_bad = ht_both & (m["ht_agree"] == False)  # noqa: E712  (nullable boolean)
    out.append(result("XS-03", "Half-time scores agree (where both sources have one)",
                      "FAIL" if ht_bad.any() else "PASS",
                      f"{int(ht_both.sum()) - int(ht_bad.sum())}/{int(ht_both.sum())} agree. "
                      f"{int((both & ~ht_both).sum())} played matches have no openfootball half-time score.",
                      m.loc[ht_bad, ["season", "home", "away", "HTHG", "HTAG", "ht_home", "ht_away"]]
                      .astype(str).to_dict("records")))

    bare = both & (m["score_format"] == "bare_list")
    bare_not_00 = bare & ((m["FTHG"] != 0) | (m["FTAG"] != 0))
    out.append(result("XS-04", "openfootball bare-list scores correspond to FD 0-0 results",
                      "FAIL" if bare_not_00.any() else "PASS",
                      f"{int(bare.sum())} bare-list matches compared; {int(bare_not_00.sum())} are not 0-0 in FD.",
                      m.loc[bare_not_00, ["season", "home", "away", "FTHG", "FTAG"]].astype(str).to_dict("records")))

    dd = both & m["date_diff_days"].notna() & (m["date_diff_days"] != 0)
    # Which side is impossible? A date outside its own season window can't be right.
    lo, hi = config.season_window(m["start_year"])
    of_impossible = dd & ((m["of_date"] < lo) | (m["of_date"] > hi))
    fd_impossible = dd & ((m["fd_date"] < lo) | (m["fd_date"] > hi))
    out.append(result("XS-05", "Match dates agree",
                      "WARN" if dd.any() else "PASS",
                      f"{int(dd.sum())}/{compared} played matches have different dates "
                      f"(day differences seen: {sorted(m.loc[dd, 'date_diff_days'].astype(int).unique().tolist())}; "
                      f"seasons: {m.loc[dd].groupby('season').size().to_dict()}). "
                      f"In {int(of_impossible.sum())} of them the openfootball date falls outside the season, "
                      f"in {int(fd_impossible.sum())} the FD date does. FD dates are used; scores are unaffected.",
                      m.loc[dd, ["season", "home", "away", "fd_date", "of_date", "date_diff_days"]].astype(str).to_dict("records")))

    pending = m["category"] == "OF_RESULT_PENDING"
    pending_old = pending & (m["start_year"] != config.CURRENT_START_YEAR)
    out.append(result("XS-06", "Matches with an FD result but no openfootball score yet",
                      "WARN" if pending_old.any() else ("INFO" if pending.any() else "PASS"),
                      f"{int(pending.sum())} matches. By season: "
                      f"{m.loc[pending].groupby('season').size().to_dict()}. Expected if openfootball "
                      "updates later than Football-Data; anything outside the current season would need checking.",
                      m.loc[pending, ["season", "home", "away", "fd_date"]].astype(str).to_dict("records")))
    return m.drop(columns="_merge"), out
