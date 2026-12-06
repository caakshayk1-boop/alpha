# Belivune v14 design pass: "Observatory notebook"

22 November 2026. One reversible layer: `src/css/skin.css`, loaded after `app.css` / `site.css` on the app,
the landing page and the generated public pages. Remove its `<link>` to return to v13.1.

## Why
v13.1 read as a generic wellness template: pastel tinted cards, heavy grotesque headlines, blurred gradient blobs.
Nothing said astrology, sky or ritual.

## What changed
- **Type:** Instrument Serif (SIL OFL 1.1, self-hosted, 43 KB, licence in `fonts/`) for headlines and big numerals.
  Body copy, controls and journal text keep their reading faces. Latin only; Hindi and Arabic fall back to system serifs.
- **Surfaces:** paper and ink tokens, hairline cards. The five pastel tints become a small coloured bookmark tab.
  Dark mode is near-black indigo, not teal.
- **Signature:** Today opens with the real sky as a masthead (moon phase, % lit, Moon and Sun signs), moved from mid-page.
  Calculated on-device by Astronomy Engine, as before.
- **Speed:** the landing page's 70 px blurred aurora was replaced with gradients (same fix as the app in v13.1).

## Verified
Release suite (60 a11y checks in both themes, five widths, offline, backup/restore, Pro, Moment) passes.
Under 4x CPU throttle: Explore 63 to 68 ms, startup blocking task about 234 ms.

## Not done
- Journal, Explore cards, chart and Moment practice keep their v13.1 layouts, only re-skinned.
- Landing hero is re-typeset, not re-composed. The phone mock is still the old illustration.
- No motion redesign. No brand-mark change.
- Cloudflare's automatic Web Analytics beacon is injected on the zone and blocked by our CSP. Switch it off in the dashboard.
