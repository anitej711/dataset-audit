"""Shared fixtures.

* `make_matches`: builds a tiny, hand-made match table through the real
  prepare.add_derived(), so unit tests run offline in milliseconds.
* `real_*`: the full dataset from data/raw. Tests that need it are skipped
  (not failed) when the data hasn't been downloaded: run `python run_pipeline.py`.
"""
import numpy as np
import pandas as pd
import pytest

from footy import config, prepare

DATA_PRESENT = (config.RAW_DIR / "football-data" / "E0_2526.csv").exists()
needs_data = pytest.mark.skipif(not DATA_PRESENT, reason="raw data not downloaded: run `python run_pipeline.py`")


@pytest.fixture
def make_matches():
    def _make(rows, start_year=2018):
        """rows: (date, home, away, FTHG, FTAG[, HTHG, HTAG]) tuples; other fields filled sensibly."""
        recs = []
        for i, r in enumerate(rows):
            d, h, a, fh, fa = r[:5]
            hh, ha = (r[5], r[6]) if len(r) > 5 else (min(fh, 1), min(fa, 1))
            res = "H" if fh > fa else "A" if fh < fa else "D"
            hres = "H" if hh > ha else "A" if hh < ha else "D"
            date = pd.Timestamp(d)
            y = date.year if date.month >= 8 else date.year - 1
            recs.append({"season": config.season_label(y), "start_year": y, "date": date, "date_raw": d,
                         "Div": "E0", "HomeTeam": h, "AwayTeam": a, "FTHG": fh, "FTAG": fa, "FTR": res,
                         "HTHG": hh, "HTAG": ha, "HTR": hres, "Referee": "M Dean",
                         "HS": 10 + fh, "AS": 8 + fa, "HST": 4 + fh, "AST": 3 + fa, "HF": 10, "AF": 11,
                         "HC": 5, "AC": 4, "HY": 1, "AY": 2, "HR": 0, "AR": 0,
                         "AvgCH": 2.0, "AvgCD": 3.4, "AvgCA": 4.0, "source_line": i + 2, "source_file": "synthetic"})
        return prepare.add_derived(pd.DataFrame(recs))
    return _make


@pytest.fixture(scope="session")
def real_matches():
    if not DATA_PRESENT:
        pytest.skip("raw data not downloaded: run `python run_pipeline.py`")
    return prepare.build_matches()


@pytest.fixture(scope="session")
def real_results(real_matches):
    from footy import analyses
    goals, _ = prepare.load_goal_minutes()
    return analyses.run_all(prepare.completed(real_matches), goals_2526=goals)


@pytest.fixture(scope="session")
def real_model(real_matches):
    from footy import model
    P = model.build_features(real_matches)
    return P, model.evaluate(model.walk_forward(P))
