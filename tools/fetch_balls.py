"""Download the match-ball photos and maker logos used on the home page, from Wikimedia Commons.

    python tools/fetch_balls.py

Each photo is cut out along the ball's outline (a circle measured by hand on the 1280 px rendering, see BALLS) so the
background goes, then saved as a 720 px WebP with transparency in site/public/balls/. The Nike and Adidas logos are
saved as PNG renderings in site/public/brands/. site/public/balls/SOURCES.json records every file's page, author and
licence, and what was changed; the site shows the photo credit under each ball (the CC BY-SA licences require it).
The logos are trademarks of Nike and Adidas, shown only to identify each ball's maker.
"""
import json
import re
import sys
from io import BytesIO
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from fetch_logos import get  # noqa: E402  (same polite, rate-limited client)

ROOT = Path(__file__).resolve().parents[1]
BALL_DIR = ROOT / "site" / "public" / "balls"
BRAND_DIR = ROOT / "site" / "public" / "brands"
API = "https://commons.wikimedia.org/w/api.php"
WIDTH = 1280  # rendering the circles below were measured on

# key -> (Commons file, (centre x, centre y, radius) in px on the WIDTH-px rendering)
BALLS = {
    "tango": ("Adidas Tango.jpg", (580, 557, 514)),
    "merlin": ("2019 Nike Merlin CBF.jpg", (654, 485, 393)),
    "alrihla": ("Al-Rihla.jpg", (676, 730, 470)),
}
BRANDS = {"nike": "Logo NIKE.svg", "adidas": "Adidas Logo.svg"}


def info(files: list[str], width: int) -> dict[str, dict]:
    d = get(API, {"action": "query", "titles": "|".join("File:" + f for f in files), "prop": "imageinfo",
                  "iiprop": "url|extmetadata", "iiurlwidth": width})
    out = {}
    for p in d["query"]["pages"]:
        ii = (p.get("imageinfo") or [{}])[0]
        m = ii.get("extmetadata", {})
        out[p["title"].removeprefix("File:")] = {
            "url": ii.get("thumburl") or ii.get("url"),
            "file_page": ii.get("descriptionurl"),
            "licence": (m.get("LicenseShortName") or {}).get("value", "unknown"),
            "licence_url": (m.get("LicenseUrl") or {}).get("value"),
            "author": re.sub(r"<[^>]+>", "", (m.get("Artist") or {}).get("value", "")).strip() or None,
        }
    return out


def cut_out(data: bytes, circle: tuple[int, int, int], size: int = 720):
    """Crop to the ball's circle (pulled in 1.5% so no background shows at the edge) with a smooth round alpha mask."""
    from PIL import Image, ImageDraw

    im = Image.open(BytesIO(data)).convert("RGB")
    cx, cy, r = circle
    r = r * 0.985
    ball = im.crop((round(cx - r), round(cy - r), round(cx + r), round(cy + r))).resize((size, size), Image.LANCZOS)
    big = size * 4  # draw the mask large and shrink it, for a soft edge
    mask = Image.new("L", (big, big), 0)
    ImageDraw.Draw(mask).ellipse((2, 2, big - 3, big - 3), fill=255)
    ball.putalpha(mask.resize((size, size), Image.LANCZOS))
    return ball


def main():
    BALL_DIR.mkdir(parents=True, exist_ok=True)
    BRAND_DIR.mkdir(parents=True, exist_ok=True)
    sources = {"note": "Ball photos from Wikimedia Commons, cut out along the ball and resized. Nike and Adidas logos "
                       "are trademarks of their owners, shown only to identify each ball's maker.",
               "balls": {}, "brands": {}}

    meta = info([f for f, _ in BALLS.values()], WIDTH)
    for key, (file, circle) in BALLS.items():
        m = meta[file]
        cut_out(get(m["url"], raw=True), circle).save(BALL_DIR / f"{key}.webp", "WEBP", quality=86, method=6)
        sources["balls"][key] = {"file": file, **{k: v for k, v in m.items() if k != "url"},
                                 "changes": "cropped to the ball, background removed, resized"}
        print(f"saved balls/{key}.webp", file=sys.stderr)

    meta = info(list(BRANDS.values()), 400)
    for key, file in BRANDS.items():
        m = meta[file]
        (BRAND_DIR / f"{key}.png").write_bytes(get(m["url"], raw=True))
        sources["brands"][key] = {"file": file, **{k: v for k, v in m.items() if k != "url"}}
        print(f"saved brands/{key}.png", file=sys.stderr)

    (BALL_DIR / "SOURCES.json").write_text(json.dumps(sources, indent=1, ensure_ascii=False), encoding="utf-8")


if __name__ == "__main__":
    main()
