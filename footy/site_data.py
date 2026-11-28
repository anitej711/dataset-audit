"""Precomputed JSON for the portfolio dashboard (Milestone 4 reads these files).

Policy (see DATA_SOURCES.md):
  * AGGREGATES ONLY. No match-level Football-Data rows are published, because
    Football-Data states no redistribution licence. The finest grain is
    team x season (x venue).
  * Referees are NOT named in the published funnel data: a statistical outlier
    is not evidence of bias, and a public page shouldn't suggest otherwise.
  * Every bundle carries source attribution, the Football-Data "last updated"
    date and an explicit "refreshed historical, not live" label.

Files: meta.json, seasons.json, teams.json, analyses.json, model.json
"""
import json
import math
from datetime import date, datetime, timezone

import numpy as np
import pandas as pd

from . import analyses as AN
from .config import CURRENT_START_YEAR, FIRST_START_YEAR, season_label
from .stats import boot_mean_ci

SCHEMA_VERSION = 1
FRESHNESS_LABEL = "Refreshed historical data (updated weekly), not live scores"
SOURCES = [
    {"name": "Football-Data.co.uk", "url": "https://www.football-data.co.uk/englandm.php", "role": "primary",
     "licence": "Free to use; no redistribution licence stated (aggregates only are published)",
     "attribution": "Data: Football-Data.co.uk"},
    {"name": "openfootball", "url": "https://github.com/openfootball/football.json", "role": "cross-check, goal minutes, fixtures",
     "licence": "CC0 1.0", "attribution": "Cross-check and fixtures: openfootball (CC0)"},
]


# ------------------------------------------------------------------ JSON helpers
def clean(obj):
    """Recursively convert to JSON-safe Python: NaN/inf -> None, numpy -> python, dates -> ISO."""
    if isinstance(obj, dict):
        return {str(k): clean(v) for k, v in obj.items()}
    if isinstance(obj, (list, tuple)):
        return [clean(v) for v in obj]
    if isinstance(obj, pd.DataFrame):
        return clean(obj.to_dict("records"))
    if isinstance(obj, (pd.Timestamp, datetime, date)):
        return None if pd.isna(obj) else obj.strftime("%Y-%m-%d")
    if isinstance(obj, (np.bool_, bool)):
        return bool(obj)
    if isinstance(obj, (np.integer,)):
        return int(obj)
    if isinstance(obj, (float, np.floating)):
        f = float(obj)
        return None if not math.isfinite(f) else round(f, 6)
    if obj is pd.NA or obj is pd.NaT:
        return None
    return obj


# ------------------------------------------------------------------ builders
def season_rows(matches: pd.DataFrame, rng: np.random.Generator) -> list[dict]:
    """League-level metrics per season, current season included but labelled."""
    tables = AN.league_tables(matches)
    rows = []
    for y, g in matches.groupby("start_year"):
        has_ht, has_stats = y >= 1995, y >= 2000
        sv = g[g.shots_valid] if has_stats else g.iloc[:0]
        t = tables[tables.start_year == y]
        lo, hi = boot_mean_ci(g.pts_gap.values, rng, 2000)
        ylo, yhi = boot_mean_ci((g.AY - g.HY).values, rng, 2000) if has_stats else (None, None)
        rows.append({
            "season": season_label(y), "start_year": y,
            "state": "in_progress" if y == CURRENT_START_YEAR else "complete",
            "crowd_note": "closed doors" if y == 2020 else ("closed doors from 17 Jun 2020" if y == 2019 else None),
            "matches": len(g), "home_win": (g.FTR == "H").mean(), "draw": (g.FTR == "D").mean(), "away_win": (g.FTR == "A").mean(),
            "pts_gap": g.pts_gap.mean(), "pts_gap_ci": [lo, hi], "goal_gap": g.goal_gap.mean(),
            "goals_per_match": g.total_goals.mean(),
            "first_half_goals": (g.HTHG + g.HTAG).mean() if has_ht else None,
            "second_half_goals": (g.total_goals - g.HTHG - g.HTAG).mean() if has_ht else None,
            "yellows_per_match": (g.HY + g.AY).mean() if has_stats else None,
            "yellow_gap_away_minus_home": (g.AY - g.HY).mean() if has_stats else None,
            "yellow_gap_ci": [ylo, yhi] if has_stats else None,
            "foul_gap_away_minus_home": (g.AF - g.HF).mean() if has_stats else None,
            "home_shot_share": sv.HS.sum() / (sv.HS.sum() + sv.AS.sum()) if has_stats else None,
            "home_sot_share": sv.HST.sum() / (sv.HST.sum() + sv.AST.sum()) if has_stats else None,
            "corners_per_match": (g.HC + g.AC).mean() if has_stats else None,
            "ppg_sd": t.PPG.std(), "leader": t.iloc[0].team, "leader_pts": t.iloc[0].Pts,
            "leader_label": "Leader" if y == CURRENT_START_YEAR else "Champion (on-pitch points)",
            "fields_available": {"half_time": has_ht, "match_stats": has_stats, "closing_odds": y >= 2019},
        })
    return rows


