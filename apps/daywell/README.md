# Daywell 3

A private daily wellbeing companion, prepared from the supplied Daywell App and Launch Kit. The release uses a single maintainable application rather than the original overlapping UI overrides. Belivune inspired the local-first storage, visible backup controls, offline release strategy, and bundled Capacitor iOS app.

Review site: https://daywell.askakshay.com

## Develop and verify

From the repository root:

```sh
npm ci
npm --prefix apps/daywell ci
npm --prefix apps/daywell test
npm --prefix apps/daywell run check
npm --prefix apps/daywell run dev
```

Node 22+ and Chrome are required for release checks (`npx playwright install chrome`). Editable web assets are in `src/`; `dist/` is generated. Browser checks start and stop their own Wrangler server on port 8805. `DAYWELL_URL=https://daywell.askakshay.com node apps/daywell/tests/browser.mjs` checks the deployed app in a disposable browser context.

Deploy with `npm --prefix apps/daywell run deploy`. This runs tests, build and browser release checks before publishing the dedicated Worker and custom domain from `wrangler.daywell.jsonc`. No other app routes are changed.

## Reference-led visual rebuild

Version 3 replaces the editorial interface with a compact wellness dashboard: a dot-arc daily target display, today/yesterday metric pairs, a photographic movement library, and a date-based daily departures planner. Targets are editable; disabled targets are excluded from the percentage. Activity filters open real session flows. The planner suggests non-overlapping time slots using reported energy and saved plans, not health sensor data.

The four user-supplied image references informed the design; source screenshots are not shipped. Local activity photography and credits are documented in `docs/IMAGE_CREDITS.md`. No artificial health history is shipped.

## What works

- Optional nickname, time/energy preferences and a guided first step.
- Movement and reset timers, pause/resume, explicit completed-session save; stopping never logs minutes.
- Movement, water and meal logs; mood, sleep and private daily reflections.
- Personal planner with overlap detection, completion and calendar export.
- Seven-day rhythm based on actual saved logs, without invented comparisons or health scores.
- JSON backup export/restore, validated legacy import, deletion, corrupt-storage recovery and multi-tab stale-write protection.
- Responsive navigation, local fonts, offline shell, install manifest, content-derived cache versions and explicit update prompt.
- Privacy and terms screens, restrictive security headers, no analytics, no accounts, no live payments.

The current core remains free. Circles, social sharing services, sandbox billing, credits and founder launch screens are not part of the deployed release. They require a separately designed backend/product scope. The complete supplied kit remains in `original/` as historical source, not build input. Its launch claims and old audits are not current release evidence.

Data stays on the device and is not encrypted. Keep backups. Original data on a different website must be exported there, then restored here. The legacy importer preserves compatible nickname, preferences, activity, meal descriptions, mood and notes; unsupported legacy features such as circles, custom widgets and sandbox entitlements are not migrated. Keep the original backup.

## iOS

```sh
cd apps/daywell
npm ci
npm run ios:prepare
npm run ios:open
```

The checked-in Xcode project uses `com.askakshay.daywell` as the proposed bundle identifier. The native build bundles the app locally in `dist-native/` and uses the system share sheet for backup and calendar exports. It does not load the review website remotely. See [App Store preparation](docs/APP_STORE.md) for signing, privacy, device testing and submission requirements.
