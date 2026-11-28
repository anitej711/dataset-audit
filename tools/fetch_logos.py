"""Download club crests and league logos from Wikipedia / Wikimedia Commons for the site.

    python tools/fetch_logos.py            # all leagues and clubs in site/public/data
    python tools/fetch_logos.py --dry-run  # match only, write the report, download nothing
    python tools/fetch_logos.py --reuse    # reuse reports/logo_matches.json from an earlier run (skips matching)

For each club it finds the English Wikipedia article (trying "<name> F.C." and similar titles, then a search) and
accepts it only if the article's short description says it is a football club and names the right country. The
article's lead image is used only if it is a PNG, SVG or GIF (crests; photos are JPEG). Wikimedia's 250 px rendering
(500 px for league logos) is trimmed of empty margins and saved as site/public/crests/<club-slug>.webp, which the site
picks up automatically (see site/vite.config.ts); league logos go to site/public/leagues/<league-slug>.webp. Files
already there are kept, so an interrupted run can be resumed. Every file's source page and licence is written to
SOURCES.json next to the crests, and every match (and every club left without one) to reports/logos.md.

Logos are trademarks of their owners; many are non-free images on Wikipedia. They are shown for identification only.
"""
import argparse
import json
import re
import sys
import time
import unicodedata
import urllib.error
import urllib.parse
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
DATA = ROOT / "site" / "public" / "data"
CRESTS = ROOT / "site" / "public" / "crests"
LEAGUES = ROOT / "site" / "public" / "leagues"
REPORT = ROOT / "reports" / "logos.md"
MATCHES = ROOT / "reports" / "logo_matches.json"
LOGO_EXT = (".png", ".svg", ".gif")

API = "https://en.wikipedia.org/w/api.php"
UA = "football-analytics-logo-fetch/1.0 (one-off logo download for a non-commercial portfolio site)"
PAUSE = 1.0  # Wikimedia rate-limits fast clients; one request a second is polite

COUNTRY = {
    "England": ("england", "english"), "Scotland": ("scotland", "scottish"), "Germany": ("germany", "german"),
    "Spain": ("spain", "spanish"), "Italy": ("italy", "italian"), "France": ("france", "french"),
    "Netherlands": ("netherlands", "dutch"), "Portugal": ("portugal", "portuguese"),
}
# Checked by hand: the automatic match was wrong (a reserve or women's team, a namesake abroad) or missing.
OVERRIDES = {
    "chester": "Chester City F.C.",  # the League club until 2009/10; Chester F.C. is its successor
    "hamburger-sv": "Hamburger SV", "1860-munich": "TSV 1860 Munich", "fc-st-pauli": "FC St. Pauli",
    "cordoba": "Córdoba CF", "levante": "Levante UD", "real-sociedad": "Real Sociedad",
    "inter": "Inter Milan", "roma": "AS Roma", "sassuolo": "US Sassuolo Calcio",
    "excelsior": "Excelsior Rotterdam", "psv": "PSV Eindhoven", "vitesse": "SBV Vitesse",
    "beira-mar": "S.C. Beira-Mar", "estoril-praia": "G.D. Estoril Praia", "leixoes": "Leixões S.C.",
    "nacional": "C.D. Nacional", "olhanense": "S.C. Olhanense",
    "estrela-da-amadora": "C.F. Estrela da Amadora", "estrela-da-amadora-2": "C.F. Estrela da Amadora",
}
LEAGUE_ARTICLES = {
    "premier-league": "Premier League", "championship": "EFL Championship", "league-one": "EFL League One",
    "league-two": "EFL League Two", "scottish-premiership": "Scottish Premiership", "bundesliga": "Bundesliga",
    "la-liga": "La Liga", "serie-a": "Serie A", "ligue-1": "Ligue 1", "eredivisie": "Eredivisie",
    "primeira-liga": "Primeira Liga",
}


