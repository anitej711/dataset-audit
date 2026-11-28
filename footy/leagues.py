"""League registry for the multi-league site (Milestone 4).

Everything league-specific lives here. Facts were researched on 27 Nov 2026;
sources are listed in DATA_SOURCES.md ("Crowd periods by country").

Crowd labels (per match date):
  closed   league-wide no-fans rule in force
  limited  capped, partial or patchy attendance -> excluded from BOTH groups
           in crowd comparisons (conservative: when the rules were mixed or
           uncertain we use 'limited', never 'closed')
  crowds   everything else
Windows are inclusive date ranges.
"""
from dataclasses import dataclass, field

import pandas as pd


@dataclass(frozen=True)
class League:
    code: str                  # Football-Data code (E0, SP1, ...)
    slug: str                  # URL slug
    name: str
    country: str
    of_code: str | None        # openfootball code (en.1, es.1, ...)
    fmt: str = "rr"            # "rr" = double round robin; "split" = Scottish split format
    rules_2023: bool = False   # 2023/24 added-time + dissent directive applies (verified: England only)
    windows: tuple = ()        # ((start, end, label, note), ...)
    known_short_seasons: dict = field(default_factory=dict)   # start_year -> note (curtailed/cancelled)


ENGLAND = (
    ("2020-06-01", "2021-05-17", "closed", "Restart behind closed doors (PL from 17 Jun 2020); 2020/21 closed except Dec 2020 tier-2 areas (≤2,000 fans) - see dec2020 sensitivity"),
    ("2021-05-18", "2021-05-31", "limited", "Up to 10,000 fans for the final rounds"),
)
WINDOWS = {
    "England": ENGLAND,
    "Scotland": (
        ("2020-08-01", "2021-05-16", "closed", "2020/21 mostly behind closed doors; small limited crowds at some grounds under the tier system"),
    ),
    "Germany": (
        ("2020-05-16", "2020-06-27", "closed", "Bundesliga restart 16 May 2020 behind closed doors"),
        ("2020-09-18", "2020-11-01", "limited", "Six-week trial: up to 20% capacity, subject to local infection rates"),
        ("2020-11-02", "2021-05-22", "closed", "Closed doors from 2 Nov 2020 (second lockdown) to season end"),
        ("2021-08-13", "2022-05-14", "limited", "2021/22: capacity caps and regional/national ghost games (from 28 Dec 2021)"),
    ),
    "Spain": (
        ("2020-06-11", "2020-07-19", "closed", "La Liga restart behind closed doors"),
        ("2020-09-12", "2021-05-14", "closed", "2020/21 behind closed doors"),
        ("2021-05-15", "2021-05-23", "limited", "Last two rounds: fans in some regions (≤30%, ≤5,000)"),
        ("2021-08-13", "2022-05-22", "limited", "2021/22 started at 40% capacity"),
    ),
    "Italy": (
        ("2020-06-20", "2020-08-02", "closed", "Serie A restart behind closed doors"),
        ("2020-09-19", "2020-10-25", "limited", "Up to 1,000 fans"),
        ("2020-10-26", "2021-05-23", "closed", "Closed doors again from 26 Oct 2020"),
        ("2021-08-21", "2022-05-22", "limited", "2021/22 capacity limits"),
    ),
    "France": (
        ("2020-08-21", "2020-10-29", "limited", "Up to 5,000 fans, with local closed-door exceptions"),
        ("2020-10-30", "2021-05-15", "closed", "Closed doors from the second lockdown"),
        ("2021-05-16", "2021-05-23", "limited", "Final rounds: attendance rules uncertain - excluded"),
        ("2021-08-06", "2022-05-21", "limited", "2021/22 on-and-off restrictions"),
    ),
    "Netherlands": (
        ("2020-09-12", "2020-09-28", "limited", "First rounds: about one-third capacity, no singing"),
        ("2020-09-29", "2021-04-22", "closed", "Fans banned from end of September 2020"),
        ("2021-04-23", "2021-05-16", "limited", "Fieldlab test events (≤15%) and season end - excluded"),
        ("2021-08-13", "2022-05-15", "limited", "2021/22: closed from early Nov 2021 to late Jan 2022, caps otherwise"),
    ),
    "Portugal": (
        ("2020-06-03", "2020-07-26", "closed", "Primeira Liga restart behind closed doors"),
        ("2020-09-18", "2020-10-02", "closed", "2020/21 behind closed doors"),
        ("2020-10-03", "2020-10-03", "limited", "Pilot: Santa Clara v Gil Vicente with ~1,000 fans; whole matchday excluded"),
        ("2020-10-04", "2020-10-22", "closed", "Behind closed doors"),
        ("2020-10-23", "2020-10-25", "limited", "Santa Clara v Sporting with public (24 Oct); whole matchday excluded"),
        ("2020-10-26", "2021-05-19", "closed", "2020/21 behind closed doors to season end"),
        ("2021-08-06", "2022-05-15", "limited", "2021/22 started at 33% capacity"),
    ),
}

_L = [
    League("E0", "premier-league", "Premier League", "England", "en.1", rules_2023=True),
    League("E1", "championship", "Championship", "England", "en.2", rules_2023=True),
    League("E2", "league-one", "League One", "England", "en.3", rules_2023=True,
           known_short_seasons={2019: "2019/20 curtailed (final table on points per game); Bury expelled - 23 teams"}),
    League("E3", "league-two", "League Two", "England", "en.4", rules_2023=True,
           known_short_seasons={2019: "2019/20 curtailed (final table on points per game)"}),
    League("SC0", "scottish-premiership", "Scottish Premiership", "Scotland", "sco.1", fmt="split",
           known_short_seasons={2019: "2019/20 ended early (March 2020)"}),
    League("D1", "bundesliga", "Bundesliga", "Germany", "de.1"),
    League("SP1", "la-liga", "La Liga", "Spain", "es.1"),
    League("I1", "serie-a", "Serie A", "Italy", "it.1"),
    League("F1", "ligue-1", "Ligue 1", "France", "fr.1",
           known_short_seasons={2019: "2019/20 cancelled in March 2020"}),
    League("N1", "eredivisie", "Eredivisie", "Netherlands", "nl.1",
           known_short_seasons={2019: "2019/20 cancelled in March 2020"}),
    League("P1", "primeira-liga", "Primeira Liga", "Portugal", "pt.1"),
]
LEAGUES = {l.code: l for l in _L}
LEAGUES = {code: League(**{**l.__dict__, "windows": WINDOWS[l.country]}) for code, l in LEAGUES.items()}
BY_SLUG = {l.slug: l for l in LEAGUES.values()}

DEC2020 = (pd.Timestamp("2020-12-02"), pd.Timestamp("2020-12-31"))


def crowd_labels(league: League, dates: pd.Series) -> pd.Series:
    out = pd.Series("crowds", index=dates.index, dtype=object)
    for start, end, label, _ in league.windows:
        out[dates.between(pd.Timestamp(start), pd.Timestamp(end))] = label
    return out


def season_window(start_years: pd.Series):
    """Plausible date range for a season: 1 Jul -> 15 Aug next year (covers July starts and Aug 2020 finishes)."""
    lo = pd.to_datetime(start_years.astype(str) + "-07-01")
    hi = pd.to_datetime((start_years + 1).astype(str) + "-08-15")
    return lo, hi
