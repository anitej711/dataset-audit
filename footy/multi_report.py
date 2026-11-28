"""Write reports/multi_league_validation.{md,json} from multi.run() results."""
import json
from datetime import datetime, timezone

from . import config
from .corrections import CONFIRMED_FD, CORRECTIONS


def _ranges(ys):
    if not ys:
        return "—"
    out, start = [], ys[0]
    for a, b in zip(ys, ys[1:] + [None]):
        if b != a + 1:
            out.append(config.season_label(start) if start == a else f"{config.season_label(start)}–{config.season_label(a)}")
            start = b
    return ", ".join(out)


def write(results: dict, out_dir=None):
    out_dir = out_dir or (config.ROOT / "reports")
    out_dir.mkdir(exist_ok=True)
    now = datetime.now(timezone.utc).strftime("%Y-%m-%d %H:%M UTC")
    L = []
    L += ["# Multi-league validation report", "",
          f"Generated {now} by `python run_leagues.py`. Every number below comes from that run.", "",
          "Football-Data.co.uk is the source of truth. openfootball (CC0) is an independent cross-check.", "",
          "## Summary", "",
          "| League | Matches | Seasons | PASS | WARN | FAIL | INFO | FT agree with openfootball |",
          "|---|---:|---|---:|---:|---:|---:|---|"]
    for code, r in results.items():
        lg, m, meta = r["league"], r["matches"], r["meta"]
        st = {s: sum(c["status"] == s for c in r["checks"]) for s in ("PASS", "WARN", "FAIL", "INFO")}
        xs = meta["cross_source"]
        agree = f"{xs['ft_agree']:,} / {xs['compared']:,}" if xs.get("compared") else "—"
        L.append(f"| {lg.name} (`{code}`) | {len(m):,} | {_ranges(meta['seasons'])} | {st['PASS']} | {st['WARN']} | {st['FAIL']} | {st['INFO']} | {agree} |")
    L += ["", "## Field coverage (seasons where the field is ≥98% complete)", "",
          "An analysis that needs a field uses only these seasons. Missing values are never imputed.", "",
          "| League | Half-time | Shots | Corners | Fouls | Cards | Referee | Closing odds |", "|---|---|---|---|---|---|---|---|"]
    for code, r in results.items():
        c = r["meta"]["coverage"]
        L.append(f"| `{code}` | " + " | ".join(_ranges(c[k]) for k in ("half_time", "shots", "corners", "fouls", "cards", "referee", "closing_odds")) + " |")
    L += ["", "## Cross-source disagreements", "",
          "| League | Disagreements | By kind | By season |", "|---|---:|---|---|"]
    for code, r in results.items():
        xs = r["meta"]["cross_source"]
        if xs.get("compared"):
            L.append(f"| `{code}` | {xs['compared'] - xs['ft_agree']} | {xs.get('mismatch_kinds') or '—'} | {xs.get('mismatch_by_season') or '—'} |")
    L += ["", "Kinds: `openfootball_block` = 10 or more disagreements in one season (a run of wrong openfootball results); "
          "`awarded_result` = one source holds an awarded 3-0, the other the score on the pitch; `isolated` = anything else.", "",
          "### Disagreements checked against published match reports", "",
          "| League | Date | Match (Football-Data) | Finding |", "|---|---|---|---|"]
    L += [f"| `{a}` | {b} | {c} | {d} |" for a, b, c, d in CONFIRMED_FD]
    L += ["", "### Corrections applied to Football-Data (confirmed by independent match reports)", ""]
    for c in CORRECTIONS:
        L.append(f"- `{c['league']}` {c['date']} {c['home']} v {c['away']}: {c['note']} Evidence: " + ", ".join(c["evidence"]))
    L += ["", "Corrected rows carry `corrected = True` and keep the original values in `fd_original`.", "",
          "### Play-off matches", "",
          "openfootball includes play-off ties for some divisions; Football-Data does not. They are left out of the cross-check: "
          + ", ".join(f"`{k}` {r['meta']['cross_source'].get('playoff_excluded', 0)}" for k, r in results.items()
                      if r['meta']['cross_source'].get('playoff_excluded')) + ".", ""]
    L += ["## All checks", ""]
    for code, r in results.items():
        L += [f"### {r['league'].name} (`{code}`)", "", "| Check | Status | Detail |", "|---|---|---|"]
        for c in r["checks"]:
            L.append(f"| {c['id']} {c['title']} | **{c['status']}** | {c['detail'].replace('|', '/')} |")
        L.append("")
    (out_dir / "multi_league_validation.md").write_text("\n".join(L), encoding="utf-8")
    js = {code: {"checks": r["checks"], "coverage": r["meta"]["coverage"], "cross_source": r["meta"]["cross_source"],
                 "mismatches": r["meta"]["mismatches"], "n_matches": len(r["matches"])} for code, r in results.items()}
    (out_dir / "multi_league_validation.json").write_text(json.dumps(js, indent=1, default=str), encoding="utf-8")
    return out_dir / "multi_league_validation.md"