def get(url: str, params: dict | None = None, raw: bool = False):
    if params:
        url = url + "?" + urllib.parse.urlencode({**params, "format": "json", "formatversion": "2"})
    for attempt in range(7):
        try:
            req = urllib.request.Request(url, headers={"User-Agent": UA})
            with urllib.request.urlopen(req, timeout=30) as r:
                body = r.read()
            time.sleep(PAUSE)
            return body if raw else json.loads(body)
        except urllib.error.HTTPError as e:
            if attempt == 6 or e.code not in (429, 500, 502, 503, 504):
                raise
            wait = int(e.headers.get("Retry-After") or 0) or 10 * (attempt + 1)
            print(f"  HTTP {e.code}, waiting {wait}s", file=sys.stderr)
            time.sleep(wait)
        except OSError:
            if attempt == 6:
                raise
            time.sleep(5 * (attempt + 1))


def fold(s: str) -> str:
    return unicodedata.normalize("NFKD", s).encode("ascii", "ignore").decode().lower()


def pages(titles: list[str]) -> dict[str, dict]:
    """Look up titles (following redirects) → {input title: page dict} for pages that exist."""
    out = {}
    for i in range(0, len(titles), 50):
        chunk = titles[i : i + 50]
        d = get(API, {
            "action": "query", "titles": "|".join(chunk), "redirects": 1,
            "prop": "description|pageimages|pageprops", "piprop": "name", "pilicense": "any", "ppprop": "disambiguation",
        })
        q = d.get("query", {})
        hop = {}
        for n in q.get("normalized", []):
            hop[n["from"]] = n["to"]
        for r in q.get("redirects", []):
            hop[r["from"]] = r["to"]
        by_title = {p["title"]: p for p in q.get("pages", []) if not p.get("missing") and not p.get("invalid")}
        for t in chunk:
            final = t
            for _ in range(3):
                final = hop.get(final, final)
            if final in by_title:
                out[t] = by_title[final]
    return out


def is_club(p: dict, country: str) -> bool:
    desc = fold(p.get("description", ""))
    if "disambiguation" in p.get("pageprops", {}) or not desc:
        return False
    if not any(k in desc for k in ("football club", "football team", "association football", "soccer club")):
        return False
    if any(k in desc for k in ("women", "basketball", "rugby", "futsal", "hockey")):
        return False
    mine = COUNTRY[country]
    others = [w for c, ws in COUNTRY.items() if c != country for w in ws]
    if any(w in desc for w in mine):
        return True
    # No country named: accept unless the description names a different one.
    return not any(re.search(rf"\b{w}\b", desc) for w in others)


def name_fits(name: str, title: str) -> bool:
    words = [w for w in re.findall(r"[a-z0-9]+", fold(name)) if w not in {"fc", "afc", "cf", "sc", "ac", "club", "de"}]
    return bool(words) and words[0] in fold(title)


def candidates(name: str) -> list[str]:
    base = [name, f"{name} F.C.", f"{name} FC", f"{name} A.F.C.", f"{name} C.F.", f"{name} S.C.", f"{name} SC"]
    return list(dict.fromkeys(base))


def file_info(files: list[str], width: int) -> dict[str, dict]:
    out = {}
    for i in range(0, len(files), 50):
        chunk = files[i : i + 50]
        d = get(API, {
            "action": "query", "titles": "|".join(f"File:{f}" for f in chunk),
            "prop": "imageinfo", "iiprop": "url|extmetadata", "iiurlwidth": width,
        })
        for p in d.get("query", {}).get("pages", []):
            ii = (p.get("imageinfo") or [{}])[0]
            meta = ii.get("extmetadata", {})
            out[p["title"].removeprefix("File:")] = {
                "thumb": ii.get("thumburl") or ii.get("url"),
                "file_page": ii.get("descriptionurl"),
                "licence": (meta.get("LicenseShortName") or {}).get("value", "unknown"),
                "licence_url": (meta.get("LicenseUrl") or {}).get("value"),
                "author": re.sub(r"<[^>]+>", "", (meta.get("Artist") or {}).get("value", "")).strip() or None,
                "non_free": (meta.get("NonFree") or {}).get("value") == "true",
            }
    return out


