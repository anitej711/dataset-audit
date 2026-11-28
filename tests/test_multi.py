"""Multi-league data layer: crowd windows, team-name mapping, play-offs, corrections, E0 parity."""
import pandas as pd
import pytest

from footy import corrections, leagues, multi, prepare
from footy.football_data import parse_season
from conftest import needs_data

L = leagues.LEAGUES


def test_crowd_windows_closed_limited_crowds():
    d = pd.Series(pd.to_datetime(["2019-12-01", "2020-11-10", "2021-08-20", "2022-08-20"]))
    assert list(leagues.crowd_labels(L["D1"], d)) == ["crowds", "closed", "limited", "crowds"]
    assert list(leagues.crowd_labels(L["E0"], d)) == ["crowds", "closed", "crowds", "crowds"]


def test_every_window_is_ordered_and_non_overlapping():
    for lg in L.values():
        spans = sorted((pd.Timestamp(a), pd.Timestamp(b)) for a, b, *_ in lg.windows)
        for (a, b) in spans:
            assert a <= b, lg.code
        for (a1, b1), (a2, b2) in zip(spans, spans[1:]):
            assert b1 < a2, f"{lg.code}: windows overlap"


def test_short_rows_record_which_columns_were_cut():
    raw = b"Div,Date,HomeTeam,AwayTeam,FTHG,FTAG,FTR,B365H,B365D\nE0,10/08/02,A,B,1,0,H,2.1\n"
    df, n = parse_season(raw, 2002, "t.csv")
    assert len(df) == 1 and n["short_rows_cut_cols"] == {"B365D"}


def test_team_map_seed_wins_and_votes_fill_the_rest():
    fd = pd.DataFrame({"start_year": [2015] * 4, "date": pd.to_datetime(["2015-08-08", "2015-08-15", "2015-08-22", "2015-08-29"]),
                       "HomeTeam": ["Hull", "Hull", "Hull", "Stoke"], "AwayTeam": ["Stoke", "Leeds", "Derby", "Hull"],
                       "FTHG": [1, 2, 0, 1], "FTAG": [0, 2, 0, 1]})
    of = fd.rename(columns={"FTHG": "ft_home", "FTAG": "ft_away"}).assign(
        home_raw=lambda d: d.HomeTeam.replace({"Stoke": "Stoke City FC"}),
        away_raw=lambda d: d.AwayTeam.replace({"Stoke": "Stoke City FC"})).drop(columns=["HomeTeam", "AwayTeam"])
    mapping, _ = multi.derive_team_map(fd, of, min_votes=1, seed={"Hull": "Hull"})
    assert mapping["Hull"] == "Hull" and mapping["Stoke City FC"] == "Stoke"


def test_corrections_are_applied_once_and_flagged():
    m = pd.DataFrame({"date": [pd.Timestamp("2012-10-20")], "HomeTeam": ["Portsmouth"], "AwayTeam": ["Shrewsbury"],
                      "FTHG": [2], "FTAG": [1], "FTR": ["H"]})
    out = corrections.apply(m, "E2")
    assert (out.FTHG.iloc[0], out.FTAG.iloc[0], bool(out.corrected.iloc[0])) == (3, 1, True)
    assert "FTHG" in out.fd_original.iloc[0]
    assert not corrections.apply(m, "E0").corrected.any()      # never leaks to another league


@needs_data
def test_premier_league_crowd_labels_match_the_notebook_pipeline():
    """multi.load_league(E0) must label every EPL match exactly as prepare.add_derived (the notebook) does."""
    m, _ = multi.load_league(L["E0"])
    nb = prepare.add_derived(m.drop(columns=["crowd"]))
    assert (m.crowd.values == nb.crowd.values).all()
    assert not m.corrected.any()                               # EPL data untouched


@needs_data
def test_playoffs_are_left_out_of_the_cross_check():
    of, _ = multi.load_of_league(L["E1"])
    po = of[of.is_playoff]
    assert len(po) > 0 and po["round"].fillna("").str.contains("Matchday").sum() == 0


def test_aliases_merge_only_listed_pairs():
    fd = pd.DataFrame({"HomeTeam": ["Roda JC", "Roda", "Leipzig"], "AwayTeam": ["Ajax", "Sparta", "RB Leipzig"]})
    out, counts = corrections.apply_aliases(fd, "N1")
    assert list(out.HomeTeam) == ["Roda", "Roda", "Leipzig"] and list(out.AwayTeam) == ["Ajax", "Sparta Rotterdam", "RB Leipzig"]
    assert corrections.apply_aliases(fd, "D1")[0].HomeTeam.tolist()[2] == "Leipzig"     # VfB Leipzig is not RB Leipzig


@needs_data
def test_wrong_division_file_is_set_aside_and_reported():
    m, notes = multi.load_league(L["P1"])
    assert (m.Div == "P1").all()
    assert notes[1993]["wrong_division_rows"] == {"SP1": 380}
