# Tempo iOS release preparation

## Implemented

- Capacitor 8 Xcode project with locally bundled assets; no remote website wrapper.
- Proposed bundle identifier `com.askakshay.tempo`, display name Tempo.
- Native JSON backup share sheet and file-picker import; temporary shared files cleaned up.
- Original 1024 px icon, safe-area layout, reduced-motion styles.
- Privacy manifest declaring no tracking/data collection by the app and filesystem timestamp access reason C617.1. Review archive privacy reports against final plugins.
- Free edition, no simulated checkout or purchase restore exposed.

## Before submission

1. Register/confirm the bundle ID in the owner's Apple Developer account. Select signing team in Xcode, set version/build numbers, archive and validate.
2. Test a physical iPhone: setup, safe exercise filtering, all timers, background/foreground, voice, rotation, VoiceOver, Dynamic Type, sharing, importing, persistence after update and deletion. Browser checks do not certify native behavior.
3. Obtain qualified exercise-content review. Simplified illustrations do not assess form or replace instruction. Confirm retained exercise-image license requirements.
4. Confirm legal operator, a working support contact, public privacy URL and terms. The review site's support page currently points to askakshay.com contact options.
5. Complete App Store Connect privacy disclosures (local-only health/fitness records), age rating, fitness disclaimer, screenshots from actual devices and review notes. Explain no account is required, data stays on-device, and no subscription is sold.
6. Upload to TestFlight; resolve feedback before production submission. Apple determines acceptance and minimum-functionality compliance.

Suggested category: Health & Fitness. Suggested subtitle: Your day. Your pace.
Review entry: start the app, choose “Find my starting point,” complete adult suitability questions, then begin a session. Pain/restrictions or under-18 answers intentionally pause automatic exercise plans.

Build command (unsigned simulator verification):

```sh
xcodebuild -project ios/App/App.xcodeproj -scheme App -configuration Debug -sdk iphonesimulator -destination 'generic/platform=iOS Simulator' CODE_SIGNING_ALLOWED=NO build
```

Do not ship billing experiments from the original launch kit. Future digital purchases require a separate StoreKit and entitlement implementation and updated disclosures.