def save_image(data: bytes, path: Path, box: int) -> None:
    """Trim transparent margins, fit inside box x box and save as WebP (keeps transparency)."""
    from io import BytesIO
    from PIL import Image

    im = Image.open(BytesIO(data))
    im = im.convert("RGBA")
    bbox = im.getchannel("A").getbbox()
    if bbox:
        im = im.crop(bbox)
    im.thumbnail((box, box), Image.LANCZOS)
    im.save(path, "WEBP", quality=90, method=6)


def is_dark(path: Path) -> bool:
    """True when nearly all of a crest is near-black (e.g. a navy or black one-colour logo), so the site puts it on a
    light plate; it would vanish on the dark page otherwise."""
    from PIL import Image

    im = Image.open(path).convert("RGBA")
    im.thumbnail((64, 64))

    def lum(px):
        c = [v / 255 for v in px[:3]]
        c = [x / 12.92 if x <= 0.03928 else ((x + 0.055) / 1.055) ** 2.4 for x in c]
        return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]

    solid = [px for px in im.getdata() if px[3] > 128]
    return bool(solid) and sum(lum(px) < 0.035 for px in solid) / len(solid) >= 0.9


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--dry-run", action="store_true")
    ap.add_argument("--reuse", action="store_true", help="reuse reports/logo_matches.json instead of matching again")
    args = ap.parse_args()

    index = json.loads((DATA / "index.json").read_text(encoding="utf-8"))
    clubs: dict[str, dict] = {}
    for lg in index["leagues"]:
        league = json.loads((DATA / lg["slug"] / "league.json").read_text(encoding="utf-8"))
        for c in league["clubs"]:
            e = clubs.setdefault(c["slug"], {"slug": c["slug"], "name": c["name"], "country": lg["country"], "leagues": []})
            e["leagues"].append(lg["name"])

    match: dict[str, dict] = {}
    if args.reuse and MATCHES.exists():
        saved = {s: p["title"] for s, p in json.loads(MATCHES.read_text(encoding="utf-8")).items() if s in clubs}
        fresh = pages(sorted(set(saved.values())))  # the articles' current lead images, in a few batched requests
        match = {s: fresh[t] for s, t in saved.items() if t in fresh}
        print(f"reusing {len(match)} of {len(saved)} matches from {MATCHES.name}", file=sys.stderr)

    # 1. Try likely article titles for every club not matched yet, in one batch.
    tries = {s: candidates(c["name"]) for s, c in clubs.items() if s not in match and not args.reuse}
    found = pages([t for ts in tries.values() for t in ts]) if tries else {}
    for s, ts in tries.items():
        for t in ts:
            p = found.get(t)
            if p and is_club(p, clubs[s]["country"]):
                match[s] = p
                break

    # 2. Search for the rest.
    for s, c in clubs.items():
        if s in match or args.reuse:
            continue
        d = get(API, {"action": "query", "list": "search", "srsearch": f"{c['name']} football club {c['country']}", "srlimit": 5})
        titles = [r["title"] for r in d.get("query", {}).get("search", [])]
        info = pages(titles) if titles else {}
        for t in titles:
            p = info.get(t)
            if p and is_club(p, c["country"]) and name_fits(c["name"], p["title"]):
                match[s] = p
                break
        print(f"search {c['name']!r}: {match[s]['title'] if s in match else '-'}", file=sys.stderr)

    hand = pages(sorted(set(OVERRIDES.values())))
    for s, t in OVERRIDES.items():
        if s in clubs and t in hand:
            match[s] = hand[t]

    MATCHES.write_text(json.dumps({s: {"title": p["title"], "pageimage": p.get("pageimage", "")} for s, p in sorted(match.items())},
                                  indent=1, ensure_ascii=False), encoding="utf-8")

    # 3. Use the lead image only if it is a crest-like file (PNG, SVG or GIF; photos are JPEG).
    ok = {s: p for s, p in match.items() if p.get("pageimage", "").lower().endswith(LOGO_EXT)}
    infos = file_info(sorted({p["pageimage"] for p in ok.values()}), 250)

    lg_pages = pages(list(LEAGUE_ARTICLES.values()))
    lg_ok = {slug: lg_pages[t] for slug, t in LEAGUE_ARTICLES.items()
             if t in lg_pages and lg_pages[t].get("pageimage", "").lower().endswith(LOGO_EXT)}
    lg_infos = file_info(sorted({p["pageimage"] for p in lg_ok.values()}), 500)

    sources = {"note": "Logos are trademarks of their owners, shown for identification only. Source pages and licences below.",
               "clubs": {}, "leagues": {}}
    if not args.dry_run:
        CRESTS.mkdir(parents=True, exist_ok=True)
        LEAGUES.mkdir(parents=True, exist_ok=True)
    for s, p in sorted(ok.items()):
        fi = infos.get(p["pageimage"].replace("_", " ")) or infos.get(p["pageimage"])
        if not fi or not fi.get("thumb"):
            continue
        out = CRESTS / f"{s}.webp"
        if not args.dry_run and not (out.exists() and out.stat().st_size):
            save_image(get(fi["thumb"], raw=True), out, 192)
            print(f"saved {out.name}", file=sys.stderr)
        sources["clubs"][s] = {"club": clubs[s]["name"], "wikipedia": p["title"], "file": p["pageimage"], **fi}
        if out.exists() and out.stat().st_size:
            sources["clubs"][s]["dark"] = is_dark(out)
    for slug, p in sorted(lg_ok.items()):
        fi = lg_infos.get(p["pageimage"].replace("_", " ")) or lg_infos.get(p["pageimage"])
        if not fi or not fi.get("thumb"):
            continue
        out = LEAGUES / f"{slug}.webp"
        if not args.dry_run and not (out.exists() and out.stat().st_size):
            save_image(get(fi["thumb"], raw=True), out, 400)
        sources["leagues"][slug] = {"wikipedia": p["title"], "file": p["pageimage"], **fi}
    if not args.dry_run:
        (CRESTS / "SOURCES.json").write_text(json.dumps(sources, indent=1, ensure_ascii=False), encoding="utf-8")

    # 4. Report: every club, matched or not.
    lines = ["# Club and league logos", "",
             "Written by `tools/fetch_logos.py`. Each club was matched to an English Wikipedia article whose short description",
             "says it is a football club in the right country; the article's lead image is used only if it is a PNG, SVG or GIF.",
             "Clubs without a logo here keep the site's generated badge.", "",
             f"- Clubs: {len(clubs)}; logo saved: {len(sources['clubs'])}; no usable logo: {len(clubs) - len(sources['clubs'])}",
             f"- Leagues: {len(LEAGUE_ARTICLES)}; logo saved: {len(sources['leagues'])}", "",
             "| Club | Country | Wikipedia article | Logo file | Licence |", "|---|---|---|---|---|"]
    for s, c in sorted(clubs.items(), key=lambda kv: (kv[1]["country"], kv[1]["name"])):
        src = sources["clubs"].get(s)
        p = match.get(s)
        why = "" if src else (" (lead image is not a PNG/SVG/GIF)" if p else " (no matching article)")
        if s in OVERRIDES:
            why += " (set by hand)"
        elif p and not any(w in fold(p.get("description", "")) for w in COUNTRY[c["country"]]):
            why += f" (check: description is \"{p.get('description', '')}\")"
        lines.append(f"| {c['name']} | {c['country']} | {p['title'] if p else '–'}{why} | "
                     f"{src['file'] if src else '–'} | {(src['licence'] + (' (non-free)' if src['non_free'] else '')) if src else '–'} |")
    lines += ["", "| League | Wikipedia article | Logo file | Licence |", "|---|---|---|---|"]
    for slug, t in LEAGUE_ARTICLES.items():
        src = sources["leagues"].get(slug)
        lines.append(f"| {slug} | {t} | {src['file'] if src else '–'} | {src['licence'] if src else '–'} |")
    REPORT.write_text("\n".join(lines) + "\n", encoding="utf-8")
    print(f"clubs {len(clubs)}, matched {len(match)}, logos {len(sources['clubs'])}; leagues {len(sources['leagues'])}")


if __name__ == "__main__":
    main()
