# Daywell 3.0 review release

Deployed 13 November 2026 to https://daywell.askakshay.com using the dedicated `daywell` Cloudflare Worker.

- Cloudflare deployment: `f9a57389-4bb8-4aa9-8288-39402eb33728`
- Offline asset version: `daywell-3-92029dcf10ae`
- Local editable source: `apps/daywell/src/`
- Original supplied archive contents: `apps/daywell/original/` (not deployed)

## Reference-led rebuild

The supplied references informed a new sans-serif visual system with charcoal, lime, lavender and peach; a dot-arc progress dashboard; paired today/yesterday cards; local activity photography; filtered movement cards; a focused reset screen; and a daily departures planner.

Daily targets can be edited or disabled. Activity cards open session details and timers. The planner supports date switching and a reviewed free-slot suggestion using saved plans and self-reported energy. No sensor predictions or fictitious metrics are shown. Existing v2 journal data and backups remain compatible.

The image-generation tool was unavailable. Sourced photos are bundled locally, with credits in `IMAGE_CREDITS.md`. The attached reference screenshots are not included in the public app.

## Verification completed

Nine Node behavior tests pass, including editable-target validation, disabled-target scoring and backward-compatible target defaults, plus: backup round trip, validation/rejection, low-energy recommendations, legacy migration, calendar overlap/export and local date keys.

The production URL passed the Playwright release suite on 13 November 2026:

- Adult confirmation, preferences and first-step onboarding.
- Movement, meals and water logging; safe rendering of untrusted text.
- Reflection persistence across reload.
- Planner creation and completion.
- Timer pause/resume and explicit completion save.
- Backup download, validated restore and invalid-backup rejection.
- Stale multi-tab write prevention.
- Corrupt-data preservation and recovery/reset.
- Deletion and offline relaunch.
- 22 desktop/mobile page checks for overflow and automated WCAG A/AA issues.
- Editable targets, activity category filters and future-day free-slot planning.
- 32 additional layout checks at 320, 390, 820 and 1440 pixels.
- Production CSP and nosniff headers; HTTPS response 200.

The browser suite runs in disposable browser storage and does not insert test records for real users. It is not a substitute for VoiceOver or physical iPhone testing. The public review URL has noindex headers and robots rules; these do not restrict access.

## iOS evidence and remaining gates

`npm run ios:prepare` passes: web build, native export bundle and Capacitor sync. The Xcode project, Info.plist and privacy manifest pass `plutil -lint`. App icon and filesystem/share plugins are included.

A native compile was attempted but **not verified**. This Mac reported CoreSimulator 1171.7.0 versus Xcode's required 1174.21.0; package graph resolution did not finish during the checks. No signed archive, TestFlight upload, physical-device verification or App Store submission was performed. Align Xcode/macOS tooling, resolve dependencies, and complete the steps in `APP_STORE.md` before submission.

## Product scope

The current core is free, local and accountless. No cloud sync, live billing, social Circles, health integrations or push delivery is enabled. Journal data is not encrypted. Users should retain backups and use a trusted device. Web and native installations have separate local storage.

Legacy backup migration retains compatible core journal data, not every original experimental feature. Keep the original export. A reachable support contact and final publisher/legal details must be confirmed for App Store submission.
