"""Validate each indexable URL against the built page and its canonical URL."""
from html.parser import HTMLParser
from pathlib import Path
# The new Rulebook (sites/rulebook): run from the repository root; the data still lives in apps/lockedfree.
DIST = Path("sites/rulebook/dist"); APP = Path("apps/lockedfree")
from urllib.parse import urlsplit, unquote, quote
import json
import xml.etree.ElementTree as ET


class Canonical(HTMLParser):
    def __init__(self):
        super().__init__()
        self.urls = []

    def handle_starttag(self, tag, attrs):
        attrs = dict(attrs)
        if tag == "link" and attrs.get("rel") == "canonical":
            self.urls.append(attrs.get("href"))


root = ET.parse(DIST / "sitemap.xml").getroot()
ns = "{http://www.sitemaps.org/schemas/sitemap/0.9}"
assert root.tag == ns + "urlset"
robots = (DIST / "robots.txt").read_text().splitlines()
assert "Sitemap: https://lockedfree.askakshay.com/sitemap.xml" in robots
assert "/sitemap.xml/ /sitemap.xml 301" in (DIST / "_redirects").read_text().splitlines()
# /terminal/ and /editions/ are members-only from 2 Dec 2026 (members.js): not indexable, so not in the sitemap
expected = {"/", "/overview/", "/calls/", "/screens/", "/record/", "/models/", "/practice/", "/gate/", "/plan/", "/about/", "/method/", "/privacy/", "/terms/", "/status/"}
# /stock/ and /screener/ moved to Alpha on 30 Nov 2026 (the Worker redirects them)
# one page per paper call (22 Nov 2026): the slug mirrors callSlug in src/lib/callpage.ts, SYMBOL-entry-date-screen (the listing date while a call is pending)
# A paused screen's calls are out of view on the site (28 Dec 2026, Magic Formula; src/lib/screens.ts PAUSED), so they have no page.
PAUSED = {"magic-formula"}
for pick in json.loads((APP / "ledger/ledger.json").read_text())["picks"]:
    if pick["screen_id"] in PAUSED:
        continue
    first = pick["fills"][0]["date"] if pick["fills"] else pick["first_listed_run"]
    expected.add(f"/call/{pick['symbol'].replace('&', '_')}-{first}-{pick['screen_id']}/")
seen = set()
for item in root:
    assert item.tag == ns + "url" and len(item) == 1 and item[0].tag == ns + "loc"
    url = item[0].text
    address = urlsplit(url)
    assert address.scheme == "https" and address.netloc == "lockedfree.askakshay.com"
    path = unquote(address.path)
    assert path in expected and path not in seen and not address.query and not address.fragment, url
    assert address.path == quote(path, safe="/-._~"), url
    seen.add(path)
    parser = Canonical()
    parser.feed((DIST / path.strip("/") / "index.html").read_text())
    assert parser.urls == [url], (url, parser.urls)
assert seen == expected
print(f"Validated {len(seen)} sitemap URLs and canonical pages")

# Reconcile the public summary with the same dated source rows available to the build.
snapshot = json.loads((DIST / "data/snapshot.json").read_text())
feed = json.loads((APP / "feed/screen.json").read_text())
changes = [r["r1d"] for r in feed["rows"] if isinstance(r.get("r1d"), (int, float))]
averages = [r for r in feed["rows"] if isinstance(r.get("price"), (int, float)) and (r.get("sma200") or 0) > 0]
breadth = snapshot["breadth"]
assert snapshot["close"] == feed["price_date"] and snapshot["tracked"] == len(feed["rows"])
assert breadth["counted"] == len(changes)
assert breadth["advancing"] == sum(x > 0 for x in changes)
assert breadth["declining"] == sum(x < 0 for x in changes)
assert breadth["unchanged"] == changes.count(0)
above = sum(r["price"] > r["sma200"] for r in averages)
assert breadth["above200_count"] == above and breadth["above200_eligible"] == len(averages)
assert breadth["above200_percent"] == (100 * above / len(averages) if averages else None)

# The exact-close view is additive. The all-row v1 fields above must remain stable.
cb = snapshot["close_breadth"]
exact = [r for r in feed["rows"] if r.get("last_date") == cb["asOf"] and isinstance(r.get("price"), (int, float)) and r["price"] > 0]
d = [r["r1d"] for r in exact if isinstance(r.get("r1d"), (int, float))]
a = [r for r in exact if (r.get("sma200") or 0) > 0]
assert cb["asOf"] == snapshot["close"]
assert cb["tracked"] == len(feed["rows"]) and cb["priced_on_close"] == len(exact)
assert cb["excluded"] == len(feed["rows"]) - len(exact) and cb["counted"] == len(d)
assert cb["advancing"] == (sum(x > 0 for x in d) if d else None)
assert cb["declining"] == (sum(x < 0 for x in d) if d else None)
assert cb["unchanged"] == (d.count(0) if d else None)
assert cb["above200_count"] == (sum(r["price"] > r["sma200"] for r in a) if a else None)
assert cb["above200_eligible"] == len(a)
assert cb["above200_percent"] == (100 * cb["above200_count"] / len(a) if a else None)
