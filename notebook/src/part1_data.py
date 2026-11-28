# %% [markdown]
# # Crowds, Referees and Rules
# ## An Exploratory Analysis of Home Advantage in the English Premier League
#
# **Course:** Data Exploration and Visualization · **Author(s):** _add names / USNs_ · **Data:** Football-Data.co.uk (primary), openfootball (cross-check)
#
# ---
#
# **Abstract.** Using 12,704 completed Premier League matches (1993/94–2025/26) from Football-Data.co.uk, validated match-by-match against openfootball (6,130/6,130 shared results agree), this notebook explores what drives home advantage.
#
# - **Size and trend:** home sides earn **0.50 more points per match** than away sides, a gap that has narrowed by about 0.07 points per decade.
# - **Without crowds:** in the June 2020 – May 2021 matches, the home points gap **vanished** (+0.45 → +0.01) and the foul gap that normally favours home teams reversed.
# - **Cards:** away teams receive about **0.25 more yellow cards per match even when shots on target are equal**. This holds across almost every referee, and the gap was about two-thirds smaller without crowds.
# - **2023/24 rule changes:** yellow cards rose 21% and goals 7%. The goal rise is within the historical range, and the available timing proxy shows no clear shift into the second half.
# - **Prediction:** a simple pre-match model (52.9% accuracy) falls short of the betting market (55.0%), and over-predicted home wins in the closed-doors season (46.6% predicted vs 37.9% actual).
#
# All findings are associations from observational data. Their limits are stated with each analysis.
#
# ### Research questions
#
# | # | Question | Analyses |
# |---|---|---|
# | **RQ1** | How large is home advantage in the Premier League, and how has it changed since 1993/94? | A1, A5, A6, A9 |
# | **RQ2** | What changed when matches were played without crowds (June 2020 – May 2021)? | A2 |
# | **RQ3** | Do referees discipline away teams more, and does that hold once match dominance is accounted for? | A3 |
# | **RQ4** | Did the 2023/24 added-time directive coincide with measurable changes in goals and their timing, as far as the data allow? | A4 |
# | Supporting | How do shots and corners relate to results? Is the league becoming more unequal? How predictable are results before kick-off? | A7, A8, A9, A10 |
#
# ### How to run
# `Runtime → Run all`. The notebook downloads its own data (about 3 MB), needs no API keys or paid services, and writes every figure and table to `outputs/`. Expect roughly 2–4 minutes on a standard Colab runtime.
#
# ### Notebook map
# 1. Setup · 2. Data acquisition · 3. Data preparation · 4. Data quality & validation · 5. Exploratory analyses A1–A9 · 6. Prediction A10 · 7. Conclusions · 8. Exports · 9. References
#
# > **Interpretation rule used throughout:** this is observational data. "Associated with" is never "caused by". Each analysis ends with its caveats.
#
# **Data attribution:** Match data from **Football-Data.co.uk** (https://www.football-data.co.uk). Cross-check data from **openfootball** (https://github.com/openfootball/football.json, CC0 1.0).

# %% [markdown]
# ## 1. Setup
# Only libraries that come pre-installed on Google Colab are used.
#
# | Tool | Used for | Why this tool fits the problem |
# |---|---|---|
# | **requests**, **hashlib** | Downloading the source files; SHA-256 fingerprints | A free HTTP download needs no API key; fingerprints make every run traceable to the exact bytes used |
# | **csv** (standard library) | Parsing Football-Data files | Tolerates rows longer than the header, which `pandas.read_csv` silently drops (90 matches lost otherwise) |
# | **pandas / NumPy** | Cleaning, joining, aggregating 12,784 matches | Tabular match data with grouped season/team summaries |
# | **matplotlib** | All 13 report figures (300-dpi PNG) | Static, print-quality figures for a written report; full control of labelling |
# | **SciPy** | Welch t-tests, χ² goodness-of-fit, correlations | Standard tests for comparing groups and checking distribution fit |
# | **statsmodels** | OLS with robust (HC3) errors, Poisson regression, Holm correction, Wilson intervals | Regression *inference* (confidence intervals, p-values), which scikit-learn doesn't provide |
# | **scikit-learn** | Logistic-regression pipeline for A10 | Its pipeline fits imputation and scaling on training data only, which prevents leakage |

# %%
import csv, hashlib, io, json, re, sys, warnings, zipfile
from datetime import datetime, timezone
from pathlib import Path

import numpy as np
import pandas as pd
import matplotlib
import matplotlib.pyplot as plt
import requests
import scipy
from scipy import stats
import statsmodels
import statsmodels.api as sm
import statsmodels.formula.api as smf
from statsmodels.stats.multitest import multipletests
from statsmodels.stats.proportion import proportion_confint
import sklearn
from sklearn.impute import SimpleImputer
from sklearn.linear_model import LogisticRegression
from sklearn.pipeline import make_pipeline
from sklearn.preprocessing import StandardScaler

warnings.filterwarnings("ignore", category=FutureWarning)
pd.set_option("display.max_columns", 40, "display.width", 160)

