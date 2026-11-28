"""prepare.py and stats.py: offline unit tests."""
import numpy as np
import pandas as pd
import pytest

from footy.prepare import normalise_referee
from footy.stats import boot_diff_ci, boot_mean_ci, wilson


@pytest.mark.parametrize("raw, expected", [
    ("M Dean", "M Dean"), ("Mike Dean", "M Dean"), ("M. L Dean", "M Dean"), ("M. L. Dean", "M Dean"),
    ("Dean, M. L.", "M Dean"), ("Wiley, A. G.", "A Wiley"), ("A.G. Wiley", "A Wiley"),
    ("l Mason", "L Mason"), ("Mn Atkinson", "M Atkinson"), ("\xa0U Rennie", "U Rennie"),
    ("A Madley", "A Madley"), ("R Madley", "R Madley"),            # different people stay different
    ("A D'Urso", "A D'Urso"), ("D'Urso, A. P.", "A D'Urso"),
])
def test_referee_normalisation(raw, expected):
    assert normalise_referee(raw) == expected


@pytest.mark.parametrize("raw", [None, "", "   ", float("nan")])
def test_referee_missing_stays_missing(raw):
    assert pd.isna(normalise_referee(raw))


def test_points_and_gaps(make_matches):
    m = make_matches([("2018-08-11", "A", "B", 2, 1), ("2018-08-12", "C", "D", 0, 0), ("2018-08-13", "E", "F", 0, 3)])
    assert m.home_pts.tolist() == [3, 1, 0] and m.away_pts.tolist() == [0, 1, 3]
    assert m.pts_gap.tolist() == [3, 0, -3] and m.goal_gap.tolist() == [1, 0, -3]


@pytest.mark.parametrize("date, crowd", [
    ("2020-03-09", "crowds"), ("2020-06-17", "closed"), ("2020-12-05", "closed"),
    ("2021-05-17", "closed"), ("2021-05-18", "limited"), ("2021-05-23", "limited"), ("2021-08-13", "crowds"),
])
def test_crowd_periods(make_matches, date, crowd):
    assert make_matches([(date, "A", "B", 1, 0)]).crowd.iloc[0] == crowd


def test_december_2020_flag(make_matches):
    m = make_matches([("2020-12-01", "A", "B", 1, 0), ("2020-12-02", "C", "D", 1, 0), ("2021-01-01", "E", "F", 1, 0)])
    assert m.dec2020.tolist() == [False, True, False]


def test_shots_valid_only_flags_impossible_rows(make_matches):
    m = make_matches([("2018-08-11", "A", "B", 1, 0), ("2018-08-12", "C", "D", 1, 0)])
    m.loc[0, ["HS", "HST"]] = [0, 5]                    # the FD-16 pattern: on target > total
    m = m.drop(columns="shots_valid")
    from footy.prepare import add_derived
    m2 = add_derived(m.drop(columns=["complete", "home_pts", "away_pts", "pts_gap", "goal_gap", "total_goals",
                                     "crowd", "dec2020", "referee"]))
    assert m2.shots_valid.tolist() == [False, True]
    assert len(m2) == 2                                  # flagged, never dropped


def test_missing_stats_count_as_valid(make_matches):
    m = make_matches([("1995-08-19", "A", "B", 1, 0)])
    from footy.prepare import add_derived
    raw = m[["season", "start_year", "date", "date_raw", "HomeTeam", "AwayTeam", "FTHG", "FTAG", "FTR", "source_line"]]
    assert bool(add_derived(raw.assign(HS=np.nan, AS=np.nan, HST=np.nan, AST=np.nan)).shots_valid.iloc[0])


def test_current_season_is_not_complete(make_matches):
    m = make_matches([("2025-08-16", "A", "B", 1, 0), ("2026-08-22", "A", "B", 1, 0)])
    assert m.complete.tolist() == [True, False]


def test_wilson_known_value():
    lo, hi = wilson(5, 10)
    assert lo == pytest.approx(0.2366, abs=1e-4) and hi == pytest.approx(0.7634, abs=1e-4)


def test_bootstrap_is_reproducible_and_sane():
    x = np.arange(100, dtype=float)
    a = boot_mean_ci(x, np.random.default_rng(1)); b = boot_mean_ci(x, np.random.default_rng(1))
    assert a == b and a[0] < x.mean() < a[1]
    lo, hi = boot_diff_ci(x + 10, x, np.random.default_rng(2))
    assert lo < 10 < hi
    assert all(np.isnan(boot_mean_ci([np.nan], np.random.default_rng(0))))
