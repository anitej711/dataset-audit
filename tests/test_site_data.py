"""site_data.py: JSON safety and the publication rules."""
import copy
import json

import numpy as np
import pandas as pd
import pytest

from footy import site_data as SD
from footy.config import CURRENT_START_YEAR, FIRST_START_YEAR, season_label


def test_clean_makes_everything_json_safe():
    out = SD.clean({"a": np.float64("nan"), "b": np.inf, "c": np.int64(3), "d": pd.Timestamp("2020-06-17"),
                    "e": [np.bool_(True), pd.NA], "f": pd.DataFrame({"x": [1.23456789]})})
    assert out == {"a": None, "b": None, "c": 3, "d": "2020-06-17", "e": [True, None], "f": [{"x": 1.234568}]}
    json.dumps(out, allow_nan=False)


@pytest.fixture
def minimal_bundle():
    seasons = [{"season": season_label(y), "start_year": y, "state": "in_progress" if y == CURRENT_START_YEAR else "complete",
                "home_win": 0.45, "draw": 0.25, "away_win": 0.30, "yellows_per_match": None if y < 2000 else 3.2}
               for y in range(FIRST_START_YEAR, CURRENT_START_YEAR + 1)]
    return {"meta": {"schema_version": SD.SCHEMA_VERSION, "sources": SD.SOURCES,
                     "freshness": {"label": SD.FRESHNESS_LABEL}},
            "seasons": seasons,
            "teams": [{"season": "2018/19", "team": "A", "P": 38, "W": 20, "D": 8, "L": 10, "Pts": 68}],
            "analyses": {"A3": {"referee_funnel": [{"referee_id": "R01", "matches": 100}]}},
            "model": {"upcoming": {"fixtures": [{"home": "A", "away": "B", "pH": 0.5, "pD": 0.3, "pA": 0.2}]}}}


def test_minimal_bundle_is_valid(minimal_bundle):
    assert SD.validate_bundle(minimal_bundle) == []


@pytest.mark.parametrize("breakage, expected", [
    (lambda b: b["meta"].update(sources=[]), "attribution"),
    (lambda b: b["meta"]["freshness"].update(label="Live scores"), "not live"),
    (lambda b: b["seasons"][3].update(home_win=float("nan")), "non-finite"),
    (lambda b: b["seasons"].pop(), "every season"),
    (lambda b: b["seasons"][0].update(yellows_per_match=3.0), "without card data"),
    (lambda b: b["teams"][0].update(Pts=99), "inconsistent"),
    (lambda b: b["analyses"]["A3"]["referee_funnel"][0].update(referee="M Dean"), "referee name"),
    (lambda b: b["model"]["upcoming"]["fixtures"][0].update(pA=0.5), "sum to 1"),
    (lambda b: b["teams"][0].update(HomeTeam="A"), "match-level"),
])
def test_validator_catches_each_rule(minimal_bundle, breakage, expected):
    b = copy.deepcopy(minimal_bundle)
    breakage(b)
    errors = SD.validate_bundle(b)
    assert any(expected in e for e in errors), errors