SEED = 42
RNG = np.random.default_rng(SEED)          # one seeded generator => reproducible bootstraps

FIRST_YEAR, CURRENT_YEAR, OF_FIRST_YEAR = 1993, 2026, 2010   # 1993/94 … 2026/27 (in progress)
RAW = Path("data/raw"); OUT = Path("outputs"); FIG = OUT / "figures"; TAB = OUT / "tables"
for p in (RAW / "football-data", RAW / "openfootball", FIG, TAB):
    p.mkdir(parents=True, exist_ok=True)

# Colours: a validated categorical palette (first three slots are colour-blind safe as a set).
HOME, AWAY, THIRD = "#2a78d6", "#eb6834", "#1baf7a"
NEUTRAL, INK, INK2, GRID, SURFACE = "#9a9994", "#0b0b0b", "#52514e", "#e4e3df", "#ffffff"
plt.rcParams.update({
    "figure.dpi": 110, "savefig.dpi": 300, "figure.facecolor": SURFACE, "axes.facecolor": SURFACE,
    "font.size": 10, "axes.titlesize": 12, "axes.titleweight": "bold", "axes.titlelocation": "left",
    "axes.labelcolor": INK2, "axes.edgecolor": NEUTRAL, "xtick.color": INK2, "ytick.color": INK2,
    "axes.spines.top": False, "axes.spines.right": False, "axes.grid": True, "grid.color": GRID,
    "grid.linewidth": 0.8, "axes.axisbelow": True, "lines.linewidth": 2, "legend.frameon": False,
})

FIGURES, TABLES = [], []
SOURCE_NOTE = "Data: Football-Data.co.uk"

def save_fig(fig, name, source=SOURCE_NOTE):
    """Add a source line and save a 300-dpi PNG for the report."""
    fig.text(0.99, -0.01, source, ha="right", va="top", fontsize=7.5, color=INK2)   # below the axes, never over labels
    path = FIG / f"{name}.png"
    fig.savefig(path, bbox_inches="tight")
    FIGURES.append(path.name)
    plt.show()

def save_table(df, name, index=False):
    path = TAB / f"{name}.csv"
    df.to_csv(path, index=index)
    TABLES.append(path.name)
    return df

def season_label(y):  # 1993 -> '1993/94'
    return f"{y}/{str(y + 1)[-2:]}"

def season_ticks(ax, years, every=4):
    ticks = [y for y in years if (y - years[0]) % every == 0]
    ax.set_xticks(ticks); ax.set_xticklabels([season_label(y) for y in ticks], rotation=0)

def boot_mean_ci(x, B=4000):
    """95% percentile-bootstrap CI for a mean (resampling matches)."""
    x = np.asarray(x, dtype=float); x = x[~np.isnan(x)]
    means = x[RNG.integers(0, len(x), (B, len(x)))].mean(axis=1)
    return np.percentile(means, [2.5, 97.5])

def boot_diff_ci(a, b, B=4000):
    """95% bootstrap CI for mean(a) - mean(b), resampling each group independently."""
    a = np.asarray(a, float); b = np.asarray(b, float); a, b = a[~np.isnan(a)], b[~np.isnan(b)]
    d = a[RNG.integers(0, len(a), (B, len(a)))].mean(1) - b[RNG.integers(0, len(b), (B, len(b)))].mean(1)
    return np.percentile(d, [2.5, 97.5])

def wilson(k, n):
    lo, hi = proportion_confint(k, n, alpha=0.05, method="wilson")
    return lo, hi

print(f"Python {sys.version.split()[0]} | pandas {pd.__version__} | numpy {np.__version__} | "
      f"matplotlib {matplotlib.__version__} | scipy {scipy.__version__} | statsmodels {statsmodels.__version__} | "
      f"scikit-learn {sklearn.__version__}")

# %% [markdown]
# ## 2. Data acquisition
#
# | Source | Role | What is downloaded | Licence |
# |---|---|---|---|
# | **Football-Data.co.uk** | Primary | One CSV per Premier League season, 1993/94 → 2026/27 (34 files) | Free to use; no redistribution licence stated → data is downloaded at run time, not shipped |
# | **openfootball** | Cross-check + one supplement | `en.1.json` per season 2010/11 → 2026/27 (17 files), plus goal minutes for 2025/26 (`en.1-full.json`) | CC0 1.0 public domain |
#
# Files are cached in `data/raw/`. Completed seasons are downloaded once; **2026/27 is re-downloaded on every run** because it is still being played. Every file's URL, size, download time and SHA-256 fingerprint is recorded, so a run can be traced back to the exact bytes it used.

# %%
HEADERS = {"User-Agent": "student-data-project (non-commercial, educational)"}
FD_URL = "https://www.football-data.co.uk/mmz4281/{code}/E0.csv"
OF_URL = "https://raw.githubusercontent.com/openfootball/football.json/master/{folder}/{file}"

def fd_code(y): return f"{str(y)[-2:]}{str(y + 1)[-2:]}"   # 1993 -> '9394'
def of_folder(y): return f"{y}-{str(y + 1)[-2:]}"             # 2010 -> '2010-11'

