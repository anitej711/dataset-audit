"""Download raw files into data/raw and record where every byte came from.

Completed seasons are downloaded once and then read from the local cache, so
the analysis is reproducible. The current season is re-downloaded on every
run. data/raw/manifest.json records the URL, time, size and SHA-256 of each file.
"""
import hashlib
import json
import re
from datetime import datetime, timezone
from pathlib import Path

import requests

from . import config

HEADERS = {"User-Agent": "football-analytics-student-project (non-commercial)"}
MANIFEST = config.RAW_DIR / "manifest.json"


def _now() -> str:
    return datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")


def _sha256(data: bytes) -> str:
    return hashlib.sha256(data).hexdigest()


def load_manifest() -> dict:
    if MANIFEST.exists():
        return json.loads(MANIFEST.read_text())
    return {}


def save_manifest(manifest: dict) -> None:
    MANIFEST.parent.mkdir(parents=True, exist_ok=True)
    MANIFEST.write_text(json.dumps(manifest, indent=2, sort_keys=True))


def fetch(url: str, dest: Path, force: bool, manifest: dict) -> dict:
    """Return a manifest entry for `dest`, downloading it if needed.

    If a forced download fails but a cached copy exists, the cached copy is
    used and the entry says so (status 'stale_cache').
    """
    key = str(dest.relative_to(config.ROOT))
    cached = dest.exists()

    if cached and not force:
        entry = manifest.get(key) or {
            "url": url, "fetched_at_utc": None, "note": "cached file had no manifest entry"}
        data = dest.read_bytes()
        entry.update(status="cached", bytes=len(data), sha256=_sha256(data))
        manifest[key] = entry
        return entry

    try:
        resp = requests.get(url, headers=HEADERS, timeout=60)
        resp.raise_for_status()
        data = resp.content
        dest.parent.mkdir(parents=True, exist_ok=True)
        dest.write_bytes(data)
        entry = {
            "url": url,
            "final_url": resp.url,
            "status": "downloaded",
            "fetched_at_utc": _now(),
            "bytes": len(data),
            "sha256": _sha256(data),
            "http_last_modified": resp.headers.get("Last-Modified"),
            "http_etag": resp.headers.get("ETag"),
        }
    except requests.RequestException as exc:
        if cached:
            entry = dict(manifest.get(key, {"url": url}))
            entry.update(status="stale_cache", error=str(exc))
        else:
            entry = {"url": url, "status": "failed", "error": str(exc), "fetched_at_utc": _now()}
    manifest[key] = entry
    return entry


def fetch_fd_last_updated() -> dict:
    """Read the 'Last updated' date that football-data prints on its England page."""
    try:
        resp = requests.get(config.FD_PAGE_URL, headers=HEADERS, timeout=60)
        resp.raise_for_status()
        match = re.search(r"Last updated:\s*([0-9]{2}/[0-9]{2}/[0-9]{2,4})", resp.text)
        return {"page": config.FD_PAGE_URL, "checked_at_utc": _now(),
                "last_updated_text": match.group(1) if match else None}
    except requests.RequestException as exc:
        return {"page": config.FD_PAGE_URL, "checked_at_utc": _now(),
                "last_updated_text": None, "error": str(exc)}


def download_all(refresh_all: bool = False) -> dict:
    """Download every Football-Data and openfootball file the pipeline uses."""
    manifest = load_manifest()
    for year in config.SEASONS:
        code = config.fd_code(year)
        force = refresh_all or year == config.CURRENT_START_YEAR
        fetch(config.FD_CSV_URL.format(code=code),
              config.RAW_DIR / "football-data" / f"E0_{code}.csv", force, manifest)
    for year in config.OF_SEASONS:
        folder = config.of_folder(year)
        force = refresh_all or year == config.CURRENT_START_YEAR
        fetch(config.OF_JSON_URL.format(folder=folder),
              config.RAW_DIR / "openfootball" / f"en1_{folder}.json", force, manifest)
    for year in config.OF_GOAL_MINUTE_SEASONS:
        folder = config.of_folder(year)
        fetch(config.OF_FULL_URL.format(folder=folder),
              config.RAW_DIR / "openfootball" / f"en1-full_{folder}.json", refresh_all, manifest)
    manifest["_football_data_page"] = fetch_fd_last_updated()
    save_manifest(manifest)
    return manifest
