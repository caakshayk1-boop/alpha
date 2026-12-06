# Native release path — 12 November 2026

The browser review uses the existing Expo SDK 57 application, not a webview replacement. Source remains shared with native iOS/Android. Native deployment is **not verified** by the web tests.

## Prepared in this release

- Versioned opaque 1024px app icon, smaller web icons and source SVG.
- Existing `app.renewly.mobile` identifiers retained pending owner confirmation; no invented EAS project or signing identities.
- EAS development, internal preview (Android APK) and production profiles, with remote version tracking and production auto-increment.
- SDK-compatible package patches; native plugin configuration includes sharing, secure storage, notifications and camera/photo access descriptions.
- Web `/app` base path is supplied only during review builds. Native builds keep native routes and the `renewly://` scheme.

## Required before TestFlight / Play internal testing

1. Confirm Apple/Google-owned bundle identifiers and link an owner-controlled EAS project. Sign in using the provider's secure login; do not paste signing credentials into chat or source.
2. Create a development build on real iOS/Android devices. Test local CRUD, date recurrence, persistence after process death, export/sharing, camera permissions, light/dark appearance, large text, VoiceOver/TalkBack and right-to-left layouts.
3. If enabling cloud accounts, configure hosted Supabase, apply/review migrations in a disposable staging project, verify two-user RLS isolation and magic-link redirect URLs. Run cloud browser/PostgREST tests and deletion/restore drills. The public review deliberately has no cloud setup.
4. Implement and verify push token registration, actual delivery/receipt reconciliation, scheduler placement, permission changes and timezone travel. Recording a snooze or granting permission does not deliver a reminder.
5. Complete or remove unavailable OCR, inbound email, document-retention and purchase features from the intended store scope. Purchases require sandbox purchase/restore and verified server entitlements.
6. Supply operator/support identity, approved privacy/terms, retention/subprocessor information and store privacy disclosures based on actual enabled integrations. Assess remaining dependency findings before signing.
7. Build an internal candidate with `eas build --profile preview`, then production with `eas build --profile production` only after device and release gates pass. Supply genuine device screenshots and review notes. No store submission has been made.

The review website is usable now as a local notebook. Do not market cloud sync, scheduled alerts, OCR, email capture, paid Plus or an available store app until those paths have evidence.