def fetch(url, dest, force=False):
    """Download url -> dest unless cached. Returns a provenance record."""
    if dest.exists() and not force:
        data, status, when = dest.read_bytes(), "cached", None
    else:
        r = requests.get(url, headers=HEADERS, timeout=60)
        r.raise_for_status()
        data, status = r.content, "downloaded"
        when = datetime.now(timezone.utc).strftime("%Y-%m-%d %H:%M UTC")
        dest.write_bytes(data)
    return {"file": dest.name, "status": status, "downloaded_utc": when, "bytes": len(data),
            "sha256": hashlib.sha256(data).hexdigest()[:16], "url": url}

provenance = []
for y in range(FIRST_YEAR, CURRENT_YEAR + 1):
    provenance.append(fetch(FD_URL.format(code=fd_code(y)), RAW / "football-data" / f"E0_{fd_code(y)}.csv",
                            force=(y == CURRENT_YEAR)))
for y in range(OF_FIRST_YEAR, CURRENT_YEAR + 1):
    provenance.append(fetch(OF_URL.format(folder=of_folder(y), file="en.1.json"),
                            RAW / "openfootball" / f"en1_{of_folder(y)}.json", force=(y == CURRENT_YEAR)))
provenance.append(fetch(OF_URL.format(folder="2025-26", file="en.1-full.json"),
                        RAW / "openfootball" / "en1-full_2025-26.json"))

# Football-Data prints a "Last updated" date on its England page: record it.
try:
    page = requests.get("https://www.football-data.co.uk/englandm.php", headers=HEADERS, timeout=60).text
    m = re.search(r"Last updated:\s*([0-9]{2}/[0-9]{2}/[0-9]{2,4})", page)
    FD_LAST_UPDATED = m.group(1) if m else "not found"
except requests.RequestException as e:
    FD_LAST_UPDATED = f"unavailable ({type(e).__name__})"
RUN_UTC = datetime.now(timezone.utc).strftime("%Y-%m-%d %H:%M UTC")

prov = save_table(pd.DataFrame(provenance), "tab00_provenance")
print(f"Run at {RUN_UTC}. Football-Data 'Last updated': {FD_LAST_UPDATED}. "
      f"{len(prov)} files, {prov.bytes.sum() / 1e6:.1f} MB; status counts: {prov.status.value_counts().to_dict()}")
prov.head(3)

# %% [markdown]
# ## 3. Data preparation
#
# ### 3.1 Parsing Football-Data CSVs without losing rows
#
# An audit of the raw files (Milestone 1) found quirks that break a naïve `pd.read_csv`:
#
# | Quirk | Where | What naïve loading does | What this notebook does |
# |---|---|---|---|
# | Rows with **more fields than the header** (all extra fields empty) | 2003/04, 2004/05 (45 rows each) | **Silently drops 90 matches** | Reads with `csv.reader`; trims extra fields only after checking they are empty |
# | **Blank column names** at the end of the header | 1993/94 – 2002/03 | Creates junk columns | Values under blank names must be empty, then are ignored |
# | **Encodings:** UTF-8, UTF-8 with BOM, Latin-1 | BOM in 2021/22+, Latin-1 in 2004/05 | Mangled first column name / decode error | Try UTF-8 (BOM-aware), fall back to Latin-1 |
# | **Two date formats** | `dd/mm/yyyy` in 2002/03, 2015/16, 2017/18+; `dd/mm/yy` otherwise | Wrong or failed dates | Each value parsed by its own pattern; never guessed |
# | **Non-breaking spaces** in names | 2004/05 referees | `"\xa0U Rennie"` ≠ `"U Rennie"` | Normalised |
#
# **Rule:** no record is dropped or invented. A row with a problem is kept and flagged.

# %%
def decode(raw: bytes):
    try:
        return raw.decode("utf-8-sig"), ("utf-8-sig" if raw.startswith(b"\xef\xbb\xbf") else "utf-8")
    except UnicodeDecodeError:
        return raw.decode("latin-1"), "latin-1"

def clean_text(v: str) -> str:
    return re.sub(r"\s+", " ", v.replace("\xa0", " ")).strip()

def parse_date(s):
    if isinstance(s, str) and re.fullmatch(r"\d{1,2}/\d{1,2}/\d{4}", s):
        return pd.to_datetime(s, format="%d/%m/%Y")
    if isinstance(s, str) and re.fullmatch(r"\d{1,2}/\d{1,2}/\d{2}", s):
        return pd.to_datetime(s, format="%d/%m/%y")
    return pd.NaT

CORE = ["Div", "Date", "HomeTeam", "AwayTeam", "FTHG", "FTAG", "FTR"]
HALF = ["HTHG", "HTAG", "HTR"]
STATS = ["Referee", "HS", "AS", "HST", "AST", "HF", "AF", "HC", "AC", "HY", "AY", "HR", "AR"]
ODDS = ["B365H", "B365D", "B365A", "AvgCH", "AvgCD", "AvgCA"]
NUMERIC = ["FTHG", "FTAG", "HTHG", "HTAG", "HS", "AS", "HST", "AST", "HF", "AF", "HC", "AC",
           "HY", "AY", "HR", "AR"] + ODDS

