"""Offline tests for the parsing rules. Run: pytest -q

Each test builds a tiny file containing one quirk from the real data and
checks that it's handled with nothing lost and nothing invented.
"""
import json

import pandas as pd

from footy import football_data, openfootball
from footy.teams import to_canonical

HEADER = "Div,Date,HomeTeam,AwayTeam,FTHG,FTAG,FTR\n"


def parse_fd(text: str, encoding="utf-8", year=2003):
    return football_data.parse_season(text.encode(encoding), year, "test.csv")


def test_extra_empty_fields_are_trimmed_not_dropped():
    # 2003/04 & 2004/05: late rows have trailing empty fields beyond the header
    df, notes = parse_fd(HEADER + "E0,16/08/03,Arsenal,Everton,2,1,H\n"
                                  "E0,17/08/03,Leeds,Chelsea,0,0,D,,,,,\n")
    assert len(df) == 2                       # pandas.read_csv would drop row 2
    assert notes["rows_with_empty_unnamed"] == 1
    assert notes["rows_with_nonempty_unnamed"] == []


def test_extra_nonempty_fields_are_kept_and_reported():
    df, notes = parse_fd(HEADER + "E0,16/08/03,Arsenal,Everton,2,1,H,surprise\n")
    assert len(df) == 1
    assert notes["rows_with_nonempty_unnamed"] == [2]
    assert df.loc[0, "_unnamed_fields"] == "surprise"


def test_blank_named_header_columns():
    # 1993/94-2002/03 headers end in blank names; their empty values are harmless
    df, notes = parse_fd("Div,Date,HomeTeam,AwayTeam,FTHG,FTAG,FTR,,\n"
                         "E0,14/08/93,Arsenal,Coventry,0,3,A,,\n", year=1993)
    assert notes["blank_header_names"] == 2
    assert len(df) == 1 and notes["rows_with_nonempty_unnamed"] == []


def test_short_rows_missing_only_unnamed_columns_are_harmless():
    df, notes = parse_fd("Div,Date,HomeTeam,AwayTeam,FTHG,FTAG,FTR,,\n"
                         "E0,14/08/93,Arsenal,Coventry,0,3,A\n", year=1993)
    assert notes["short_rows"] == [] and notes["short_rows_only_unnamed_missing"] == 1
    assert len(df) == 1


def test_short_row_missing_named_column_is_reported():
    df, notes = parse_fd(HEADER + "E0,16/08/03,Arsenal,Everton,2,1\n")
    assert notes["short_rows"] == [2]
    assert pd.isna(df.loc[0, "FTR"])          # padded as missing, not invented


def test_blank_lines_are_counted_not_turned_into_matches():
    df, notes = parse_fd(HEADER + "E0,16/08/03,Arsenal,Everton,2,1,H\n,,,,,,\n")
    assert len(df) == 1 and notes["blank_lines"] == [3]


def test_both_date_formats():
    df, _ = parse_fd(HEADER + "E0,16/08/03,Arsenal,Everton,2,1,H\n"
                              "E0,11/08/2017,Arsenal,Leicester,4,3,H\n")
    assert df["date"].tolist() == [pd.Timestamp("2003-08-16"), pd.Timestamp("2017-08-11")]
    assert football_data.parse_date("1993-08-14") is pd.NaT   # unknown format -> NaT, never guessed


def test_bom_and_latin1_and_nbsp():
    # BOM header (2021/22+) and Latin-1 file with a non-breaking space (2004/05)
    df, notes = parse_fd("﻿" + HEADER + "E0,16/08/03,Arsenal,Everton,2,1,H\n", encoding="utf-8")
    assert "Div" in df.columns or df.loc[0, "season"]          # header parsed without the BOM
    assert notes["encoding"] == "utf-8-sig"
    df, notes = parse_fd("Div,Date,HomeTeam,AwayTeam,FTHG,FTAG,FTR,Referee\n"
                         "E0,23/04/05,Aston Villa,Bolton,1,1,D,\xa0U Rennie\n", encoding="latin-1")
    assert notes["encoding"] == "latin-1"
    assert df.loc[0, "Referee"] == "U Rennie"
    assert len(notes["text_values_cleaned"]) == 1


def test_non_numeric_goal_is_reported_not_silently_blanked():
    df, notes = parse_fd(HEADER + "E0,16/08/03,Arsenal,Everton,two,1,H\n")
    assert notes["non_numeric_values"]["FTHG"] == [(2, "two")]


def _of(matches):
    raw = json.dumps({"name": "test", "matches": matches}).encode()
    return openfootball.parse_season(raw, 2025, "test.json")


def test_openfootball_score_shapes():
    df, notes = _of([
        {"date": "2025-08-15", "team1": "Liverpool FC", "team2": "AFC Bournemouth",
         "score": {"ht": [1, 0], "ft": [4, 2]}},
        {"date": "2025-08-16", "team1": "Aston Villa FC", "team2": "Newcastle United FC", "score": [0, 0]},
        {"date": "2025-08-17", "team1": "Chelsea FC", "team2": "Fulham FC", "score": {"ft": [1, 1]}},
        {"date": "2026-05-24", "team1": "Arsenal FC", "team2": "Everton FC"},
        {"date": "2025-08-18", "team1": "Leeds United FC", "team2": "Everton FC", "score": "weird"},
    ])
    assert df["score_format"].tolist() == ["dict_ft_ht", "bare_list", "dict_ft_only", "unplayed", "unrecognised"]
    assert (df.loc[1, "ft_home"], df.loc[1, "ft_away"]) == (0, 0)
    assert pd.isna(df.loc[1, "ht_home"])      # half-time not invented for bare lists
    assert len(df) == 5                       # unrecognised row kept, not dropped
    assert notes["bare_list_scores_seen"] == ["0-0"]


def test_team_mapping_is_explicit():
    assert to_canonical("Manchester United FC") == "Man United"
    assert to_canonical("Manchester United") == "Man United"
    assert to_canonical("Nottingham Forest FC") == "Nott'm Forest"
    assert to_canonical("Made Up Town FC") is None   # unknown -> None -> reported by OF-03
