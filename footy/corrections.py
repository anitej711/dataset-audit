"""Score corrections confirmed against independent published match reports.

Football-Data.co.uk stays the source of truth. A value is changed only when
(1) openfootball disagrees with it, and (2) at least two independent match
reports agree with openfootball. Every change is listed here, applied in
multi.load_league, flagged in the `corrected` column and shown in the
validation report. The original value is kept in `fd_original`.
"""
CORRECTIONS = [
    {
        "league": "E2", "date": "2012-10-20", "home": "Portsmouth", "away": "Shrewsbury",
        "field": {"FTHG": (2, 3), "FTAG": (1, 1)},            # (Football-Data value, corrected value)
        "evidence": ["https://www.11v11.com/matches/portsmouth-v-shrewsbury-town-20-october-2012-299246/",
                     "https://www.worldfootball.net/report/league-one-2012-2013-portsmouth-fc-shrewsbury-town/liveticker/",
                     "https://www.skysports.com/football/portsmouth-vs-shrewsbury-town/262842"],
        "note": "Portsmouth 3-1 Shrewsbury (McLeod 90'); Football-Data has 2-1.",
    },
]

# The same club under two Football-Data spellings in different seasons (checked by hand:
# names that never appear in the same season and look alike). The later spelling wins.
# Different clubs with similar names are deliberately NOT merged: VfB Leipzig (1993/94) vs RB Leipzig,
# Reggiana vs Reggina, AC Ajaccio vs Gazélec Ajaccio, CD Aves vs AVS Futebol SAD.
TEAM_ALIASES = {
    "D1": {"M'Gladbach": "M'gladbach", "Dusseldorf": "Fortuna Dusseldorf"},
    "SP1": {"Villareal": "Villarreal"},
    "N1": {"Roda JC": "Roda", "Sparta": "Sparta Rotterdam"},
    "P1": {"Campomaior": "Campomaiorense", "Desp. Chaves": "Chaves", "Madeira": "Uniao Madeira"},
}


def apply_aliases(fd, league_code):
    al = TEAM_ALIASES.get(league_code, {})
    if not al:
        return fd, {}
    fd = fd.copy()
    counts = {}
    for old, new in al.items():
        n = int((fd.HomeTeam == old).sum() + (fd.AwayTeam == old).sum())
        if n:
            counts[f"{old} -> {new}"] = n
    fd["HomeTeam"], fd["AwayTeam"] = fd.HomeTeam.replace(al), fd.AwayTeam.replace(al)
    return fd, counts


# Disagreements where the published match reports agree with Football-Data (openfootball wrong).
CONFIRMED_FD = [
    ("E1", "2021-09-18", "Huddersfield 0-2 Nott'm Forest", "openfootball row was the 2022 play-off final (now excluded)"),
    ("E2", "2025-11-08", "Wycombe 4-1 Leyton Orient", "inside the Nov-Dec 2025 openfootball error block"),
    ("E3", "2025-11-08", "Colchester 0-2 Bromley", "inside the Nov-Dec 2025 openfootball error block"),
    ("N1", "2023-10-01", "NEC 1-3 Vitesse", "ESPN, footballwebpages: 1-3 (openfootball 1-2)"),
    ("P1", "2026-05-16", "Moreirense 0-0 AVS", "ESPN, Observador: 0-0 (openfootball 0-1)"),
    ("P1", "2026-05-16", "Casa Pia 1-1 Rio Ave", "oddslot, theScore: 1-1 (openfootball 2-1)"),
    ("E2", "2025-11-29", "Huddersfield 3-3 AFC Wimbledon", "Sports Mole: 3-3 (openfootball 2-0)"),
    ("E3", "2025-11-22", "Fleetwood 3-1 Shrewsbury", "Sporting Life, Sky: 3-1 (openfootball 1-0)"),
    ("I1", "2020-09-19", "Verona 0-0 Roma", "played 0-0; later awarded 3-0 to Verona (Roma fielded an ineligible player)"),
    ("F1", "2017-04-16", "Bastia 0-3 Lyon", "abandoned at half-time 0-0; awarded 0-3 by the LFP"),
]


def apply(m, league_code):
    """Return a copy with confirmed corrections applied and flagged."""
    import pandas as pd
    m = m.copy()
    m["corrected"] = False
    m["fd_original"] = None
    for c in CORRECTIONS:
        if c["league"] != league_code:
            continue
        sel = (m.date == pd.Timestamp(c["date"])) & (m.HomeTeam == c["home"]) & (m.AwayTeam == c["away"])
        assert sel.sum() == 1, f"correction target not found exactly once: {c}"
        i = m.index[sel][0]
        orig = {}
        for f, (old, new) in c["field"].items():
            assert m.at[i, f] == old, f"{c}: expected {f}={old}, found {m.at[i, f]}"
            orig[f] = old
            m.at[i, f] = new
        h, a = m.at[i, "FTHG"], m.at[i, "FTAG"]
        m.at[i, "FTR"] = "H" if h > a else ("A" if a > h else "D")
        m.at[i, "corrected"] = True
        m.at[i, "fd_original"] = str(orig)
    return m