def parse_fd(raw: bytes, year: int, fname: str):
    text, enc = decode(raw)
    rows = list(csv.reader(io.StringIO(text)))
    header = [clean_text(h) for h in rows[0]]
    named = [i for i, h in enumerate(header) if h]
    log = {"season": season_label(year), "encoding": enc, "data_lines": len(rows) - 1, "blank_lines": 0,
           "extra_fields_trimmed": 0, "extra_fields_with_content": 0, "named_field_missing": 0,
           "text_normalised": 0}
    recs = []
    for line_no, row in enumerate(rows[1:], start=2):
        if all(clean_text(v) == "" for v in row):
            log["blank_lines"] += 1           # a line of commas: not a match
            continue
        if len(row) < len(header):
            if any(header[i] for i in range(len(row), len(header))):
                log["named_field_missing"] += 1
            row = row + [""] * (len(header) - len(row))
        unnamed = [clean_text(v) for i, v in enumerate(row) if i >= len(header) or not header[i]]
        if any(unnamed):
            log["extra_fields_with_content"] += 1
        elif len(row) > len(header):
            log["extra_fields_trimmed"] += 1
        rec = {}
        for i in named:
            if header[i] not in rec:
                rec[header[i]] = clean_text(row[i])
                log["text_normalised"] += ("\xa0" in row[i])
        rec["unnamed_fields"] = "|".join(unnamed) if any(unnamed) else ""
        rec["source_line"] = line_no
        recs.append(rec)
    df = pd.DataFrame(recs).replace("", np.nan)
    keep = [c for c in CORE + HALF + STATS + ODDS if c in df.columns]
    df = df[keep + ["unnamed_fields", "source_line"]].copy()
    for c in NUMERIC:
        if c in df.columns:
            num = pd.to_numeric(df[c], errors="coerce")
            log.setdefault("non_numeric", 0)
            log["non_numeric"] += int((df[c].notna() & num.isna()).sum())
            df[c] = num
    df.insert(0, "date", [parse_date(s) for s in df["Date"]])
    df = df.rename(columns={"Date": "date_raw"})
    df.insert(0, "start_year", year); df.insert(0, "season", season_label(year))
    df["source_file"] = fname
    log["records"] = len(df)
    log["columns_present"] = keep
    return df, log

frames, parse_logs = [], []
for y in range(FIRST_YEAR, CURRENT_YEAR + 1):
    f = RAW / "football-data" / f"E0_{fd_code(y)}.csv"
    d, lg = parse_fd(f.read_bytes(), y, f.name)
    frames.append(d); parse_logs.append(lg)
fd = pd.concat(frames, ignore_index=True)
parse_log = pd.DataFrame(parse_logs).drop(columns="columns_present")

# Show the difference against naive pandas loading for the two problem seasons
for code in ["0304", "0405"]:
    naive = pd.read_csv(RAW / "football-data" / f"E0_{code}.csv", encoding="latin-1", on_bad_lines="skip")
    print(f"{code}: naive read_csv keeps {len(naive.dropna(how='all'))} rows; robust parser keeps "
          f"{int((fd.source_file == f'E0_{code}.csv').sum())}")
print(f"Total Football-Data records: {len(fd):,}")
parse_log[parse_log[["blank_lines", "extra_fields_trimmed", "extra_fields_with_content",
                      "named_field_missing", "text_normalised"]].sum(axis=1) > 0]

# %% [markdown]
# ### 3.2 openfootball: one score, three shapes
# openfootball stores a played score as `{"ht": [...], "ft": [...]}`, as `{"ft": [...]}`, or, for goalless draws in recent files, as a bare list `[0, 0]`. A parser that expects only the first shape **silently loses every 0–0**. All three shapes are normalised here, and unplayed fixtures are kept as unplayed.
#
# Team names differ between sources ("Manchester United FC" vs "Man United"). They are mapped with an **explicit dictionary** rather than fuzzy matching, so no club can be matched to the wrong one silently. Any unmapped name is reported.

