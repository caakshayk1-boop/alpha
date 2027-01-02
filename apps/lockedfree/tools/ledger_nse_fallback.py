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


def committed_closes(bars, syms, previous_day, prior_prices):
    linked = {}
    for sym in syms:
        history = bars.get(sym, {})
        if previous_day not in history or not SYMBOL.fullmatch(sym):
            continue
        try:
            stored = json.loads((prior_prices / f"{sym}.json").read_text())
            last = stored[-1]
            if last.get("date") == previous_day and comparable(history[previous_day].get("c"), last.get("c")):
                linked[sym] = last["c"]
        except (OSError, ValueError, TypeError, IndexError, AttributeError):
            # This symbol cannot be bridged to an exact prior close; the ledger gate still decides.
            continue
    return linked


def fill_linked(bars, day, last_day, linked, official):
    added = []
    for sym, filed in linked.items():
        history = bars[sym]
        if day in history or sym not in official:
            continue
        previous, bar = official[sym]
        if comparable(filed, previous) and comparable(history.get(last_day, {}).get("c"), previous):
            history[day] = dict(bar)
            added.append(sym)
    return added


def patch_missing(bars, syms, day, previous_day, prior_prices, official):
    """One exact date, anchored to matching committed and Yahoo prior closes."""
    return fill_linked(bars, day, previous_day, committed_closes(bars, syms, previous_day, prior_prices), official)


def recover_completed(bars, syms, benchmark, previous_day, prior_prices, at_ist, archive=load_archive, report=lambda _: None):
    """Repair observations in date order. No fallback ahead of the fetch-start settlement cutoff.

    Each symbol must be anchored in an exact committed prior mark. For later dates a missing price
    uses the previous session admitted in this batch, and NSE must independently match that prior close.
    A broken chain cannot be restarted. The TypeScript writer still validates the NSE calendar, complete
    benchmark range, exact active OHLC and 85% breadth for each potential snapshot before any write.
    """
    cutoff = at_ist.date()
    if (at_ist.hour, at_ist.minute) < (16, 30):
        cutoff -= dt.timedelta(days=1)
    cutoff = cutoff.isoformat()
    if not previous_day or previous_day not in benchmark:
        return []
    dates = sorted(d for d, v in benchmark.items() if previous_day < d <= cutoff and positive(v))
    if not dates:
        return []
    linked = committed_closes(bars, syms, previous_day, prior_prices)
    result, last_day = [], previous_day
    for day in dates:
        if any(day not in bars[s] for s in linked):
            try:
                added = fill_linked(bars, day, last_day, linked, archive(day))
                report(f"NSE exact-session fallback {day}: {len(added)} prices admitted")
                if added:
                    result.append({"session": day, "source": "NSE CM-UDiFF Final", "symbols": added})
            except Exception as exc:
                report(f"NSE fallback unavailable for {day} ({type(exc).__name__}); session still must pass coverage")
        linked = {s: bars[s][day]["c"] for s in linked if day in bars[s] and valid_cash_bar(bars[s][day])}
        last_day = day
    return result


def keep_recorded(benchmark, book_days):
    """Index closes the ledger already holds stay known when the vendor later drops the row.

    1 Jan 2027: Yahoo answered with the Nifty 500 close once, the ledger recorded it, and every later
    answer lacked that row, so each run stopped with "as_of is older than the ledger's". Only a missing
    date is filled, and only with the exact close already committed; a close the vendor gives is kept.
    """
    kept = []
    for row in book_days or []:
        day, close = row.get("date"), row.get("benchmark_close")
        if isinstance(day, str) and day not in benchmark and positive(close):
            benchmark[day] = close
            kept.append(day)
    return sorted(kept)


def positive(value):
    return type(value) in (float, int) and math.isfinite(value) and value > 0


def valid_cash_bar(bar):
    prices = [bar.get(k) for k in ("o", "h", "l", "c")]
    if not all(positive(p) for p in prices):
        return False
    o, h, l, c = prices
    return l <= min(o, c) <= max(o, c) <= h


def comparable(value, previous):
    return positive(value) and positive(previous) and abs(value - previous) <= 0.005
