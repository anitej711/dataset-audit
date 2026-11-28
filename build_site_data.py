"""Build the dashboard's JSON (Milestone 3 → consumed by Milestone 4).

    python run_pipeline.py          # download + validate raw data first
    python build_site_data.py       # analyses + model → build/site_data/*.json (validated)

Writes nothing if validation fails (exit code 1).
"""
import sys
import time
import warnings

import pandas as pd

from footy import analyses, checks, config, download, model, openfootball, prepare, site_data

warnings.filterwarnings("ignore", category=FutureWarning)
OUT = config.ROOT / "build" / "site_data"


def main() -> int:
    t0 = time.time()
    manifest = download.load_manifest()
    if not manifest:
        print("No data/raw/manifest.json: run `python run_pipeline.py` first.")
        return 1
    fd_raw, fd_notes = prepare.load_football_data()
    of_frames, of_notes = [], {}
    for y in config.OF_SEASONS:
        path = config.RAW_DIR / "openfootball" / f"en1_{config.of_folder(y)}.json"
        if path.exists():
            df, n = openfootball.parse_season(path.read_bytes(), y, path.name)
            of_frames.append(df); of_notes[y] = n
    of = pd.concat(of_frames, ignore_index=True)

    check_results = checks.check_football_data(fd_raw.copy(), fd_notes, manifest)
    check_results += checks.check_openfootball(of, of_notes, manifest)
    check_results += checks.cross_source(fd_raw.copy(), of)[1]

    matches = prepare.add_derived(fd_raw)
    M = prepare.completed(matches)
    goals, _ = prepare.load_goal_minutes()
    results = analyses.run_all(M, goals_2526=goals)
    P = model.build_features(matches)
    evaluation = model.evaluate(model.walk_forward(P))
    upcoming = model.predict_upcoming(P, of)
    _, _, _, elo_end = model.elo_ratings(P)

    bundle = site_data.build_bundle(matches, manifest, check_results, results, evaluation, upcoming, elo_end)
    errors = site_data.validate_bundle(bundle)
    if errors:
        print("Site data INVALID, nothing written:")
        for e in errors[:50]:
            print("  -", e)
        return 1
    paths = site_data.write_bundle(bundle, OUT)
    for p in paths:
        print(f"  {p.relative_to(config.ROOT)}  {p.stat().st_size / 1024:.0f} KB")
    print(f"Valid site data written in {time.time() - t0:.0f}s "
          f"({len(bundle['teams'])} team-seasons, {len(bundle['model']['upcoming']['fixtures'])} upcoming fixtures).")
    return 0


if __name__ == "__main__":
    sys.exit(main())