# %%
OF_TO_FD = {
    "AFC Bournemouth": "Bournemouth", "Arsenal FC": "Arsenal", "Aston Villa": "Aston Villa",
    "Aston Villa FC": "Aston Villa", "Birmingham City": "Birmingham", "Blackburn Rovers": "Blackburn",
    "Blackpool FC": "Blackpool", "Bolton Wanderers": "Bolton", "Brentford FC": "Brentford",
    "Brighton & Hove Albion": "Brighton", "Brighton & Hove Albion FC": "Brighton", "Burnley FC": "Burnley",
    "Cardiff City": "Cardiff", "Chelsea FC": "Chelsea", "Coventry City FC": "Coventry",
    "Crystal Palace": "Crystal Palace", "Crystal Palace FC": "Crystal Palace", "Everton FC": "Everton",
    "Fulham FC": "Fulham", "Huddersfield Town": "Huddersfield", "Hull City": "Hull", "Hull City AFC": "Hull",
    "Ipswich Town FC": "Ipswich", "Leeds United FC": "Leeds", "Leicester City": "Leicester",
    "Leicester City FC": "Leicester", "Liverpool FC": "Liverpool", "Luton Town FC": "Luton",
    "Manchester City": "Man City", "Manchester City FC": "Man City", "Manchester United": "Man United",
    "Manchester United FC": "Man United", "Middlesbrough FC": "Middlesbrough", "Newcastle United": "Newcastle",
    "Newcastle United FC": "Newcastle", "Norwich City": "Norwich", "Norwich City FC": "Norwich",
    "Nottingham Forest FC": "Nott'm Forest", "Queens Park Rangers": "QPR", "Reading FC": "Reading",
    "Sheffield United": "Sheffield United", "Sheffield United FC": "Sheffield United",
    "Southampton FC": "Southampton", "Stoke City": "Stoke", "Sunderland AFC": "Sunderland",
    "Swansea City": "Swansea", "Tottenham Hotspur": "Tottenham", "Tottenham Hotspur FC": "Tottenham",
    "Watford FC": "Watford", "West Bromwich Albion": "West Brom", "West Bromwich Albion FC": "West Brom",
    "West Ham United": "West Ham", "West Ham United FC": "West Ham", "Wigan Athletic": "Wigan",
    "Wolverhampton Wanderers": "Wolves", "Wolverhampton Wanderers FC": "Wolves",
    # short forms used by the 2025/26 goal-minute file (en.1-full.json)
    "Arsenal": "Arsenal", "Bournemouth": "Bournemouth", "Brentford": "Brentford", "Burnley": "Burnley",
    "Everton": "Everton", "Fulham": "Fulham", "Leeds United": "Leeds", "Liverpool": "Liverpool",
    "Nottingham Forest": "Nott'm Forest", "Sunderland": "Sunderland",
}

def read_score(s):
    pair = lambda v: (v[0], v[1]) if isinstance(v, list) and len(v) == 2 and all(isinstance(i, int) for i in v) else None
    if s is None:
        return (np.nan,) * 4 + ("unplayed",)
    if isinstance(s, list) and pair(s):
        return pair(s) + (np.nan, np.nan, "bare_list")
    if isinstance(s, dict) and pair(s.get("ft")):
        ht = pair(s.get("ht"))
        return pair(s["ft"]) + (ht if ht else (np.nan, np.nan)) + ("dict_ft_ht" if ht else "dict_ft_only",)
    return (np.nan,) * 4 + ("unrecognised",)

of_rows = []
for y in range(OF_FIRST_YEAR, CURRENT_YEAR + 1):
    data = json.loads((RAW / "openfootball" / f"en1_{of_folder(y)}.json").read_text(encoding="utf-8"))
    for m in data["matches"]:
        ftH, ftA, htH, htA, shape = read_score(m.get("score"))
        of_rows.append({"start_year": y, "of_date": pd.to_datetime(m.get("date"), errors="coerce"),
                        "home_raw": m["team1"], "away_raw": m["team2"],
                        "HomeTeam": OF_TO_FD.get(m["team1"]), "AwayTeam": OF_TO_FD.get(m["team2"]),
                        "of_FTHG": ftH, "of_FTAG": ftA, "of_HTHG": htH, "of_HTAG": htA, "score_shape": shape})
of = pd.DataFrame(of_rows)
unmapped = sorted(set(of.loc[of.HomeTeam.isna(), "home_raw"]) | set(of.loc[of.AwayTeam.isna(), "away_raw"]))
print(f"openfootball fixtures: {len(of):,}; score shapes: {of.score_shape.value_counts().to_dict()}")
print(f"Unmapped team names: {unmapped or 'none'}")
print(f"Bare-list scores seen: {sorted(of.loc[of.score_shape == 'bare_list', ['of_FTHG', 'of_FTAG']].astype(int).astype(str).agg('-'.join, axis=1).unique())}")

# %% [markdown]
# ### 3.3 Referee names
# The same referee appears under several spellings: `M Dean`, `Mike Dean`, `M. L Dean`, `Dean, M. L.`. Grouping by the raw text would split one referee into several and distort any per-referee analysis.
#
# **Rule:** convert every name to *first initial + surname* (`Dean, M. L.` → `M Dean`). Different referees with the same surname stay separate when their initials differ (A Madley ≠ R Madley). A few one-off spellings with a different initial (e.g. `O Oliver`, 1 match) are probably typos, but there's no evidence to merge them, so they stay as they are. They all fall far below the 50-match threshold used in A3.

# %%
def normalise_referee(name):
    if not isinstance(name, str) or not name.strip():
        return np.nan
    name = clean_text(name)
    if "," in name:                                      # "Dean, M. L."
        surname, given = [p.strip() for p in name.split(",", 1)]
    else:                                                # "M. L Dean", "Mike Dean", "M Dean"
        parts = name.replace(".", ". ").split()
        surname, given = parts[-1], parts[0]
    surname = surname[:1].upper() + surname[1:]
    return f"{given[:1].upper()} {surname}"

