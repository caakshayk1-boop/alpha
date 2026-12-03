"""Exact-session NSE cash-market fallback for missing Rulebook bars.

Never substitutes a live quote, rewrites Yahoo history, or accepts a different
price basis from the last committed close. The index remains on its own feed.
"""
import csv
import datetime as dt
import io
import json
import math
import re
import urllib.request
import zipfile

MAX_ARCHIVE = 4 * 1024 * 1024
MAX_CSV = 16 * 1024 * 1024
SYMBOL = re.compile(r"^[A-Z0-9&_.-]{1,30}$")


def load_archive(day):
    token = dt.date.fromisoformat(day).strftime("%Y%m%d")
    member = f"BhavCopy_NSE_CM_0_0_0_{token}_F_0000.csv"
    url = f"https://archives.nseindia.com/content/cm/{member}.zip"
    with urllib.request.urlopen(urllib.request.Request(url, headers={"User-Agent": "Mozilla/5.0"}), timeout=15) as response:
        raw = response.read(MAX_ARCHIVE + 1)
    return parse_archive(raw, day, member)


def parse_archive(raw, day, member):
    if len(raw) > MAX_ARCHIVE:
        raise ValueError("NSE archive exceeds size limit")
    with zipfile.ZipFile(io.BytesIO(raw)) as z:
        files = z.infolist()
        if len(files) != 1 or files[0].filename != member or files[0].file_size > MAX_CSV:
            raise ValueError("unexpected member in NSE archive")
        with z.open(files[0]) as file:
            return parse_csv(io.TextIOWrapper(file, encoding="utf-8-sig", newline=""), day)


def parse_csv(file, day):
    reader = csv.DictReader(file)
    required = {"TradDt", "BizDt", "Sgmt", "Src", "FinInstrmTp", "TckrSymb", "SctySrs", "OpnPric", "HghPric", "LwPric", "ClsPric", "PrvsClsgPric", "TtlTradgVol"}
    if not required.issubset(reader.fieldnames or []):
        raise ValueError("unexpected NSE cash-market columns")
    result, seen = {}, set()
    for r in reader:
        if r["Sgmt"] != "CM" or r["Src"] != "NSE" or r["TradDt"] != day or r["BizDt"] != day:
            raise ValueError("NSE archive contains a different market or session")
        sym = r["TckrSymb"]
        if r["SctySrs"] != "EQ" or r["FinInstrmTp"] != "STK" or not SYMBOL.fullmatch(sym or ""):
            continue
        if sym in seen:
            raise ValueError("NSE archive contains duplicate EQ symbols")
        seen.add(sym)
        try:
            o, h, l, c, previous, vol = [float(r[k]) for k in ("OpnPric", "HghPric", "LwPric", "ClsPric", "PrvsClsgPric", "TtlTradgVol")]
        except (ValueError, TypeError):
            continue
        if all(math.isfinite(x) and x > 0 for x in (o, h, l, c, previous, vol)) and l <= min(o,c) <= max(o,c) <= h:
            result[sym] = (previous, {"o": o, "h": h, "l": l, "c": c})
    if not result:
        raise ValueError("NSE archive has no eligible cash-market bars")
    return result


def patch_missing(bars, syms, day, previous_day, prior_prices, official):
    pending = {}
    for sym in syms:
        history = bars.get(sym)
        if (history is None or day in history or previous_day not in history or
                sym not in official or not SYMBOL.fullmatch(sym)):
            continue
        filename = prior_prices / f"{sym}.json"
        if not filename.is_file():
            continue
        committed = json.loads(filename.read_text())
        previous, bar = official[sym]
        # Require the latest committed exact prior session AND the same Yahoo basis.
        # A split/series change or stale/missing history fails closed.
        if (not committed or committed[-1].get("date") != previous_day or
                not comparable(committed[-1].get("c"), previous) or
                not comparable(history[previous_day].get("c"), previous)):
            continue
        pending[sym] = dict(bar)
    for sym, bar in pending.items():
        bars[sym][day] = bar
    return list(pending)


def comparable(value, previous):
    return type(value) in (float, int) and math.isfinite(value) and value > 0 and abs(value - previous) <= 0.005
