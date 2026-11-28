"""Parse one Football-Data.co.uk season CSV, keeping every record.

Quirks in the real files (found in the dataset audit):
  * Encoding: most files are UTF-8, some start with a BOM, and 2004/05 is
    Latin-1 (it contains a raw 0xA0 non-breaking space).
  * Unnamed fields: 1993/94-2002/03 headers end in blank column names, and
    late rows of 2003/04 and 2004/05 have more fields than the header. That
    is why pandas.read_csv silently drops 45 matches in each of those seasons.
  * Dates are dd/mm/yy in most older seasons and dd/mm/yyyy from 2017/18,
    but 2002/03 and 2015/16 also use dd/mm/yyyy. So each value is parsed by
    its own pattern rather than guessing a cut-off season.
  * Some text values contain non-breaking spaces (e.g. a referee name).

Rule: a field with no column name may only be dropped if it is empty.
Non-empty unnamed fields are kept in `_unnamed_fields` and reported.
"""
import csv
import io
import re

import pandas as pd

from . import config

DATE_2_DIGIT = re.compile(r"^\d{1,2}/\d{1,2}/\d{2}$")
DATE_4_DIGIT = re.compile(r"^\d{1,2}/\d{1,2}/\d{4}$")


def decode(raw: bytes) -> tuple[str, str]:
    """Return (text, encoding_used). UTF-8 (BOM stripped) first, then Latin-1."""
    try:
        return raw.decode("utf-8-sig"), "utf-8" + ("-sig" if raw.startswith(b"\xef\xbb\xbf") else "")
    except UnicodeDecodeError:
        return raw.decode("latin-1"), "latin-1"


def clean_text(value: str) -> str:
    """Strip normal and non-breaking spaces; collapse inner runs of spaces."""
    return re.sub(r"\s+", " ", value.replace("\xa0", " ")).strip()


def parse_date(raw: str):
    """Parse dd/mm/yy or dd/mm/yyyy. Returns a Timestamp or NaT (never guesses)."""
    if isinstance(raw, str) and DATE_4_DIGIT.match(raw):
        return pd.to_datetime(raw, format="%d/%m/%Y")
    if isinstance(raw, str) and DATE_2_DIGIT.match(raw):
        return pd.to_datetime(raw, format="%d/%m/%y")   # 93 -> 1993, 05 -> 2005
    return pd.NaT


def parse_season(raw: bytes, start_year: int, source_file: str) -> tuple[pd.DataFrame, dict]:
    """Parse one season file. Returns (matches, notes about what was found)."""
    text, encoding = decode(raw)
    rows = list(csv.reader(io.StringIO(text)))
    header = [clean_text(h) for h in rows[0]]
    named = [i for i, h in enumerate(header) if h]          # positions with a name

    notes = {
        "source_file": source_file,
        "encoding": encoding,
        "header_fields": len(header),
        "blank_header_names": len(header) - len(named),
        "data_lines": len(rows) - 1,
        "blank_lines": [],                 # whole line empty: not a record
        "rows_with_empty_unnamed": 0,      # extra/unnamed fields present but empty: safe to drop
        "rows_with_nonempty_unnamed": [],  # extra/unnamed fields with content: kept + reported
        "short_rows": [],                  # a named column is cut off: padded + reported
        "short_rows_only_unnamed_missing": 0,  # only unnamed trailing columns absent: harmless
        "duplicate_header_names": sorted({h for h in header if h and header.count(h) > 1}),
        "non_numeric_values": {},          # column -> [(line, value)]
        "unparseable_dates": [],
        "text_values_cleaned": [],         # (line, before) where clean_text changed more than edge spaces
    }

    records = []
    for line_no, row in enumerate(rows[1:], start=2):     # line 1 is the header
        if all(clean_text(v) == "" for v in row):
            notes["blank_lines"].append(line_no)
            continue
        if len(row) < len(header):
            # Only a problem if a *named* column is cut off; trailing unnamed
            # columns being absent loses nothing.
            cut = [header[i] for i in range(len(row), len(header)) if header[i]]
            if cut:
                notes["short_rows"].append(line_no)
                notes.setdefault("short_rows_cut_cols", set()).update(cut)
            else:
                notes["short_rows_only_unnamed_missing"] += 1
            row = row + [""] * (len(header) - len(row))

        unnamed = [clean_text(v) for i, v in enumerate(row) if i >= len(header) or not header[i]]
        if any(unnamed):
            notes["rows_with_nonempty_unnamed"].append(line_no)
        elif unnamed:
            notes["rows_with_empty_unnamed"] += 1

        rec = {}
        for i in named:
            name = header[i]
            if name not in rec:                            # first occurrence wins
                rec[name] = clean_text(row[i])
                if "\xa0" in row[i] or re.search(r"\S\s{2,}\S", row[i]):
                    notes["text_values_cleaned"].append((line_no, name, row[i]))
        rec["_unnamed_fields"] = "|".join(unnamed) if any(unnamed) else ""
        rec["source_line"] = line_no
        records.append(rec)

    df = pd.DataFrame(records).replace("", pd.NA)

    # Keep the columns we use; record which ones this season actually has.
    wanted = config.CORE_COLS + config.HALF_TIME_COLS + config.STATS_COLS + config.OPTIONAL_COLS
    present = [c for c in wanted if c in df.columns]
    notes["columns_present"] = present
    out = df[present + ["_unnamed_fields", "source_line"]].copy()

    # Numbers: convert, but log every value that was not a number instead of
    # silently turning it into a blank.
    for col in config.INT_COLS + config.FLOAT_COLS:
        if col not in out.columns:
            continue
        raw_col = out[col]
        num = pd.to_numeric(raw_col, errors="coerce")
        bad = raw_col.notna() & num.isna()
        if bad.any():
            notes["non_numeric_values"][col] = [
                (int(out.loc[i, "source_line"]), str(raw_col[i])) for i in out.index[bad]]
        out[col] = num.astype("Int64") if col in config.INT_COLS and (num.dropna() % 1 == 0).all() else num

    out.insert(0, "date", [parse_date(v) for v in out["Date"]])
    notes["unparseable_dates"] = [
        (int(l), str(d)) for l, d, p in zip(out["source_line"], out["Date"], out["date"]) if pd.isna(p)]
    out = out.rename(columns={"Date": "date_raw"})

    out.insert(0, "season", config.season_label(start_year))
    out.insert(1, "start_year", start_year)
    out["source_file"] = source_file
    return out, notes