fd["referee"] = fd["Referee"].map(normalise_referee)
ref_raw, ref_norm = fd["Referee"].nunique(), fd["referee"].nunique()
merges = (fd.dropna(subset=["Referee"]).groupby("referee")["Referee"]
          .agg(lambda s: sorted(s.unique())).loc[lambda s: s.str.len() > 1])
print(f"Referee names: {ref_raw} raw spellings -> {ref_norm} normalised referees "
      f"({len(merges)} referees had more than one spelling).")
merges.head(8).to_frame("raw spellings merged")

# %% [markdown]
# ### 3.4 Derived fields and analysis flags
#
# | Field | Definition |
# |---|---|
# | `complete` | `True` for 1993/94 – 2025/26. **2026/27 is in progress and is excluded from every season comparison.** |
# | `home_pts`, `away_pts`, `pts_gap` | 3/1/0 points; `pts_gap = home_pts − away_pts` (+3 home win, 0 draw, −3 away win) |
# | `shots_valid` | `False` for the 3 rows where shots on target > shots (validation check FD-16). Used **only** to exclude those rows from shot-based analyses |
# | `crowd` | `crowds` (normal) · `closed` (17 Jun 2020 – 17 May 2021) · `limited` (18–23 May 2021, up to 10,000 home fans) |
# | `dec2020` | Matches 2–31 Dec 2020, when some grounds admitted up to 2,000 fans. Kept in `closed` (attendance isn't in the data, so we can't tell which matches had fans) and tested in a sensitivity check |
#
# **Crowd dates (external facts):** the league restarted behind closed doors on 17 June 2020. Up to 2,000 fans were allowed in tier-2 areas from 2 December 2020, before tighter restrictions returned later that month. Up to 10,000 fans attended the final two rounds (18–23 May 2021). Sources are in Section 9.

# %%
fd["complete"] = fd.start_year < CURRENT_YEAR
fd["home_pts"] = np.select([fd.FTHG > fd.FTAG, fd.FTHG == fd.FTAG], [3, 1], 0)
fd["away_pts"] = np.select([fd.FTAG > fd.FTHG, fd.FTHG == fd.FTAG], [3, 1], 0)
fd["pts_gap"] = fd.home_pts - fd.away_pts
fd["goal_gap"] = fd.FTHG - fd.FTAG
fd["total_goals"] = fd.FTHG + fd.FTAG
fd["shots_valid"] = ~((fd.HST > fd.HS) | (fd.AST > fd.AS))   # NaN comparisons -> False -> valid

CLOSED_START, CLOSED_END = pd.Timestamp("2020-06-17"), pd.Timestamp("2021-05-17")
LIMITED_END = pd.Timestamp("2021-05-23")
fd["crowd"] = np.where((fd.date >= CLOSED_START) & (fd.date <= CLOSED_END), "closed",
                np.where((fd.date > CLOSED_END) & (fd.date <= LIMITED_END), "limited", "crowds"))
fd["dec2020"] = fd.date.between("2020-12-02", "2020-12-31")
fd = fd.sort_values(["date", "source_line"]).reset_index(drop=True)

M = fd[fd.complete].copy()   # completed seasons only: used for every comparison below
print(f"Completed-season matches: {len(M):,} | current season (kept separate): {int((~fd.complete).sum())}")
print(fd.groupby("crowd").size().to_dict(), "| Dec-2020 matches inside 'closed':", int(fd.dec2020.sum()))

# %% [markdown]
# ## 4. Data quality and validation
#
# Every check below runs on the data just loaded. A **PASS** means the code checked it and found nothing wrong. Problems are reported, not hidden.

# %%
checks = []
def check(name, ok, detail, status_if_bad="FAIL"):
    checks.append({"check": name, "status": "PASS" if ok else status_if_bad, "detail": detail})

def expected_matches(y): return 462 if y <= 1994 else 380
def expected_teams(y): return 22 if y <= 1994 else 20

bal = parse_log.blank_lines + parse_log.records == parse_log.data_lines
check("No record discarded (records + blank lines = data lines)", bal.all(),
      f"{parse_log.records.sum():,} records, {parse_log.blank_lines.sum()} blank lines (rows of commas only)")
check("Extra/unnamed fields contained no data", (parse_log.extra_fields_with_content == 0).all(),
      f"{parse_log.extra_fields_trimmed.sum()} rows had empty extra fields, trimmed safely")
check("No named column cut off in short rows", (parse_log.named_field_missing == 0).all(),
      f"{parse_log.named_field_missing.sum()} rows")
check("Numeric columns contain only numbers", (parse_log.non_numeric == 0).all(), f"{parse_log.non_numeric.sum()} bad values")
check("All dates parse", fd.date.notna().all(), f"{int(fd.date.isna().sum())} unparseable")
lo = pd.to_datetime(fd.start_year.astype(str) + "-08-01"); hi = pd.to_datetime((fd.start_year + 1).astype(str) + "-07-31")
check("Dates fall inside their season (1 Aug – 31 Jul)", fd.date.between(lo, hi).all(),
      f"{int((~fd.date.between(lo, hi)).sum())} outside")