def team_rows(matches: pd.DataFrame, elo_end: dict[int, dict]) -> list[dict]:
    """Team x season aggregates with home/away splits (the finest grain published)."""
    tables = AN.league_tables(matches)
    out = []
    for venue, team_col, gf, ga, pts, sh, sha, sot, sota, co, ye, fo, re in [
        ("home", "HomeTeam", "FTHG", "FTAG", "home_pts", "HS", "AS", "HST", "AST", "HC", "HY", "HF", "HR"),
        ("away", "AwayTeam", "FTAG", "FTHG", "away_pts", "AS", "HS", "AST", "HST", "AC", "AY", "AF", "AR"),
    ]:
        g = matches.assign(sv=matches.shots_valid).groupby(["start_year", team_col])
        agg = pd.DataFrame({
            "P": g.size(), "W": g[pts].apply(lambda x: (x == 3).sum()), "D": g[pts].apply(lambda x: (x == 1).sum()),
            "L": g[pts].apply(lambda x: (x == 0).sum()), "GF": g[gf].sum(), "GA": g[ga].sum(), "Pts": g[pts].sum(),
            "shots": g.apply(lambda d: d.loc[d.sv, sh].sum(min_count=1)),
            "shots_against": g.apply(lambda d: d.loc[d.sv, sha].sum(min_count=1)),
            "sot": g.apply(lambda d: d.loc[d.sv, sot].sum(min_count=1)),
            "sot_against": g.apply(lambda d: d.loc[d.sv, sota].sum(min_count=1)),
            "corners": g[co].sum(min_count=1), "yellows": g[ye].sum(min_count=1),
            "fouls": g[fo].sum(min_count=1), "reds": g[re].sum(min_count=1),
        })
        agg.index.names = ["start_year", "team"]
        out.append(agg.add_prefix(f"{venue}_"))
    split = pd.concat(out, axis=1).reset_index()
    t = tables.merge(split, on=["start_year", "team"], how="left")
    rows = []
    for _, r in t.iterrows():
        y = int(r.start_year)
        rows.append({
            "season": season_label(y), "start_year": y, "team": r.team,
            "state": "in_progress" if y == CURRENT_START_YEAR else "complete",
            "pos": int(r.pos), "P": int(r.P), "W": int(r.W), "D": int(r.D), "L": int(r.L),
            "GF": int(r.GF), "GA": int(r.GA), "GD": int(r.GD), "Pts": int(r.Pts), "PPG": r.PPG,
            "home_edge_ppg": r.home_edge, "elo_end": elo_end.get(y, {}).get(r.team),
            "home": {k[5:]: r[k] for k in r.index if k.startswith("home_") and k not in ("home_ppg", "home_edge")},
            "away": {k[5:]: r[k] for k in r.index if k.startswith("away_") and k != "away_ppg"},
        })
    return rows


