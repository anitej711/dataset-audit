"""Parity: the footy package reproduces the college notebook's verified results.

Golden files (tests/golden/*.csv) were exported by the Milestone 2 notebook run
on 2026-10-29 (completed seasons only, so they don't change week to week).

Tolerance rules:
  * deterministic values (counts, means, regressions, model metrics): equal to
    the golden value at its stored precision (4 decimals; tab05 was stored at 3)
  * bootstrap bounds: within 10% of the golden interval's width. The package
    draws random numbers in a different order from the notebook, so the
    Monte-Carlo noise differs slightly; the estimates themselves must not.

If Football-Data ever revises a past season, these tests fail on purpose: the
source changed, and the notebook text needs re-checking.
"""
from pathlib import Path

import numpy as np
import pandas as pd
import pytest

from conftest import needs_data

GOLDEN = Path(__file__).parent / "golden"
# (golden table) -> (bootstrap lower col, bootstrap upper col) pairs
BOOTSTRAP = {
    "tab03": [("pts_gap_lo", "pts_gap_hi")],
    "tab04": [("ci_low", "ci_high")],
    "tab05": [("ci_low", "ci_high")],
    "tab06": [("lo", "hi")],
    "tab11": [("disp_ci_low", "disp_ci_high")],
}
# Decimals the notebook stored each table at (tab05 was saved with .round(3), the rest with .round(4)).
PRECISION = {"tab05": 3}
SOURCE = {"tab03": "A1", "tab04": "A2", "tab05": "A2", "tab06": "A3", "tab07": "A3", "tab08": "A3", "tab09": "A4",
          "tab10": "A4", "tab11": "A5", "tab12": "A6", "tab13": "A6", "tab14": "A7", "tab15": "A7", "tab16": "A8",
          "tab17": "A9", "tab18": "A9", "tab19": "model", "tab20": "model"}


def package_table(key, real_results, real_model):
    if SOURCE[key] == "model":
        t = real_model[1][key].copy()
    else:
        t = real_results[SOURCE[key]]["tables"][key].copy()
    t.columns = [str(c) for c in t.columns]
    return t.reset_index(drop=True)


@needs_data
@pytest.mark.parametrize("golden_file", sorted(GOLDEN.glob("tab*.csv")), ids=lambda p: p.name[:5])
def test_package_matches_notebook(golden_file, real_results, real_model):
    key = golden_file.name[:5]
    g = pd.read_csv(golden_file)
    t = package_table(key, real_results, real_model)
    assert list(t.columns) == list(g.columns), f"{key}: column mismatch"
    assert len(t) == len(g), f"{key}: {len(t)} rows vs notebook {len(g)}"

    boot_cols = {c for pair in BOOTSTRAP.get(key, []) for c in pair}
    for c in g.columns:
        if c in boot_cols:
            continue
        if pd.api.types.is_bool_dtype(g[c]) or not pd.api.types.is_numeric_dtype(g[c]):
            assert (t[c].astype(str).values == g[c].astype(str).values).all(), f"{key}.{c}: values differ"
        else:
            tol = 0.5 * 10 ** -PRECISION.get(key, 4) + 1e-12      # "equal at the stored precision"
            diff = np.abs(pd.to_numeric(t[c]).values - g[c].values)
            assert np.nanmax(diff, initial=0) <= tol, f"{key}.{c}: max diff {np.nanmax(diff)}"
            assert (np.isnan(pd.to_numeric(t[c]).values) == np.isnan(g[c].values)).all(), f"{key}.{c}: NaN pattern"
    for lo, hi in BOOTSTRAP.get(key, []):
        width = (g[hi] - g[lo]).abs()
        for c in (lo, hi):
            d = np.abs(t[c].values - g[c].values)
            assert (d <= 0.10 * width.values + 1e-4).all(), f"{key}.{c}: bootstrap bound moved > 10% of CI width"


@needs_data
def test_dataset_invariants(real_matches):
    M = real_matches[real_matches.complete]
    assert len(real_matches) >= 12784 and len(M) == 12704
    assert int((~real_matches.shots_valid).sum()) == 3                       # the FD-16 rows, kept
    assert real_matches.groupby("crowd").size()[["closed", "limited"]].tolist() == [452, 20]
    assert real_matches.referee.nunique() == 91


@needs_data
def test_sanity_facts(real_results):
    assert all(real_results["A9"]["summary"]["sanity"].values())


@needs_data
def test_real_site_bundle_is_valid(real_matches, real_results, real_model):
    from footy import download, model, openfootball, prepare, site_data
    from footy import config
    of = prepare.load_openfootball()
    P, evaluation = real_model
    upcoming = model.predict_upcoming(P, of)
    _, _, _, elo_end = model.elo_ratings(P)
    bundle = site_data.build_bundle(real_matches, download.load_manifest(), [], real_results, evaluation, upcoming, elo_end)
    assert site_data.validate_bundle(bundle) == []
    assert len(bundle["seasons"]) == config.CURRENT_START_YEAR - config.FIRST_START_YEAR + 1
    assert all("referee" not in r for r in bundle["analyses"]["A3"]["referee_funnel"])
