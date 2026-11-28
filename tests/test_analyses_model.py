"""analyses.py and model.py on small hand-made data where the right answer is known."""
import numpy as np
import pandas as pd
import pytest

from footy import analyses as AN
from footy import model as MD


# ------------------------------------------------------------ analyses
def test_ht_ft_transitions_and_comebacks(make_matches):
    m = make_matches([
        ("2018-08-11", "A", "B", 2, 1, 0, 1),   # home trailed at HT, won
        ("2018-08-12", "C", "D", 1, 1, 0, 1),   # home trailed at HT, drew
        ("2018-08-13", "E", "F", 0, 2, 0, 1),   # home trailed at HT, lost
        ("2018-08-14", "G", "H", 1, 1, 1, 0),   # away trailed at HT, drew
    ])
    out = AN.a6_ht_ft(m)
    counts = out["tables"]["tab12_counts"].set_index("HTR")
    assert counts.loc["A", "H"] == 1 and counts.loc["A", "D"] == 1 and counts.loc["A", "A"] == 1
    cb = out["tables"]["tab13"].set_index(["team trailing at half-time", "outcome"])
    assert cb.loc[("Home", "avoided defeat"), "rate"] == pytest.approx(2 / 3)
    assert cb.loc[("Home", "won"), "rate"] == pytest.approx(1 / 3)
    assert cb.loc[("Away", "avoided defeat"), "rate"] == 1.0


def test_leader_outcome_excludes_ties(make_matches):
    m = make_matches([("2018-08-11", "A", "B", 2, 0), ("2018-08-12", "C", "D", 0, 1), ("2018-08-13", "E", "F", 1, 1)])
    gap = pd.Series([3, 2, 0], index=m.index)            # home leads, home leads, tie (excluded)
    res, n = AN.leader_outcome(m, gap)
    assert n == 2 and res["won"] == 0.5 and res["lost"] == 0.5 and res["drew"] == 0.0


def test_league_table_points_and_tiebreak(make_matches):
    m = make_matches([
        ("2018-08-11", "A", "B", 3, 0), ("2018-08-18", "B", "A", 1, 0),   # A: 3 pts GD +2, B: 3 pts GD -2
        ("2018-08-11", "C", "D", 1, 1), ("2018-08-18", "D", "C", 1, 1),
    ])
    t = AN.league_tables(m).set_index("team")
    assert (t.W + t.D + t.L == t.P).all() and (3 * t.W + t.D == t.Pts).all()
    assert t.loc["A", "pos"] < t.loc["B", "pos"]          # same points, better goal difference
    assert t.loc["A", "home_edge"] == 3.0 and t.loc["B", "home_edge"] == 3.0


def test_goal_timing_bins_every_goal_once():
    goals = pd.DataFrame({"minute": [1, 45, 45, 46, 90, 90, 90], "added": [0, 0, 2, 0, 0, 1, 7]})
    t = AN.goal_timing(goals).set_index("period")
    assert t.loc["1–45", "goals"] == 2 and t.loc["45+ (1st-half stoppage)", "goals"] == 1
    assert t.loc["46–90", "goals"] == 2 and t.loc["90+ (2nd-half stoppage)", "goals"] == 2
    bins = AN.goal_minute_bins(goals)
    assert bins.goals.sum() == len(goals) and list(bins[bins.stoppage].bin) == ["45+", "90+"]
    assert bins.bin.tolist().index("45+") == 9          # stoppage bin sits between 41–45 and 46–50


def test_home_advantage_summary(make_matches):
    m = make_matches([("2018-08-11", "A", "B", 1, 0), ("2018-08-12", "C", "D", 0, 0), ("2019-08-10", "E", "F", 0, 1)])
    s = AN.a1_home_advantage(m, np.random.default_rng(0), B=50)["summary"]
    assert s["pts_gap"] == pytest.approx(0.0) and s["home_win"] == pytest.approx(1 / 3)


