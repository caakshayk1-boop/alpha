# AKK build log

## 2026-12-01 — Complete interrupted portfolio expansion

### Changed

- Published the previously unfinished saved projects, sorting, project disclosures, tool finder, searchable essays, public GitHub calendar, newsletter and social sections.
- Removed the public inspiration attribution as requested.
- Restored the ordinary essay archive destination for visitors without JavaScript; fixed paragraph display and mobile archive-link wrapping.
- Corrected storage-denied unsave feedback and removed the browser test's fixed calendar date.
- Added documented browser-check and activity-refresh commands, content provenance, and design notes.
- Deployed `askakshay-akk` version `44cb9954-4ec0-44d6-813a-acb0884e1e6e` to `akk.askakshay.com`.

### Verified

- Production build and static catalog/source checks pass, including all 15 catalog destinations and 12 essay records.
- Astryx doctor: 22 pass, 0 warnings, 0 failures. Impeccable mechanical scan: no findings.
- Playwright: local saving/reloading, unsaving, empty states, URL-restored search, sorting, details, recommendations, essay filters, keyboard calendar navigation, theme persistence, reduced motion, unavailable storage, and no-JavaScript destinations.
- No page overflow at 320, 390, 768 or 1440 pixels. Axe WCAG A/AA checks report no violations in tested light layouts or desktop dark appearance.
- Live homepage matches the final built HTML byte for byte; legal pages, share image, robots and sitemap return 200, the unknown route returns 404, and fingerprinted assets return 200 with immutable caching.
- Initial deployment propagation briefly served the preceding HTML; final HTML and asset checks confirmed the mismatch cleared.
- Full Playwright interaction and axe suite also passed against https://akk.askakshay.com after propagation.
- Browser audit injection uses Playwright evaluation so the production CSP remains intact.
- Inspected desktop/mobile screenshots in light and dark appearances; fixed the observed newsletter and archive spacing defects.

### Untouched

- Existing root Ask Akshay site, all other apps, APIs, market calculations and personal tracker data.
- Existing `akk:theme` storage key; saves use only the new `akk:saved` key on the AKK origin.
- Unrelated working-tree changes, app directories and workflows remain uncommitted.
- No invented personal metrics, revenue, videos or travel history. Public activity remains a clearly dated 2026-11-30 snapshot; newsletter uses the verified publisher archive link.