cnt = M.groupby("start_year").size()
bad_cnt = {season_label(y): n for y, n in cnt.items() if n != expected_matches(y)}
check("Match count per completed season (462 or 380)", not bad_cnt, f"{len(cnt)} seasons; wrong: {bad_cnt or 'none'}")
unbal = []
for y, g in M.groupby("start_year"):
    h, a = g.HomeTeam.value_counts(), g.AwayTeam.value_counts()
    if len(h) != expected_teams(y) or (h != expected_teams(y) - 1).any() or (a != expected_teams(y) - 1).any():
        unbal.append(season_label(y))
check("Every team plays n−1 home and n−1 away", not unbal, f"unbalanced: {unbal or 'none'}")
dups = fd.duplicated(["start_year", "HomeTeam", "AwayTeam"]).sum()
check("No duplicate fixtures or self-matches", dups == 0 and (fd.HomeTeam != fd.AwayTeam).all(), f"{dups} duplicates")
implied = np.select([fd.FTHG > fd.FTAG, fd.FTHG < fd.FTAG], ["H", "A"], "D")
check("FTR agrees with full-time goals", (fd.FTR == implied).all(), f"{int((fd.FTR != implied).sum())} mismatches")
ht = fd[fd.start_year >= 1995]
implied_ht = np.select([ht.HTHG > ht.HTAG, ht.HTHG < ht.HTAG], ["H", "A"], "D")
check("HTR agrees with half-time goals (1995/96+)", (ht.HTR == implied_ht).all(), f"{int((ht.HTR != implied_ht).sum())} mismatches")
check("Half-time goals ≤ full-time goals", ((ht.HTHG <= ht.FTHG) & (ht.HTAG <= ht.FTAG)).all(), "")
missing_req = (int(fd[["date_raw", "HomeTeam", "AwayTeam", "FTHG", "FTAG", "FTR"]].isna().sum().sum())
               + int(fd.loc[fd.start_year >= 1995, HALF].isna().sum().sum())
               + int(fd.loc[fd.start_year >= 2000, STATS].isna().sum().sum()))
check("No missing values in required fields (core 1993+, half-time 1995+, stats 2000+)", missing_req == 0,
      f"{missing_req} missing (not imputed)")
bad_sot = fd[~fd.shots_valid]
check("Shots on target ≤ shots", bad_sot.empty,
      f"{len(bad_sot)} rows violate it → kept, excluded from shot analyses only", status_if_bad="FAIL (handled)")

# Cross-source comparison (2010/11 onward, played matches in both sources)
xs = fd.merge(of, on=["start_year", "HomeTeam", "AwayTeam"], how="left")
played_both = xs.FTHG.notna() & xs.of_FTHG.notna() & (xs.start_year >= OF_FIRST_YEAR)
ft_agree = (xs.FTHG == xs.of_FTHG) & (xs.FTAG == xs.of_FTAG)
ht_both = played_both & xs.of_HTHG.notna()
ht_agree = (xs.HTHG == xs.of_HTHG) & (xs.HTAG == xs.of_HTAG)
missing_fixture = int(((xs.start_year >= OF_FIRST_YEAR) & xs.score_shape.isna()).sum())
check("Every FD match (2010/11+) has an openfootball fixture", missing_fixture == 0, f"{missing_fixture} without")
check("Full-time scores agree across sources", (ft_agree | ~played_both).all(),
      f"{int((ft_agree & played_both).sum()):,}/{int(played_both.sum()):,} agree")
check("Half-time scores agree across sources", (ht_agree | ~ht_both).all(),
      f"{int((ht_agree & ht_both).sum()):,}/{int(ht_both.sum()):,} agree")
bare = played_both & (xs.score_shape == "bare_list")
check("openfootball bare-list scores are FD 0–0 results", ((xs.FTHG == 0) & (xs.FTAG == 0))[bare].all(),
      f"{int(bare.sum())} bare-list matches")
date_diff = played_both & (xs.of_date != xs.date)
check("Match dates agree across sources", not date_diff.any(),
      f"{int(date_diff.sum())} differ (all {sorted(xs.loc[date_diff].season.unique())}; "
      f"day gaps {sorted(int(v) for v in (xs.loc[date_diff, 'of_date'] - xs.loc[date_diff, 'date']).dt.days.unique())}) "
      "→ openfootball dates fall outside the season; Football-Data dates used", status_if_bad="WARN")
pending = (xs.FTHG.notna() & (xs.score_shape == "unplayed")).sum()
check("Current-season results present in both sources", pending == 0,
      f"{int(pending)} 2026/27 results not yet in openfootball (it updates later)", status_if_bad="INFO")

validation = save_table(pd.DataFrame(checks), "tab01_validation")
print(validation.status.value_counts().to_dict())
validation

# %% [markdown]
# **Reading the validation table**
# - The **FAIL (handled)** row is a genuine source error: 3 matches where shots on target exceed shots. They are listed below, kept in the master dataset, and left out only of the analyses that use shots (A2 shot metrics, A3 model, A7, A10).
# - The **WARN** row comes from openfootball, not Football-Data. 66 July-2020 matches are dated one year early (July 2019, before the season began). Football-Data's dates are used.
# - The **INFO** row is expected: openfootball publishes results later than Football-Data.

