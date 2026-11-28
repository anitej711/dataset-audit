"""Milestone 1 pipeline: download -> parse -> validate -> report.

    python run_pipeline.py                # completed seasons from cache, current season refreshed
    python run_pipeline.py --refresh-all  # re-download every file
    python run_pipeline.py --strict       # exit with code 1 if any check FAILs

Outputs
    data/raw/...                       raw files + manifest.json  (git-ignored)
    data/processed/fd_matches.csv      every Football-Data record, with qc_flags (git-ignored)
    data/processed/of_matches.csv      every openfootball fixture, normalised (git-ignored)
    data/processed/cross_source.csv    match-by-match comparison (git-ignored)
    reports/validation_report.md       human-readable report (commit this)
    reports/validation_results.json    full results incl. every example row
"""
import argparse
import sys
from collections import Counter

import pandas as pd

from footy import checks, config, download, football_data, openfootball, report


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--refresh-all", action="store_true", help="re-download every file")
    ap.add_argument("--strict", action="store_true", help="exit 1 if any check fails")
    args = ap.parse_args()

    print("1/4 Downloading (cached seasons reused, current season refreshed)…")
    manifest = download.download_all(refresh_all=args.refresh_all)
    statuses = Counter(v.get("status") for k, v in manifest.items() if not k.startswith("_"))
    print(f"    files: {dict(statuses)}")

    print("2/4 Parsing Football-Data CSVs…")
    fd_frames, fd_notes = [], {}
    for y in config.SEASONS:
        path = config.RAW_DIR / "football-data" / f"E0_{config.fd_code(y)}.csv"
        if path.exists():
            df, notes = football_data.parse_season(path.read_bytes(), y, path.name)
            fd_frames.append(df)
            fd_notes[y] = notes
    fd = pd.concat(fd_frames, ignore_index=True)

    print("    Parsing openfootball JSON…")
    of_frames, of_notes = [], {}
    for y in config.OF_SEASONS:
        path = config.RAW_DIR / "openfootball" / f"en1_{config.of_folder(y)}.json"
        if path.exists():
            df, notes = openfootball.parse_season(path.read_bytes(), y, path.name)
            of_frames.append(df)
            of_notes[y] = notes
    of = pd.concat(of_frames, ignore_index=True)

    print("3/4 Validating…")
    results = checks.check_football_data(fd, fd_notes, manifest)
    results += checks.check_openfootball(of, of_notes, manifest)
    xs, xs_results = checks.cross_source(fd, of)
    results += xs_results

    config.PROCESSED_DIR.mkdir(parents=True, exist_ok=True)
    fd.to_csv(config.PROCESSED_DIR / "fd_matches.csv", index=False)
    of.to_csv(config.PROCESSED_DIR / "of_matches.csv", index=False)
    xs.to_csv(config.PROCESSED_DIR / "cross_source.csv", index=False)

    print("4/4 Writing report…")
    md_path, json_path = report.write(results, fd, fd_notes, xs, manifest)

    print()
    for r in results:
        print(f"  {r['status']:<4}  {r['id']:<6} {r['title']}")
    counts = Counter(r["status"] for r in results)
    print(f"\n  {dict(counts)}  ->  {md_path}")
    return 1 if args.strict and counts.get("FAIL") else 0


if __name__ == "__main__":
    sys.exit(main())
