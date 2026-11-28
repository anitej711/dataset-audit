"""Team names. Football-Data.co.uk spellings are the canonical names.

The mapping is written out by hand rather than fuzzy-matched, so a new or
changed name can't be matched to the wrong club by accident. Any name not
listed here is reported as unmapped by the validation step.
"""

# Every Premier League name Football-Data.co.uk used from 1993/94 to 2026/27
# (51 clubs, taken from the audited files).
CANONICAL_TEAMS = {
    "Arsenal", "Aston Villa", "Barnsley", "Birmingham", "Blackburn", "Blackpool",
    "Bolton", "Bournemouth", "Bradford", "Brentford", "Brighton", "Burnley",
    "Cardiff", "Charlton", "Chelsea", "Coventry", "Crystal Palace", "Derby",
    "Everton", "Fulham", "Huddersfield", "Hull", "Ipswich", "Leeds", "Leicester",
    "Liverpool", "Luton", "Man City", "Man United", "Middlesbrough", "Newcastle",
    "Norwich", "Nott'm Forest", "Oldham", "Portsmouth", "QPR", "Reading",
    "Sheffield United", "Sheffield Weds", "Southampton", "Stoke", "Sunderland",
    "Swansea", "Swindon", "Tottenham", "Watford", "West Brom", "West Ham",
    "Wigan", "Wimbledon", "Wolves",
}

# openfootball name -> canonical name. openfootball sometimes adds "FC"/"AFC"
# and sometimes doesn't, even for the same club, so both forms are listed.
OPENFOOTBALL_TO_CANONICAL = {
    "AFC Bournemouth": "Bournemouth",
    "Arsenal FC": "Arsenal",
    "Aston Villa": "Aston Villa", "Aston Villa FC": "Aston Villa",
    "Birmingham City": "Birmingham", "Birmingham City FC": "Birmingham",
    "Blackburn Rovers": "Blackburn", "Blackburn Rovers FC": "Blackburn",
    "Blackpool FC": "Blackpool",
    "Bolton Wanderers": "Bolton", "Bolton Wanderers FC": "Bolton",
    "Brentford FC": "Brentford",
    "Brighton & Hove Albion": "Brighton", "Brighton & Hove Albion FC": "Brighton",
    "Burnley FC": "Burnley",
    "Cardiff City": "Cardiff", "Cardiff City FC": "Cardiff",
    "Chelsea FC": "Chelsea",
    "Coventry City FC": "Coventry",
    "Crystal Palace": "Crystal Palace", "Crystal Palace FC": "Crystal Palace",
    "Everton FC": "Everton",
    "Fulham FC": "Fulham",
    "Huddersfield Town": "Huddersfield", "Huddersfield Town AFC": "Huddersfield",
    "Hull City": "Hull", "Hull City AFC": "Hull",
    "Ipswich Town FC": "Ipswich",
    "Leeds United FC": "Leeds",
    "Leicester City": "Leicester", "Leicester City FC": "Leicester",
    "Liverpool FC": "Liverpool",
    "Luton Town FC": "Luton",
    "Manchester City": "Man City", "Manchester City FC": "Man City",
    "Manchester United": "Man United", "Manchester United FC": "Man United",
    "Middlesbrough FC": "Middlesbrough",
    "Newcastle United": "Newcastle", "Newcastle United FC": "Newcastle",
    "Norwich City": "Norwich", "Norwich City FC": "Norwich",
    "Nottingham Forest FC": "Nott'm Forest",
    "Queens Park Rangers": "QPR", "Queens Park Rangers FC": "QPR",
    "Reading FC": "Reading",
    "Sheffield United": "Sheffield United", "Sheffield United FC": "Sheffield United",
    "Southampton FC": "Southampton",
    "Stoke City": "Stoke", "Stoke City FC": "Stoke",
    "Sunderland AFC": "Sunderland",
    "Swansea City": "Swansea", "Swansea City AFC": "Swansea",
    "Tottenham Hotspur": "Tottenham", "Tottenham Hotspur FC": "Tottenham",
    "Watford FC": "Watford",
    "West Bromwich Albion": "West Brom", "West Bromwich Albion FC": "West Brom",
    "West Ham United": "West Ham", "West Ham United FC": "West Ham",
    "Wigan Athletic": "Wigan", "Wigan Athletic FC": "Wigan",
    "Wolverhampton Wanderers": "Wolves", "Wolverhampton Wanderers FC": "Wolves",
    # short forms used by the 2025/26 goal-minute file (en.1-full.json)
    "Arsenal": "Arsenal", "Bournemouth": "Bournemouth", "Brentford": "Brentford", "Burnley": "Burnley",
    "Everton": "Everton", "Fulham": "Fulham", "Leeds United": "Leeds", "Liverpool": "Liverpool",
    "Nottingham Forest": "Nott'm Forest", "Sunderland": "Sunderland",
}


def to_canonical(openfootball_name: str):
    """Return the canonical name, or None if the name is not in the mapping."""
    return OPENFOOTBALL_TO_CANONICAL.get(openfootball_name)
