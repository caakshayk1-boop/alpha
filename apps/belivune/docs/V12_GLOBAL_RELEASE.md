# Belivune v12 "Global" — release notes and handoff

Prepared 14 October 2026 (Asia/Kuala_Lumpur). A from-scratch rebuild of the interface, built on v11's verified calculation engines.

## 1. What this release is

The UI, design system, state layer, navigation, motion and landing page were rewritten from scratch. The six calculation and content engines were copied unchanged from v11; all 53 embedded v11 files were recovered from the build book with matching SHA-256 hashes before reuse. The engines are numerology, numerology depth, astro-engine, astro-story, growth/tarot, becoming and inspiration, plus vendored Astronomy Engine 2.1.19 (MIT).

It is still a buildless static web app (HTML/CSS/plain JS). There are no frameworks, no npm install, no server, no AI service and no analytics.

## 2. v11 issues fixed

| v11 limitation (from its own handoff) | v12 fix |
|---|---|
| Seven layered stylesheets whose order mattered | One token-driven stylesheet (`css/app.css`), with light/dark tokens and RTL-safe logical properties |
| No import/restore; export "not a tested recovery system" | Backup and **restore** with a preview of counts. v11 exports import cleanly. Tested round-trip |
| No offline support | Service worker caches the app shell. Every calculation runs on-device |
| English only | Interface in 6 languages: EN, MS, ID, HI, ES and AR (right-to-left). Localised dates and numbers via `Intl`; localised country names via `Intl.DisplayNames` |
| No reminders | One opt-in gentle reminder a day at most. It is skipped if you already checked in, and is honest that it only works while the app or browser is running |
| `confirm()` dialogs and destructive actions | Bottom-sheet dialogs, **undo** toasts on delete, and "type DELETE" protection for full wipe |
| Save paths not all transactional | Every write goes through `commit()`, which rolls in-memory state back if storage refuses |
| Onboarding absent | 3-step onboarding (language → focus and optional name → privacy promise), skippable. Migrated v11 users skip it |
| Hash routes without focus management | Route change moves focus to `<main>`; skip link; every button labelled (tested) |
| Mood not tracked | Private 5-point mood check-in with SVG faces (consistent on every platform) |

## 3. Fixes drawn from user feedback on comparable global apps

These are themes summarised from public reviews and review-site analyses of astrology and wellness apps (2026). This is not a ranking of any single app.

| Common complaint | Belivune v12 behaviour |
|---|---|
| Surprise renewals, hard-to-find cancel, hollow free tier | The free core is complete. Plans page publishes billing promises (pre-charge reminder, two-tap cancel, one price across platforms). No payment exists in this build |
| Negative or anxious, frequent notifications; upsells disguised as horoscopes | Off by default, max 1/day, neutral copy (your own step), never promotional |
| Vague, cryptic readings | Plain language, calculation shown, every reading ends in one editable step |
| Forced sign-up, privacy worries | No account; journal never leaves the device; no ads or analytics SDK |
| Streak guilt | 28-day rhythm grid; "a rhythm, not a streak"; missed days are never counted against you |
| Slow apps and outages on big sky days | No server dependency; installable PWA; works offline |
| Data lost when switching phones | One-tap JSON backup and restore |
| Paid tiers implying better accuracy | Stated explicitly: paying never changes a reading |

## 4. Motion and visual system

- **Aurora backdrop:** three slow, blurred colour fields. Disabled in Calm or Off modes.
- **View Transitions** for route changes (native API with fallback), and **staggered scroll reveals**.
- **Springs** via CSS `linear()` easing on tab pill, toggles and sheets. The bottom tab bar has a sliding indicator.
- **Petal burst** (Web Animations API) on honest check-ins and saves. It is deliberately not tied to streaks.
- **3D tarot draw:** deck fan on hover, shuffle, card flip with a sheen sweep.
- **Breathing orb:** box 4·4·4·4, 4·7·8 or natural pace. It uses a progress ring and phase haptics (`navigator.vibrate`, where supported).
- **Birth chart wheel:** rings draw in with stroke animation, planets pop in sequence and aspect lines draw last.
- **Smaller details:** count-up numbers, ink ripples on press, pointer-driven card tilt with light sheen (mouse only, Full motion only), and calculated moon-phase disc with twinkling stars.
- **Three motion tiers (Full / Calm / Off).** The OS "reduce motion" setting always wins.

## 5. Architecture

```
dist/
  index.html, css/site.css, js/site.js     Landing page
  app.html                                 App shell, icon sprite, pre-paint theme script
  css/app.css                              Single design system
  js/i18n.js                               6-language UI strings, t(), detect(), dir
  js/store.js                              Schema v3, clean(), migrateV2(), load/save, backup/restore, stats (pure; Node-testable)
  js/motion.js                             Motion engine (reveal, burst, countUp, ripple, tilt, haptics, view transitions)
  js/places-lite.js                        131 built-in cities / 70 countries (fallback birthplaces)
  js/app.js                                Router, Today, Journal, Me, Settings, Plans, Privacy, sheets, toasts, breathing, onboarding, reminders
  js/lenses.js                             Explore, birth chart, numerology, tarot, journeys, purpose
  engine/*.js, vendor/                     Unchanged v11 engines + Astronomy Engine 2.1.19 (MIT)
  sw.js, manifest.webmanifest, icons/      PWA (offline shell, maskable icons, shortcuts)
  places/mode.json                         "lite" by default; set "full" after copying v11 GeoNames files
```

