"""Write the validation report (Markdown for people, JSON for machines)."""
import json
from datetime import datetime, timezone

import pandas as pd

from . import config

ICON = {"PASS": "✅ PASS", "INFO": "ℹ️ INFO", "WARN": "⚠️ WARN", "FAIL": "❌ FAIL"}


def _md_table(rows: list[dict]) -> str:
    if not rows:
        return "_none_\n"
    cols = list(rows[0].keys())
    lines = ["| " + " | ".join(cols) + " |", "|" + "---|" * len(cols)]
    for r in rows:
        lines.append("| " + " | ".join(str(r.get(c, "")).replace("|", "\\|") for c in cols) + " |")
    return "\n".join(lines) + "\n"


def season_table(fd: pd.DataFrame, fd_notes: dict) -> list[dict]:
    rows = []
    for y in config.SEASONS:
        if y not in fd_notes:
            rows.append({"season": config.season_label(y), "status": "MISSING FILE"})
            continue
        g, n = fd[fd["start_year"] == y], fd_notes[y]
        rows.append({
            "season": config.season_label(y),
            "state": "in progress" if y == config.CURRENT_START_YEAR else "complete",
            "matches": len(g),
            "expected": config.expected_matches(y),
            "teams": len(set(g["HomeTeam"]) | set(g["AwayTeam"])),
            "encoding": n["encoding"],
            "empty unnamed fields trimmed": n["rows_with_empty_unnamed"],
            "blank lines": len(n["blank_lines"]),
            "rows flagged": int((g["qc_flags"] != "").sum()),
        })
    return rows


def cross_table(xs: pd.DataFrame) -> list[dict]:
    rows = []
    for season, g in xs.groupby("season"):
        compared = g["category"].isin(["FT_AGREE", "FT_MISMATCH"])
        ht = g["ht_agree"].notna()
        rows.append({
            "season": season,
            "compared": int(compared.sum()),
            "FT agree": int((g["category"] == "FT_AGREE").sum()),
            "FT mismatch": int((g["category"] == "FT_MISMATCH").sum()),
            "HT compared": int(ht.sum()),
            "HT mismatch": int((g.loc[ht, "ht_agree"] == False).sum()),  # noqa: E712
            "date differs": int((compared & g["date_diff_days"].fillna(0).ne(0)).sum()),
            "OF pending": int((g["category"] == "OF_RESULT_PENDING").sum()),
            "unmatched": int(g["category"].isin(["FD_ONLY_NO_OF_FIXTURE", "OF_ONLY_PLAYED"]).sum()),
        })
    return rows


def write(results, fd, fd_notes, xs, manifest) -> tuple[str, str]:
    config.REPORTS_DIR.mkdir(parents=True, exist_ok=True)
    now = datetime.now(timezone.utc).strftime("%Y-%m-%d %H:%M UTC")
    counts = {s: sum(r["status"] == s for r in results) for s in ["PASS", "INFO", "WARN", "FAIL"]}
    page = manifest.get("_football_data_page", {})
    files = {k: v for k, v in manifest.items() if not k.startswith("_")}

    md = [f"# Milestone 1 — Data Validation Report\n",
          f"_Generated {now} by `python run_pipeline.py`. Re-running regenerates this file._\n",
          "## Summary\n",
          f"**{counts['PASS']} PASS · {counts['INFO']} INFO · {counts['WARN']} WARN · {counts['FAIL']} FAIL** "
          f"({len(results)} checks)\n",
          f"- Football-Data records: **{len(fd)}** across {fd['season'].nunique()} seasons "
          f"({config.season_label(config.FIRST_START_YEAR)}–{config.season_label(config.CURRENT_START_YEAR)}); "
          f"rows carrying a QC flag: **{int((fd['qc_flags'] != '').sum())}** (kept, not removed).",
          f"- Football-Data site 'Last updated': **{page.get('last_updated_text') or 'not found'}** "
          f"(checked {page.get('checked_at_utc')}).",
          f"- {config.season_label(config.CURRENT_START_YEAR)} is in progress: it is re-downloaded on every run and "
          "is **refreshed historical data, not live data**.\n",
          "Status key: PASS = checked, nothing wrong · INFO = known source quirk, handled, nothing lost · "
          "WARN = worth knowing, results unaffected · FAIL = rule broken or sources disagree; rows kept and listed below.\n",
          "## Checks\n",
          _md_table([{"ID": r["id"], "Check": r["title"], "Status": ICON[r["status"]], "Detail": r["detail"]}
                     for r in results]),
          "## Per-season summary (Football-Data, Premier League)\n",
          _md_table(season_table(fd, fd_notes)),
          "## Cross-source agreement (Football-Data vs openfootball)\n",
          "Matched on (season, home team, away team) after converting team names to the canonical list.\n",
          _md_table(cross_table(xs)),
          "## Unresolved discrepancies and flagged rows\n"]

    flagged = [r for r in results if r["status"] in ("FAIL", "WARN") and r["examples"]]
    if not flagged:
        md.append("_None._\n")
    for r in flagged:
        md.append(f"### {r['id']} — {r['title']} ({r['status']})\n")
        ex = r["examples"]
        md.append(_md_table(ex[:40]))
        if len(ex) > 40:
            md.append(f"\n_…{len(ex) - 40} more in `reports/validation_results.json`._\n")

    info_examples = [r for r in results if r["status"] == "INFO" and r["examples"]]
    if info_examples:
        md.append("## Handled quirks (details)\n")
        for r in info_examples:
            md.append(f"### {r['id']} — {r['title']}\n")
            md.append(_md_table(r["examples"][:20]))

    md += ["## Provenance\n",
           _md_table([{"file": k, "status": v.get("status"), "fetched (UTC)": v.get("fetched_at_utc"),
                       "bytes": v.get("bytes"), "sha256": (v.get("sha256") or "")[:12],
                       "url": v.get("url")} for k, v in sorted(files.items())]),
           "\n## Attribution\n",
           "- Match results, statistics and odds: **Football-Data.co.uk** (https://www.football-data.co.uk). "
           "Free to download; no redistribution licence is stated, so raw files are not committed to Git.",
           "- Cross-check data: **openfootball** (https://github.com/openfootball/football.json), "
           "CC0 1.0 public-domain dedication.\n"]

    md_path = config.REPORTS_DIR / "validation_report.md"
    md_path.write_text("\n".join(md), encoding="utf-8")

    json_path = config.REPORTS_DIR / "validation_results.json"
    json_path.write_text(json.dumps({"generated_utc": now, "summary": counts, "checks": results,
                                     "football_data_page": page}, indent=2, default=str), encoding="utf-8")
    return str(md_path), str(json_path)
