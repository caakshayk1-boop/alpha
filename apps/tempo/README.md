# Tempo

A private-on-device movement studio, prepared from the supplied Tempo Updated App and Launch Kit. Live review: https://tempo.askakshay.com

The review edition is free: onboarding, suitable exercise plans, 20 lessons, guided sessions, programmes, routines, manual wellbeing logs, planner and reflections. Belivune inspired the calm daily focus, clear local-data controls, offline shell and separately bundled iOS project. No payment, account, cloud sync or analytics is connected.

## Development

From the repository root:

```sh
npm ci
npm run tempo:test
npm run tempo:check
npm run tempo:dev
npm run tempo:deploy
```

Edit `src/`; `dist/` is generated. Browser release checks require Chrome and test 14 screens at phone and desktop widths, accessibility, onboarding, session pause/save, persistence, backup restore, adult eligibility and corrupt-storage preservation. Run `TEMPO_URL=https://tempo.askakshay.com node apps/tempo/tests/browser.mjs` to additionally test the live headers and offline reload. Tests use disposable browser contexts.

The Cloudflare configuration `wrangler.tempo.jsonc` is isolated to Tempo. Deployment updates the custom domain. The site is public but requests no indexing; noindex is not access control. Workout records stay on the current origin and device. Export before moving hosts or clearing storage.

## Native iOS

```sh
cd apps/tempo
npm ci
npm run ios:prepare
npm run ios:open
```

The Capacitor project uses proposed bundle ID `com.askakshay.tempo`, bundles files locally, exports via the native share sheet, and imports using the file picker. See [App Store preparation](docs/APP_STORE.md).

## Release decisions and limits

The original layered scripts are retained behind a release layer. Historical launch/pricing experiments remain in source and launch documents but are excluded from the deployed app. Historical acquisition tests are archived under `tests/historical`; they describe the original archive, not this release.

Editorial photos with unresolved provenance are excluded from deployment and replaced with original SVG artwork. Exercise photographs retain the upstream Unlicense. No remote fonts load. The current CSP permits inline handlers because inherited UI uses them; a future modular refactor can remove that exception. Backups validate structure before rendering; malformed stored data is preserved for recovery rather than overwritten.

This is a deployable review release, not a certified fitness product. Qualified exercise-content review, real-device testing, final legal operator/support details and Apple signing/submission are still required for commercial distribution. Original launch documents are historical and may describe features no longer exposed.
