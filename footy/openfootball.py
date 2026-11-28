"""Parse one openfootball/football.json Premier League season (en.1.json).

openfootball stores a score in more than one shape:
  * {"ht": [h, a], "ft": [h, a]}  normal played match
  * {"ft": [h, a]}                played, no half-time score
  * [h, a]                        bare list; in the audit these were always
                                  0-0 draws (the 2025-26 file has 27 of them)
  * missing / null                fixture not played yet
Every shape is converted to the same columns. A shape we don't recognise is
kept and flagged as 'unrecognised', never dropped.
"""
import json

import pandas as pd

from . import config
from .teams import to_canonical


def _pair(value):
    """Return (home, away) ints if value is a 2-item list of ints, else None."""
    if isinstance(value, list) and len(value) == 2 and all(isinstance(v, int) for v in value):
        return value[0], value[1]
    return None


def read_score(score) -> dict:
    out = {"ft_home": pd.NA, "ft_away": pd.NA, "ht_home": pd.NA, "ht_away": pd.NA}
    if score is None:
        return out | {"score_format": "unplayed"}
    if isinstance(score, list):
        pair = _pair(score)
        if pair is None:
            return out | {"score_format": "unrecognised", "score_raw": json.dumps(score)}
        return out | {"ft_home": pair[0], "ft_away": pair[1], "score_format": "bare_list"}
    if isinstance(score, dict):
        ft, ht = _pair(score.get("ft")), _pair(score.get("ht"))
        if ft is None:
            return out | {"score_format": "unrecognised", "score_raw": json.dumps(score)}
        out.update(ft_home=ft[0], ft_away=ft[1])
        if ht is not None:
            out.update(ht_home=ht[0], ht_away=ht[1])
        return out | {"score_format": "dict_ft_ht" if ht else "dict_ft_only"}
    return out | {"score_format": "unrecognised", "score_raw": json.dumps(score)}


def parse_season(raw: bytes, start_year: int, source_file: str) -> tuple[pd.DataFrame, dict]:
    data = json.loads(raw.decode("utf-8"))
    rows = []
    for i, m in enumerate(data.get("matches", [])):
        s = read_score(m.get("score"))
        rows.append({
            "season": config.season_label(start_year),
            "start_year": start_year,
            "date": pd.to_datetime(m.get("date"), format="%Y-%m-%d", errors="coerce"),
            "date_raw": m.get("date"),
            "round": m.get("round"),
            "stage": m.get("stage"),
            "home_raw": m.get("team1"),
            "away_raw": m.get("team2"),
            "home": to_canonical(m.get("team1")),
            "away": to_canonical(m.get("team2")),
            **s,
            "source_index": i,
            "source_file": source_file,
        })
    df = pd.DataFrame(rows)
    for c in ["ft_home", "ft_away", "ht_home", "ht_away"]:
        df[c] = df[c].astype("Int64")
    bare = df[df["score_format"] == "bare_list"]
    notes = {
        "source_file": source_file,
        "league_name": data.get("name"),
        "fixtures": len(df),
        "score_formats": df["score_format"].value_counts().to_dict(),
        "bare_list_scores_seen": sorted({f"{h}-{a}" for h, a in zip(bare["ft_home"], bare["ft_away"])}),
    }
    return df, notes


def parse_goal_minutes(raw: bytes, start_year: int) -> tuple[pd.DataFrame, pd.DataFrame]:
    """Goal-minute file (en.1-full.json) -> (goals, per_match_counts).

    goals: one row per goal with minute and added-time minutes ("90+4" -> 90, 4).
    per_match_counts: goals listed per side, for checking against Football-Data.
    Own goals are listed under the team credited with the goal (verified in M2:
    all 380 matches of 2025/26 reproduce the Football-Data score).
    """
    data = json.loads(raw.decode("utf-8"))
    goals, counts = [], []
    for m in data.get("matches", []):
        g1, g2 = m.get("goals1", []), m.get("goals2", [])
        counts.append({"start_year": start_year, "home_raw": m.get("team1"), "away_raw": m.get("team2"),
                       "home": to_canonical(m.get("team1")), "away": to_canonical(m.get("team2")),
                       "listed_home_goals": len(g1), "listed_away_goals": len(g2)})
        for side, lst in (("home", g1), ("away", g2)):
            for g in lst:
                base, _, extra = str(g.get("minute", "")).partition("+")
                goals.append({"start_year": start_year, "side": side, "minute": int(base),
                              "added": int(extra) if extra else 0,
                              "penalty": bool(g.get("penalty")), "own_goal": bool(g.get("owngoal"))})
    return pd.DataFrame(goals), pd.DataFrame(counts)
