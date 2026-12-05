"""The published universe (public/universe.json): swing_run builds it from the run's own universe and bars.
Offline, hand-built bars. python tests/test_universe.py"""
from __future__ import annotations

import json
import pathlib
import sys

import pandas as pd

sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent.parent))
import swing_run as SR  # noqa: E402

ok = fail = 0


def check(name, cond, detail=""):
    global ok, fail
    if cond:
        ok += 1
        print(f"  PASS  {name}")
    else:
        fail += 1
        print(f"  FAIL  {name}  {detail}")


def bars(closes, highs=None):
    closes = list(closes)
    highs = list(highs) if highs is not None else [c + 10 for c in closes]
    idx = pd.bdate_range("2025-01-01", periods=len(closes))
    return pd.DataFrame({"Open": closes, "High": highs, "Low": closes, "Close": closes, "Volume": [1e6] * len(closes)}, index=idx)


TODAY = pd.Timestamp("2026-12-04")
uni = [
    {"sym": "ZZZ", "name": "Zed Ltd", "sector": "Industrials"},
    {"sym": "AAA", "name": "Aye Ltd", "sector": None},
    {"sym": "MID", "sector": "Healthcare"},                      # no name: the symbol stands in
    {"sym": "NOBARS", "name": "No Bars Ltd", "sector": "Energy"},
    {"sym": "BAD SYM!", "name": "Malformed", "sector": "Energy"},
]
book = {
    "AAA": bars(range(1, 301)),                                  # closes 1..300, highs 11..310
    "ZZZ": bars([100.0] * 250),                                  # flat: both figures are the whole number 100
    "MID": bars([50.0] * 100, highs=[55.0] * 100),                # too short for a 200-day average
}
view = SR.universe_view(book, uni, TODAY)
rows = {r[0]: r for r in view["rows"]}

check("the file carries exactly the published fields", set(view) == {"built_on", "built_at", "as_of", "count", "rows"}, str(sorted(view)))
check("count is the row count", view["count"] == len(view["rows"]) == 4)
check("rows are sorted by symbol and the malformed symbol is not published", [r[0] for r in view["rows"]] == ["AAA", "MID", "NOBARS", "ZZZ"])
check("every row is the published five fields", all(len(r) == 5 for r in view["rows"]))
check("as_of is the session the bars end at", view["as_of"] == "2026-12-04")
check("the build stamp is IST and its date is built_on", view["built_at"].endswith("+05:30") and view["built_at"][:10] == view["built_on"], view["built_at"])

check("200-day average is the mean of the last 200 closes", rows["AAA"][3] == 200.5, str(rows["AAA"]))
check("52-week high is the highest high of the last 252 sessions", rows["AAA"][4] == 310, str(rows["AAA"]))
check("a whole-number figure is written as an int, as the file has always carried it", rows["ZZZ"][3] == 100 and isinstance(rows["ZZZ"][3], int) and rows["ZZZ"][4] == 110)
check("fewer than 200 closes: the average stays missing, never a shorter mean", rows["MID"][3] is None and rows["MID"][4] == 55)
check("no bars: the name is still listed, both figures missing", rows["NOBARS"][3] is None and rows["NOBARS"][4] is None)
check("a sector the feed does not publish is an empty string, not a guess", rows["AAA"][1] == "")
check("a missing name falls back to the symbol", rows["MID"][2] == "MID")
check("the view survives the JSON round trip unchanged", json.loads(json.dumps(view)) == view)

print(f"\n{ok} passed, {fail} failed")
sys.exit(1 if fail else 0)
