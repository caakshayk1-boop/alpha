# App Store preparation

The web review release is not an App Store submission. The Capacitor 8 iOS project and local app bundle are prepared; Apple approval is not implied.

## Project and release commands

- App name: Daywell
- Proposed bundle identifier: com.askakshay.daywell (verify availability in your Apple Developer account)
- Version: 3.0; initial build: 1
- Privacy URL: https://daywell.askakshay.com/#privacy
- Support destination: https://askakshay.com (confirm an accessible support contact before submission)
- No login, purchases, HealthKit, ads, analytics, tracking, push or location permission.

Run `npm ci`, `npm run ios:prepare` and `npm run ios:open` from `apps/daywell`. Choose your Apple team and automatic signing in Xcode, test on a physical device, then archive for App Store Connect. Do not put a remote `server.url` in Capacitor config.

`PrivacyInfo.xcprivacy` declares no tracking or collected data, and the filesystem timestamp access reason C617.1 used for user-controlled export files. Review merged plugin privacy manifests and Xcode’s generated privacy report before choosing final App Store privacy answers. Normal Cloudflare delivery processing applies to the web version. Native journal data remains local.

## Verification on this Mac

Web release checks and Capacitor native preparation pass. A native compile has not been verified: Xcode reported CoreSimulator 1171.7.0 where 1174.21.0 is required, and Swift package resolution did not complete. Update/align the local Xcode and macOS tooling before simulator testing. See `RELEASE.md` for exact verification scope.

## Required before submission

1. Confirm developer identity, bundle registration, signing certificates and provisioning.
2. Validate on actual iPhones and iPad: safe areas, keyboard, VoiceOver, larger text, background/resume timer behavior, offline restart, backup share sheet, file import and deletion.
3. Confirm the support contact is reachable and legal publisher details are complete.
4. Review privacy labels against the archived binary and current dependency manifests. Reassess if any SDK or server collection is added.
5. Prepare real device screenshots, app description, category, age rating, export compliance answers and reviewer notes. Do not use web review screenshots as evidence of device testing.
6. Build/archive a signed release, upload to App Store Connect, test via TestFlight and submit for review. Apple decides whether the product meets its guidelines, including minimum functionality.

## Draft listing

Subtitle: A little, every day

Make a little room for yourself. Daywell brings gentle movement, mindful meals, quiet pauses and daily reflection into one calm space. Choose your time and energy, find a manageable next step and notice the small things you did for yourself.

Record water, meals, movement, sleep and mood. Plan a moment, export it to your calendar, and see your week without streak pressure. Your journal stays on your device, with backup and restore under your control. The core is free, with no account or subscription.

For adults 18+. General wellbeing only, not medical advice. Device storage is not encrypted and may be removed by uninstalling; keep backups.

Reviewer notes: No sign-in or purchase is required. Complete the brief adult confirmation and preference form, then explore Today, Move, Reset, Reflect and Planner. Nourish and Your rhythm are also linked from Today. Settings are available from the top-right avatar. Timer completions require explicit saving. Export/restore and deletion are in Settings. Internet is not required for the bundled core app.
