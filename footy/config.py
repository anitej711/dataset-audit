"""Every fixed choice of the pipeline lives here: seasons, URLs, columns, paths."""
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
RAW_DIR = ROOT / "data" / "raw"
PROCESSED_DIR = ROOT / "data" / "processed"
REPORTS_DIR = ROOT / "reports"

# ---------------------------------------------------------------- seasons
FIRST_START_YEAR = 1993          # 1993/94, first Premier League file
CURRENT_START_YEAR = 2026        # 2026/27, in progress: refreshed on every run
OF_FIRST_START_YEAR = 2010       # openfootball/football.json starts at 2010-11


def season_label(start_year: int) -> str:
    """1993 -> '1993/94'"""
    return f"{start_year}/{str(start_year + 1)[-2:]}"


def fd_code(start_year: int) -> str:
    """1993 -> '9394' (Football-Data.co.uk folder name)"""
    return f"{str(start_year)[-2:]}{str(start_year + 1)[-2:]}"


def of_folder(start_year: int) -> str:
    """2010 -> '2010-11' (openfootball folder name)"""
    return f"{start_year}-{str(start_year + 1)[-2:]}"


SEASONS = list(range(FIRST_START_YEAR, CURRENT_START_YEAR + 1))
OF_SEASONS = list(range(OF_FIRST_START_YEAR, CURRENT_START_YEAR + 1))

# ---------------------------------------------------------------- sources
FD_CSV_URL = "https://www.football-data.co.uk/mmz4281/{code}/E0.csv"
FD_PAGE_URL = "https://www.football-data.co.uk/englandm.php"
OF_JSON_URL = "https://raw.githubusercontent.com/openfootball/football.json/master/{folder}/en.1.json"
OF_FULL_URL = "https://raw.githubusercontent.com/openfootball/football.json/master/{folder}/en.1-full.json"
OF_GOAL_MINUTE_SEASONS = [2025]   # only season with goal minutes in football.json (audited Oct 2026)

# ---------------------------------------------------------------- expectations
def season_window(start_years):
    """(earliest, latest) plausible match date for each season: 1 Aug -> 31 Jul.

    No season in the data starts before August; 2019/20 ran until 26 July 2020
    after the COVID suspension, so the window ends on 31 July. Accepts a pandas
    Series of start years and returns two Series of Timestamps.
    """
    import pandas as pd
    lo = pd.to_datetime(start_years.astype(str) + "-08-01")
    hi = pd.to_datetime((start_years + 1).astype(str) + "-07-31")
    return lo, hi


def expected_teams(start_year: int) -> int:
    return 22 if start_year <= 1994 else 20   # 22-team league until 1994/95


def expected_matches(start_year: int) -> int:
    n = expected_teams(start_year)
    return n * (n - 1)                         # 462 or 380


# A column group is "required" from the first season in which it should exist.
# Missing a required column in a season it should exist in is a FAIL.
CORE_COLS = ["Div", "Date", "HomeTeam", "AwayTeam", "FTHG", "FTAG", "FTR"]
HALF_TIME_COLS = ["HTHG", "HTAG", "HTR"]
STATS_COLS = ["Referee", "HS", "AS", "HST", "AST", "HF", "AF", "HC", "AC", "HY", "AY", "HR", "AR"]
REQUIRED_FROM = {1993: CORE_COLS, 1995: HALF_TIME_COLS, 2000: STATS_COLS}

# Optional columns kept for later milestones (odds = benchmark only). Their
# availability is reported, never required.
OPTIONAL_COLS = ["Time", "HxG", "AxG",
                 "B365H", "B365D", "B365A",
                 "BbAvH", "BbAvD", "BbAvA",
                 "AvgH", "AvgD", "AvgA",
                 "AvgCH", "AvgCD", "AvgCA"]

INT_COLS = ["FTHG", "FTAG", "HTHG", "HTAG", "HS", "AS", "HST", "AST",
            "HF", "AF", "HC", "AC", "HY", "AY", "HR", "AR"]
FLOAT_COLS = ["HxG", "AxG", "B365H", "B365D", "B365A", "BbAvH", "BbAvD", "BbAvA",
              "AvgH", "AvgD", "AvgA", "AvgCH", "AvgCD", "AvgCA"]


def required_cols(start_year: int) -> list[str]:
    cols = []
    for first_year, group in REQUIRED_FROM.items():
        if start_year >= first_year:
            cols += group
    return cols