Actions are delegated with `data-go` (route) and `data-act` (action). Pages are pure render functions with an optional `mount`.

## 6. Data and migration

- **Storage key:** `belivune-v3`. On first run, v12 reads `belivune-v2` (v11) or `luma-ritual-v1` (v6) and migrates every field it can represent. This covers entries, draft, sessions, helpfulness, favourites, numerology birth, becoming promises/evidence, purpose, tarot, name/anchor, and theme/motion preferences. **The old v11 key is never deleted** by migration, so a rollback to v11 still finds its data. Only "Delete everything" removes all keys.
- **Transient data:** birth chart inputs and the numerology name stay in tab memory, as in v11.
- **Same-origin requirement:** browser data belongs to an origin. To carry v11 users' data automatically, deploy v12 on the **same host** (the existing Sites project). Otherwise, users export from v11 and restore in v12.

## 7. Full birthplace database

v11's 34,162-place GeoNames files were supplied in the ZIP, not the Markdown, so they are not in this package. To enable them:

1. Copy v11 `dist/places/*.json` (including `countries.json`) into `dist/places/`.
2. Set `places/mode.json` to `{"mode":"full"}`.

The app then loads them on demand, and the service worker caches each country after first use. Without them, the 131 built-in cities and manual entry with any IANA zone are used.

## 8. Tests actually run (14 Oct 2026)

| Suite | Result |
|---|---|
| `node tests/engines.cjs` | PASS: v11 numerology, DST and offset rules, **5 Swiss Ephemeris reference charts within 0.03°**, story grounding, uniform tarot draw (22,000 samples) |
| `node tests/store.cjs` | PASS: malformed data cleaning, full v11→v12 migration, legacy key preserved, corrupt data flagged, backup round-trip, v11 export restore, foreign JSON rejected, quota failure, 28-day stats |
| `node tests/i18n.cjs` | PASS: 6 languages × 144 keys complete, placeholders intact, RTL, fallback |
| `node tests/places.cjs` | PASS: 131 cities, valid coordinates and IANA zones, accent-insensitive search |
| `python3 tests/browser_smoke.py` | PASS (Chromium, 390×844): seeded v11 data migrates, no onboarding for migrated users, 12 routes × EN/AR render, zero console errors, every button labelled |

Manual Chromium walkthrough screenshots were reviewed at mobile and desktop sizes: onboarding, Today, check-in burst, breathing, Explore, chart, numerology, tarot flip, journal, Me, Arabic RTL dark mode, and landing.

**Bugs found and fixed during QA:**

- Chromium lists `Asia/Calcutta`, which blanked the Kolkata zone. Fixed by building the zone list as the union of the browser's zones and the place data.
- A class collision squeezed the tarot card faces.
- 3D flattening occurred under a `backdrop-filter`.
- Emoji mood faces fell back to tofu boxes without an emoji font.
- Journal prompt chips were squashed.
- In-place refresh replayed animations, causing flicker.

## 9. Known limitations (not claimed as done)

- **Translations are drafts.** Non-English strings need native-speaker review. Readings, tarot text and FAQs remain English and are labelled as such in-app.
- **Hindi rendering was not visually verified.** The test container lacks a Devanagari font. Phones and desktops ship one, so check on a real device.
- **Real-device QA is still needed:** iPhone Safari, Android Chrome, VoiceOver/TalkBack, 200% zoom and installed-PWA relaunch.
- **Reminders are not push notifications.** No server push service exists; reminders fire only while the app or browser is running.
- **Moon-phase orientation:** the disc is drawn in northern-hemisphere orientation.
- **Not yet built:** accounts, cloud sync, payments, native store apps and OS widgets. Plus pricing remains a labelled proposal.
- **Brand and launch:** "Belivune" is still a provisional name. Keep `noindex` and the current private audience until public launch is approved.

## 10. Run locally

```
python3 -m http.server 4173 --bind 127.0.0.1 --directory dist
# open http://127.0.0.1:4173/  (landing)  or  /app.html#today
node tests/engines.cjs && node tests/store.cjs && node tests/i18n.cjs && node tests/places.cjs
python3 tests/browser_smoke.py        # optional; needs Playwright + Chromium
```

## 11. Continuation prompt for Claude Code / Codex

> You are continuing Belivune v12 "Global", a buildless static web app. Read `docs/V12_GLOBAL_RELEASE.md` first. Do not rewrite it into a framework. Keep the engines in `dist/engine/` and `dist/vendor/` byte-identical unless a test proves a defect. Run all tests before and after changes. Preserve the `belivune-v3` schema or add a tested migration. Never delete the `belivune-v2` key automatically. Keep every write going through `commit()`. Respect the three motion tiers and the OS reduced-motion setting. Add new UI strings to all six languages (the i18n test enforces this). Do not add analytics, ads, push services, fake payments or claims of prediction. Keep the private audience and `noindex` until the owner approves public launch.
>
> **Next milestones:**
> 1. Real-device QA pass with screenshots.
> 2. Native-speaker translation review.
> 3. Install the v11 GeoNames data and set mode to `full`.
> 4. Deploy to the existing Sites origin so v11 data migrates automatically.
> 5. Run a consented 10–20 person pilot measuring first-step completion and voluntary 7-day return.