def analyses_bundle(results: dict) -> dict:
    T = {k: v["tables"] for k, v in results.items()}
    S = {k: v["summary"] for k, v in results.items()}
    refs = T["A3"]["tab08"].sample(frac=1, random_state=7).reset_index(drop=True)   # shuffled: IDs carry no ranking
    referees_anon = refs.drop(columns="referee").assign(referee_id=[f"R{i + 1:02d}" for i in range(len(refs))])
    a4_tables = {"rate_ratios": T["A4"]["tab09"], "placebo": T["A4"]["placebo"], "by_season": T["A4"]["by_season"]}
    if "tab10" in T["A4"]:
        a4_tables["goal_timing_2025_26"] = T["A4"]["tab10"]
    return {
        "A1": {"title": "Home advantage over time", "summary": S["A1"], "by_season": T["A1"]["tab03"]},
        "A2": {"title": "Crowds vs closed doors", "comparison": T["A2"]["tab04"], "sensitivity": T["A2"]["tab05"],
               "definition": "closed = 17 Jun 2020 – 17 May 2021; crowds = 2017/18–2022/23 otherwise; 18–23 May 2021 excluded"},
        "A3": {"title": "Referees and cards", "summary": S["A3"], "by_season": T["A3"]["tab06"],
               "regression": T["A3"]["tab07"], "referee_funnel": referees_anon,
               "note": ("Referee names are omitted and IDs are shuffled. Match counts are public, so this is not "
                        "strong anonymity; the aim is not to label individuals, because an outlier here is a "
                        "statistical flag, not evidence of bias.")},
        "A4": {"title": "2023/24 rule changes", "summary": S["A4"], **a4_tables,
               "note": "Second-half share is a proxy; stoppage-time minutes are not in the data."},
        "A5": {"title": "Goal distribution", "summary": S["A5"], "fit": T["A5"]["tab11"], "frequencies": T["A5"]["frequencies"]},
        "A6": {"title": "Half-time to full-time", "transition_share": T["A6"]["tab12"], "transition_counts": T["A6"]["tab12_counts"],
               "comebacks": T["A6"]["tab13"]},
        "A7": {"title": "Shots", "summary": S["A7"], "by_season": T["A7"]["tab14"], "by_sot_gap": T["A7"]["tab15"],
               "conversion": T["A7"]["conversion"]},
        "A8": {"title": "Corners vs shots on target", "leaders": T["A8"]["tab16"]},
        "A9": {"title": "Competitive balance", "summary": {k: v for k, v in S["A9"].items() if k != "champions"},
               "by_season": T["A9"]["tab18"]},
    }


def model_bundle(evaluation: dict, upcoming: pd.DataFrame, generated: str) -> dict:
    return {
        "model_card": {
            "task": "Pre-match home/draw/away probabilities",
            "features": ["Elo difference (K=20, home bonus 60, 20% regression to 1500 each summer)",
                         "Rolling 5-match averages (home − away): points, goals for/against, shots on target for/against"],
            "algorithm": "Multinomial logistic regression (scikit-learn), median imputation + scaling fitted on training data only",
            "evaluation": "Walk-forward: train 2001/02..t−1, test season t, t = 2019/20..2025/26",
            "benchmark": "Betting market closing average odds (margin removed). Never used as a feature.",
            "limitations": ["No injuries, line-ups or schedule data", "Elo settings not tuned",
                            "Seven test seasons", "The market is better in every test season"],
        },
        "metrics": evaluation["tab19"], "logloss_by_season": evaluation["tab20"],
        "calibration": evaluation["calibration"], "season_calibration": evaluation["season_calibration"],
        "upcoming": {"generated_utc": generated,
                     "as_of_last_result": upcoming["as_of"].max() if len(upcoming) else None,
                     "fixture_source": "openfootball fixture list (dates may change)",
                     "label": "Model estimates, not betting advice",
                     "fixtures": upcoming.drop(columns="as_of") if len(upcoming) else []},
    }


def meta_bundle(matches, manifest, check_results, generated) -> dict:
    page = manifest.get("_football_data_page", {})
    cur = matches[matches.start_year == CURRENT_START_YEAR]
    counts = {s: sum(r["status"] == s for r in check_results) for s in ["PASS", "INFO", "WARN", "FAIL"]}
    return {
        "schema_version": SCHEMA_VERSION, "generated_utc": generated,
        "title": "Crowds, Referees and Rules: home advantage in the English Premier League",
        "sources": SOURCES,
        "freshness": {"label": FRESHNESS_LABEL, "football_data_last_updated": page.get("last_updated_text"),
                      "current_season": season_label(CURRENT_START_YEAR), "current_season_matches": len(cur),
                      "latest_result_date": cur.date.max() if len(cur) else None,
                      "completed_seasons": [season_label(FIRST_START_YEAR), season_label(CURRENT_START_YEAR - 1)]},
        "data_quality": {"summary": counts,
                         "checks": [{k: r[k] for k in ("id", "title", "status", "detail")} for r in check_results]},
        "publication_policy": ["Aggregates only (team × season); no match-level rows are published.",
                               "Referee names are omitted from published referee-level data (IDs shuffled).",
                               "Current season is labelled in progress and excluded from season comparisons."],
    }


