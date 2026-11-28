"""Per-club story data: statuses, policy checks and agreement with the notebook pipeline (EPL)."""
import json

import numpy as np
import pandas as pd
import pytest

from footy import analyses, club_data as CD, clubs, leagues, multi, prepare
from conftest import needs_data


def test_status_thresholds():
    assert CD.status(0) == "not_available" and CD.status(5) == "small_sample" and CD.status(CD.MIN_OK) == "ok"


def test_validate_club_rejects_referee_keys_and_nan():
    p = {k: {"status": "ok"} for k, _ in CD.CHAPTERS} | {e: {"status": "ok"} for e in ("e1", "e2", "e3", "e4", "e5")}
    assert CD.validate_club(p) == []
    p["ch3"]["referee"] = "M Dean"
    p["ch1"]["x"] = float("nan")
    probs = CD.validate_club(p)
    assert any("referee" in s for s in probs) and any("non-finite" in s for s in probs)


def test_monograms_and_fallback():
    assert clubs.info("Man United")["monogram"] == "MU"
    assert clubs.info("Arsenal")["monogram"] == "ARS"
    assert clubs.info("Nowhere FC")["known"] is False


@pytest.fixture(scope="module")
def epl():
    r = multi.run([leagues.LEAGUES["E0"]], download_first=False)["E0"]
    return CD.LeagueContext(r["league"], r)


@needs_data
def test_club_tables_match_the_notebook_league_tables(epl):
    nb = prepare.completed(prepare.build_matches())
    t_nb = analyses.league_tables(nb).set_index(["season", "team"])[["Pts", "pos", "GF", "GA"]]
    t = epl.tables.set_index(["season", "team"])[["Pts", "pos", "GF", "GA"]]
    assert t.equals(t_nb.loc[t.index])


@needs_data
def test_known_facts_survive_the_club_pipeline(epl):
    ars = CD.club_payload(epl, "Arsenal", "arsenal", "test")
    s0304 = next(r for r in ars["ch9"]["by_season"] if r["season"] == "2003/04")
    assert s0304["L"] == 0 and s0304["pos"] == 1
    race = next(s for s in ars["e4"]["seasons"] if s["season"] == "2010/11")
    assert race["points"][-1] == 68 and len(race["points"]) == 38
    assert CD.validate_club(ars) == []
    lei = CD.club_payload(epl, "Leicester", "leicester-city", "test")
    assert next(r for r in lei["ch9"]["by_season"] if r["season"] == "2015/16")["pos"] == 1


@needs_data
def test_home_edge_equals_home_minus_away_ppg(epl):
    p = CD.club_payload(epl, "Chelsea", "chelsea", "test")
    h = p["hero"]
    assert abs(h["home_edge"] - (h["home_ppg"] - h["away_ppg"])) < 1e-6
    lo, hi = h["home_edge_ci"]
    assert lo < h["home_edge"] < hi


@needs_data
def test_rules_chapter_only_for_english_leagues():
    r = multi.run([leagues.LEAGUES["N1"]], download_first=False)["N1"]
    ctx = CD.LeagueContext(r["league"], r)
    p = CD.club_payload(ctx, "Ajax", "ajax", "test")
    assert p["ch4"]["status"] == "not_available" and "English" in p["ch4"]["reason"]
    assert p["e3"]["status"] == "not_available"


@needs_data
def test_race_and_records_use_only_agreed_results():
    r = multi.run([leagues.LEAGUES["E2"]], download_first=False)["E2"]
    ctx = CD.LeagueContext(r["league"], r)
    p = CD.club_payload(ctx, "Wycombe", "wycombe-wanderers", "test")
    seasons = {s["season"] for s in p["e4"]["seasons"]}
    assert "2025/26" not in seasons                     # openfootball block of wrong results that season
    assert any(s["season"] == "2025/26" for s in p["e4"]["skipped"])
