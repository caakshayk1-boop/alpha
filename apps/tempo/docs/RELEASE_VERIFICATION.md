# Release verification — 13 November 2026

Live review: https://tempo.askakshay.com
Cloudflare deployment version: `e5e89509-8cc1-495d-8e46-bf0fc2af9c08`
Content-derived offline release: `tempo-84d384e08870`

Passed:

- `npm run tempo:test`: valid legacy backup and malformed/unsafe data validation.
- `npm run tempo:check`: 14 screens at 390 px and 1440 px, no horizontal overflow, automated WCAG A/AA checks, adult onboarding, session start/pause/finish/save, reload persistence, backup restore, under-age exercise prevention and preservation of malformed stored records. No uncaught browser errors in these flows.
- `TEMPO_URL=https://tempo.askakshay.com node apps/tempo/tests/browser.mjs`: same checks against the deployed domain, plus service-worker offline reload and presence of the CSP header.
- `npm run ios:prepare`: bundled assets and native plugins synchronized.
- Unsigned iOS simulator `xcodebuild` using Xcode 27.2: BUILD SUCCEEDED. Build log was saved to `/tmp/tempo-ios-build.log` on the build machine.

Automated checks do not replace manual assistive-technology testing, physical-iPhone testing, professional exercise-content review or App Store review. No signed archive was uploaded. See APP_STORE.md for release requirements.
