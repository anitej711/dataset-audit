"""Turn raw files into the analysis-ready match table.

Same rules as the college notebook (Section 3):
  * completed seasons only in comparisons; the current season is flagged
  * crowd periods: closed 17 Jun 2020 - 17 May 2021, limited 18-23 May 2021
  * shots_valid = False for rows where shots on target > shots (check FD-16)
  * referee names normalised to "first initial + surname"
"""
import re

import numpy as np
import pandas as pd

from . import config, football_data, openfootball

CLOSED_START = pd.Timestamp("2020-06-17")
CLOSED_END = pd.Timestamp("2021-05-17")
LIMITED_END = pd.Timestamp("2021-05-23")
DEC2020 = (pd.Timestamp("2020-12-02"), pd.Timestamp("2020-12-31"))


def normalise_referee(name):
    """'Dean, M. L.' / 'M. L Dean' / 'Mike Dean' / 'M Dean'  ->  'M Dean'."""
    if not isinstance(name, str) or not name.strip():
        return np.nan
    name = re.sub(r"\s+", " ", name.replace("\xa0", " ")).strip()
    if "," in name:
        surname, given = [p.strip() for p in name.split(",", 1)]
    else:
        parts = name.replace(".", ". ").split()
        surname, given = parts[-1], parts[0]
    return f"{given[:1].upper()} {surname[:1].upper() + surname[1:]}"


def load_football_data(raw_dir=config.RAW_DIR) -> tuple[pd.DataFrame, dict]:
    frames, notes = [], {}
    for y in config.SEASONS:
        path = raw_dir / "football-data" / f"E0_{config.fd_code(y)}.csv"
        if path.exists():
            df, n = football_data.parse_season(path.read_bytes(), y, path.name)
            frames.append(df)
            notes[y] = n
    if not frames:
        raise FileNotFoundError(f"No Football-Data files in {raw_dir}. Run `python run_pipeline.py` first.")
    return pd.concat(frames, ignore_index=True), notes


def load_openfootball(raw_dir=config.RAW_DIR) -> pd.DataFrame:
    frames = []
    for y in config.OF_SEASONS:
        path = raw_dir / "openfootball" / f"en1_{config.of_folder(y)}.json"
        if path.exists():
            frames.append(openfootball.parse_season(path.read_bytes(), y, path.name)[0])
    return pd.concat(frames, ignore_index=True) if frames else pd.DataFrame()


def load_goal_minutes(raw_dir=config.RAW_DIR) -> tuple[pd.DataFrame, pd.DataFrame]:
    goals, counts = [], []
    for y in config.OF_GOAL_MINUTE_SEASONS:
        path = raw_dir / "openfootball" / f"en1-full_{config.of_folder(y)}.json"
        if path.exists():
            g, c = openfootball.parse_goal_minutes(path.read_bytes(), y)
            goals.append(g); counts.append(c)
    if not goals:
        return pd.DataFrame(), pd.DataFrame()
    return pd.concat(goals, ignore_index=True), pd.concat(counts, ignore_index=True)


def add_derived(fd: pd.DataFrame) -> pd.DataFrame:
    """Add the analysis fields. Never removes a row."""
    df = fd.copy()
    for c in config.INT_COLS + config.FLOAT_COLS:          # nullable Int64 -> float for arithmetic
        if c in df.columns:
            df[c] = pd.to_numeric(df[c], errors="coerce").astype(float)
    df["complete"] = df.start_year < config.CURRENT_START_YEAR
    df["home_pts"] = np.select([df.FTHG > df.FTAG, df.FTHG == df.FTAG], [3, 1], 0)
    df["away_pts"] = np.select([df.FTAG > df.FTHG, df.FTHG == df.FTAG], [3, 1], 0)
    df["pts_gap"] = df.home_pts - df.away_pts
    df["goal_gap"] = df.FTHG - df.FTAG
    df["total_goals"] = df.FTHG + df.FTAG
    df["shots_valid"] = ~((df.HST > df.HS) | (df.AST > df.AS))     # missing stats count as valid
    df["crowd"] = np.where((df.date >= CLOSED_START) & (df.date <= CLOSED_END), "closed",
                           np.where((df.date > CLOSED_END) & (df.date <= LIMITED_END), "limited", "crowds"))
    df["dec2020"] = df.date.between(*DEC2020)
    df["referee"] = df["Referee"].map(normalise_referee) if "Referee" in df else np.nan
    return df.sort_values(["date", "source_line"]).reset_index(drop=True)


def build_matches(raw_dir=config.RAW_DIR) -> pd.DataFrame:
    fd, _ = load_football_data(raw_dir)
    return add_derived(fd)


def completed(matches: pd.DataFrame) -> pd.DataFrame:
    return matches[matches.complete].copy()