# ------------------------------------------------------------ model
def test_metrics_known_values():
    perfect = MD.metrics_for(np.array([[1.0, 0, 0], [0, 0, 1.0]]), ["H", "A"])
    assert perfect["log_loss"] == pytest.approx(0, abs=1e-9) and perfect["rps"] == 0 and perfect["accuracy"] == 1
    uniform = MD.metrics_for(np.full((2, 3), 1 / 3), ["H", "D"])
    assert uniform["log_loss"] == pytest.approx(np.log(3))
    # RPS by hand: p=(.5,.3,.2), outcome H -> ((.5-1)^2 + (.8-1)^2)/2 = 0.145
    assert MD.metrics_for(np.array([[0.5, 0.3, 0.2]]), ["H"])["rps"] == pytest.approx(0.145)


def test_elo_first_update(make_matches):
    m = make_matches([("2018-08-11", "A", "B", 1, 0), ("2018-08-18", "B", "A", 0, 0)])
    P = m.sort_values(["date", "source_line"]).reset_index(drop=True)
    eh, ea, ratings, season_end = MD.elo_ratings(P)
    assert eh[0] == ea[0] == 1500                          # pre-match, before any update
    exp_h = 1 / (1 + 10 ** ((1500 - (1500 + MD.HFA)) / 400))
    assert eh[1] == pytest.approx(1500 - MD.K_ELO * (1 - exp_h))   # B's rating after losing match 1
    assert sum(ratings.values()) == pytest.approx(3000)    # Elo is zero-sum
    assert set(season_end) == {2018}


def test_rolling_features_use_only_earlier_matches(make_matches):
    rows = [(f"2018-08-{d:02d}", "A", "B", g, 0) for d, g in [(11, 1), (12, 2), (13, 3), (14, 4), (15, 5)]]
    P = MD.build_features(make_matches(rows))
    # A's goals-for so far: 1,2,3,4,5. With min_periods=3 the first 3 matches have no form yet;
    # match 4 must see only matches 1-3 (mean 2), match 5 only 1-4 (mean 2.5).
    assert P.h_gf.iloc[:3].isna().all()
    assert P.h_gf.iloc[3] == pytest.approx(2.0) and P.h_gf.iloc[4] == pytest.approx(2.5)


def test_same_day_matches_do_not_leak(make_matches):
    rows = [("2018-08-11", "A", "B", 1, 0), ("2018-08-12", "A", "C", 1, 0), ("2018-08-13", "A", "D", 1, 0),
            ("2018-08-14", "A", "E", 9, 0)]
    P = MD.build_features(make_matches(rows))
    assert P.h_gf.iloc[3] == pytest.approx(1.0)            # the 9-goal match is not in its own feature


def test_walk_forward_refuses_current_season(make_matches):
    m = make_matches([("2026-08-22", "A", "B", 1, 0)])
    with pytest.raises(AssertionError):
        MD.walk_forward(MD.build_features(m), test_years=[2026])


def test_predict_upcoming_skips_played_and_takes_next_round(make_matches):
    rows = []
    teams = ["A", "B", "C", "D"]
    d = pd.Timestamp("2024-08-10")
    for k in range(12):                                      # enough history; each team plays once per day
        for day, pairs in [(0, [("A", "B"), ("C", "D")]), (3, [("B", "C"), ("D", "A")])]:
            for h, a in pairs:
                rows.append((str((d + pd.Timedelta(days=7 * k + day)).date()), h, a, (k + len(h)) % 3, k % 2))
    rows.append(("2026-08-22", "A", "B", 2, 0))              # current season, already played
    P = MD.build_features(make_matches(rows))
    fixtures = pd.DataFrame({
        "start_year": 2026, "score_format": "unplayed", "round": ["MD1", "MD2", "MD2", "MD3"],
        "date": pd.to_datetime(["2026-08-22", "2026-08-29", "2026-08-29", "2026-09-05"]),
        "home": ["A", "C", "B", "A"], "away": ["B", "D", "A", "C"]})
    up = MD.predict_upcoming(P, fixtures)
    assert list(zip(up.home, up.away)) == [("C", "D"), ("B", "A")]    # A v B done; only next round (MD2)
    assert np.allclose(up[["pH", "pD", "pA"]].sum(axis=1), 1)


def test_leakage_guard_trips_on_same_day_double_header(make_matches):
    rows = [("2018-08-11", "A", "B", 1, 0), ("2018-08-11", "A", "C", 1, 0)]   # A plays twice on one day
    with pytest.raises(AssertionError, match="leakage"):
        MD.build_features(make_matches(rows))