def build_bundle(matches, manifest, check_results, results, evaluation, upcoming, elo_end, seed=42) -> dict:
    generated = datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")
    rng = np.random.default_rng(seed)
    bundle = {
        "meta": meta_bundle(matches, manifest, check_results, generated),
        "seasons": season_rows(matches, rng),
        "teams": team_rows(matches, elo_end),
        "analyses": analyses_bundle(results),
        "model": model_bundle(evaluation, upcoming, generated),
    }
    return clean(bundle)


# ------------------------------------------------------------------ validation
def _walk(obj, path=""):
    if isinstance(obj, dict):
        for k, v in obj.items():
            yield from _walk(v, f"{path}.{k}")
    elif isinstance(obj, list):
        for i, v in enumerate(obj):
            yield from _walk(v, f"{path}[{i}]")
    else:
        yield path, obj


ROUND_TOL = 3 * 5e-7 + 1e-12   # three values each rounded to 6 decimals by clean()


def validate_bundle(b: dict) -> list[str]:
    """Return a list of problems (empty = valid). Run before anything is written."""
    errs = []
    for key in ("meta", "seasons", "teams", "analyses", "model"):
        if key not in b:
            errs.append(f"missing file: {key}.json")
    if errs:
        return errs
    for path, v in _walk(b):
        if isinstance(v, float) and not math.isfinite(v):
            errs.append(f"non-finite number at {path}")
    m = b["meta"]
    if m.get("schema_version") != SCHEMA_VERSION:
        errs.append("schema_version mismatch")
    if not all(s.get("attribution") for s in m.get("sources", [])) or len(m.get("sources", [])) < 2:
        errs.append("source attribution missing")
    if "not live" not in m.get("freshness", {}).get("label", ""):
        errs.append("freshness label must state the data is not live")
    seasons = b["seasons"]
    expected = [season_label(y) for y in range(FIRST_START_YEAR, CURRENT_START_YEAR + 1)]
    if [s["season"] for s in seasons] != expected:
        errs.append("seasons.json must list every season in order")
    if sum(s["state"] == "in_progress" for s in seasons) != 1 or seasons[-1]["state"] != "in_progress":
        errs.append("exactly the last season must be in_progress")
    for s in seasons:
        if abs(s["home_win"] + s["draw"] + s["away_win"] - 1) > ROUND_TOL:
            errs.append(f"{s['season']}: result shares don't sum to 1")
        if s["start_year"] < 2000 and s["yellows_per_match"] is not None:
            errs.append(f"{s['season']}: card data published for a season without card data")
    for t in b["teams"]:
        if t["W"] + t["D"] + t["L"] != t["P"] or 3 * t["W"] + t["D"] != t["Pts"]:
            errs.append(f"{t['season']} {t['team']}: W/D/L/Pts inconsistent")
    for path, v in _walk(b):
        if path.endswith(".referee") or ".referee_funnel" in path and path.endswith(".name"):
            errs.append(f"referee name published at {path}")
    for f in b["model"]["upcoming"]["fixtures"]:
        if abs(f["pH"] + f["pD"] + f["pA"] - 1) > ROUND_TOL:
            errs.append(f"probabilities don't sum to 1 for {f['home']} v {f['away']}")
    # aggregate-only policy: no Football-Data match-level rows anywhere
    for name in ("seasons", "teams", "analyses"):
        for path, v in _walk(b[name]):
            if path.endswith(".source_line") or path.endswith(".HomeTeam"):
                errs.append(f"match-level field published at {name}{path}")
    return errs


def write_bundle(b: dict, out_dir) -> list:
    out_dir.mkdir(parents=True, exist_ok=True)
    paths = []
    for name, obj in b.items():
        p = out_dir / f"{name}.json"
        p.write_text(json.dumps(obj, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
        paths.append(p)
    return paths