# %%
bad_sot[["season", "date", "HomeTeam", "AwayTeam", "HS", "HST", "AS", "AST", "source_file", "source_line"]]

# %% [markdown]
# ### 4.1 Which fields exist in which seasons
# Columns appear over time: results from 1993/94, half-time scores from 1995/96, match statistics and referees from 2000/01, closing odds from 2019/20. **Each analysis uses only the seasons where its fields exist.**

# %%
groups = {"Full-time result": ["FTHG", "FTAG", "FTR"], "Half-time score": ["HTHG", "HTAG"],
          "Shots / on target": ["HS", "AS", "HST", "AST"], "Corners": ["HC", "AC"], "Fouls": ["HF", "AF"],
          "Cards": ["HY", "AY", "HR", "AR"], "Referee": ["Referee"], "Bet365 odds": ["B365H"],
          "Closing avg odds": ["AvgCH"]}
years = list(range(FIRST_YEAR, CURRENT_YEAR + 1))
avail = np.array([[fd.loc[fd.start_year == y, cols].notna().all(axis=1).mean() if set(cols) <= set(fd.columns) else 0
                   for y in years] for cols in groups.values()])
fig, ax = plt.subplots(figsize=(11, 3.6))
ax.imshow(avail, aspect="auto", cmap=matplotlib.colors.ListedColormap([GRID, HOME]), vmin=0, vmax=1,
          interpolation="nearest")
ax.set_yticks(range(len(groups))); ax.set_yticklabels(groups.keys())
ax.set_xticks(range(0, len(years), 3)); ax.set_xticklabels([season_label(y) for y in years[::3]], fontsize=8)
ax.grid(False); ax.set_title("Data availability by season (blue = present for every match)")
ax.axvline(len(years) - 1.5, color=INK, lw=1, ls="--")
ax.text(len(years) - 1.4, -0.7, "in progress →", fontsize=8, color=INK2, va="bottom")
save_fig(fig, "fig01_data_availability")

# %% [markdown]
# ### 4.2 Analysis windows and exclusions
# This table lists, for each analysis, exactly which rows it uses and why any were left out.

# %%
n_complete = len(M)
windows = pd.DataFrame([
    ["A1 Home advantage trend", "1993/94–2025/26", n_complete, 0, "—"],
    ["A2 Crowds vs closed doors", "2017/18–2022/23 (crowds vs closed)", None, None, "limited-crowd matches; 3 FD-16 rows for shot metrics"],
    ["A3 Referees & cards", "2000/01–2025/26", int((M.start_year >= 2000).sum()), 3, "FD-16 rows (shots) in regression only"],
    ["A4 Goals & rule change", "1993/94–2025/26 (2nd-half share 1995/96+)", n_complete, 0, "—"],
    ["A5 Goal distribution", "1993/94–2025/26", n_complete, 0, "—"],
    ["A6 Half-time → full-time", "1995/96–2025/26", int((M.start_year >= 1995).sum()), 0, "1993–95 have no half-time scores"],
    ["A7 Shots", "2000/01–2025/26", int((M.start_year >= 2000).sum()) - 3, 3, "FD-16 rows"],
    ["A8 Corners", "2000/01–2025/26", int((M.start_year >= 2000).sum()), 0, "—"],
    ["A9 Competitive balance", "1993/94–2025/26", n_complete, 0, "tables are on-pitch points (no deductions)"],
    ["A10 Prediction", "train 2001/02→, test 2019/20–2025/26", None, 3, "FD-16 shots set to missing"],
], columns=["analysis", "seasons", "matches used", "rows excluded", "exclusion reason"])
# fill A2 / A10 counts from the actual flags
a2_scope = M[M.start_year.between(2017, 2022)]
windows.loc[1, "matches used"] = int((a2_scope.crowd != "limited").sum())
windows.loc[1, "rows excluded"] = int((a2_scope.crowd == "limited").sum())
windows.loc[9, "matches used"] = int(M.start_year.between(2001, 2025).sum())
save_table(windows, "tab02_analysis_windows")
windows

# %% [markdown]
# ### 4.3 Data limitations (apply to every result below)
# - **Team-level data only.** No player, possession, passing, tactical or event data. Football-Data has expected goals (xG) only for 2026/27, and its source isn't documented, so xG is not used.
# - **No attendance figures.** "Closed doors" is defined by date, so December 2020 matches with up to 2,000 fans can't be told apart from empty ones (handled with a sensitivity check).
# - **No goal minutes** in Football-Data. Second-half goals are the only timing measure across seasons; openfootball has goal minutes for 2025/26 only.
# - **Fouls and cards are referee decisions.** They measure what referees called, not what players did.
# - **Point deductions are not in the data.** Rebuilt league tables show on-pitch points, which differ from official tables in a few seasons.
# - **2026/27 is in progress** (refreshed historical data, not live). It's excluded from all comparisons and shown only where labelled.
