"""Build the per-club story JSON for the portfolio site.

    python build_club_data.py            # uses the data on disk (run run_leagues.py first)
Writes site/public/data/{index.json, <league>/league.json, <league>/<club>.json}.
"""
import sys
import time
import warnings
from pathlib import Path

from footy import club_data, leagues, multi

if __name__ == "__main__":
    warnings.filterwarnings("ignore", category=FutureWarning)
    out = Path(__file__).parent / "site" / "public" / "data"
    out.mkdir(parents=True, exist_ok=True)
    codes = sys.argv[1:] or list(leagues.LEAGUES)
    t = time.time()
    res = multi.run([leagues.LEAGUES[c] for c in codes], download_first=False)
    idx = club_data.build_all(out, results=res)
    for l in idx["leagues"]:
        print(f"{l['code']:4} {l['clubs']:3} clubs ({l['current_clubs']} in 2026/27)")
    size = sum(p.stat().st_size for p in out.rglob("*.json"))
    print(f"{sum(l['clubs'] for l in idx['leagues'])} club files, {size / 1e6:.1f} MB, {time.time() - t:.0f}s")
