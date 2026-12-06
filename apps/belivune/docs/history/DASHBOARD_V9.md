# Belivune v9 — personal dashboard, birthplace search and daily return

13 October 2026. Existing friend-only audience retained. Previous v8 saved Site version remains rollback source; classic-v6 comparison untouched.

## Shipped
- My Space: direction, seven-day activity, next action and last action marked useful. Real recorded activity, no synthetic progress scores. Journal front and centre; action history collapses below it. Saved practice shortcut and home-screen guidance.
- Today: one-minute practice widget and weekly activity widget. Uses existing timer and evidence/journal records.
- Motion: slow orbit, gentle widget pulse, activity entrance and hover response. Settings motion-off and OS reduced-motion disable new animation. No video or external animation library.
- Birthplace: 34,162 GeoNames cities/towns across 244 country/territory datasets. Country list and selected-country data loaded on demand. Search by native/ASCII city and region. Duplicate city names show region; choice fills WGS84 coordinates and IANA zone. Edited query invalidates prior selected coordinates. Failures and missing places offer manual entry. No paid lookup API.
- Web app manifest, original local icons and home-screen instructions. No offline service worker: private authenticated content is not put into a persistent offline cache. Internet and existing access required. No native OS widgets, push notifications, native store listing, native binary or cloud sync.
- Landing page explains the daily return loop.

## Measured size (decimal bytes)
Full deployed static tree including classic-v6: 3,488,705 bytes (~3.49 MB).
Current build excluding classic-v6: 3,168,153 bytes (~3.17 MB).
Initial app HTML/CSS/JS: 354,661 bytes (~355 KB); separately gzip-compressed estimate 128,096 bytes (~128 KB).
All location data: 2,757,737 bytes, split by country. India 290,211 raw / 89,238 gzip; US 284,258 raw / 81,807 gzip.
Figures are asset measurements, not measured network transfers or installed iOS/Android sizes. Compression, cache, authentication and browser storage add variation. No native package exists to measure.

## Acquisition and retention hypothesis
People might try Belivune for an understandable personal reading and keep it for useful small actions. This is a hypothesis, not demonstrated retention.
1. First-session target: choose direction or reading, then save a personally relevant small action in under three minutes.
2. Second-session purpose: report what happened, without demanding a perfect streak.
3. Weekly value: see actual days of engagement and repeat an action they personally marked helpful.
4. Home-screen addition is optional after experiencing value; don't block the first session with installation prompts.
5. Before public launch, run a seven-day pilot with 10–20 consenting testers. Ask whether they could find their city, explain their takeaway, save an action and later find their journal. Observe completion, voluntary return, useful/not-useful responses and privacy comprehension.
6. Instrument only with consent and a defined privacy policy. No analytics SDK added in this release. Do not call downloads or traffic proof of benefit.
7. Distribution after public launch: short practical examples leading to one free reading/action, relevant communities with permission, search pages with original useful content. No invented reviews, urgency or guaranteed-life-outcome claims.
8. Charge for sustained depth once users demonstrate value. Proposed Plus pricing remains preview only; checkout, entitlements and subscriptions are not implemented. Never restrict deletion/export or manufacture anxiety to sell readings.

## Validation
Simulated-DOM app regressions pass including dashboard activity, one-minute timer, useful-action display, journal, export/deletion logic, numerology, tarot/purpose and reading handoff.
Birthplace tests validate all coordinates and IANA identifiers supported by this Node runtime, selected-city mapping, region disambiguation, input invalidation and no-match state. Browser time-zone support can still differ.
Astronomy numerical fixtures and unknown-time/DST tests pass. Numerology and narrative suites pass. HTML duplicate IDs/local assets checks pass.
Actual-device visual, keyboard/screen-reader, authenticated home-screen lifecycle and installed-storage checks remain outstanding. No production-ready or pixel-perfect claim.

## Sources and limits
https://download.geonames.org/export/dump/cities15000.zip
https://download.geonames.org/export/dump/countryInfo.txt
https://download.geonames.org/export/dump/admin1CodesASCII.txt
GeoNames CC BY 4.0 attribution shipped in dist/places/ATTRIBUTION.txt. Derived snapshot uses approximate city centres and does not include every settlement. Update with the same schema and re-run validation before replacing data.
Apple home-screen guidance: https://support.apple.com/en-lamr/guide/iphone/iphea86e5236/ios
Birth records remain tab-only. Journals and growth are browser-local, not encrypted or synced. Installed web apps can have separate storage; export and verify rather than assuming migration.
