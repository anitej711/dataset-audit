"""Download (or reuse cached) data for all 11 leagues, validate them and write the report.

    python run_leagues.py            # cached completed seasons, refresh current season
    python run_leagues.py --offline  # no network: use what is on disk
"""
import sys
import warnings

from footy import multi, multi_report

if __name__ == "__main__":
    warnings.filterwarnings("ignore", category=FutureWarning)
    res = multi.run(download_first="--offline" not in sys.argv)
    path = multi_report.write(res)
    fails = [(k, c["id"]) for k, r in res.items() for c in r["checks"] if c["status"] == "FAIL"]
    print(f"Report: {path}")
    print("FAIL checks:", fails or "none")
    sys.exit(1 if fails else 0)
