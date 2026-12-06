# App Store release preparation

## Prepared

- Capacitor 8 iOS project, local app bundle, proposed bundle ID `com.askakshay.belivune`.
- Offline journal, reflection activities, breathing, calculations, import and native backup sharing.
- App icon based on the supplied Belivune mark, launch screen, local-only data model, privacy manifest for the filesystem integration.
- Separate native build directory and locked native dependencies.

## Before TestFlight

1. In Xcode, select the owner's Apple Developer team and confirm/register the bundle ID. No signing credentials are stored in this repository.
2. Run `npm ci && npm run ios:prepare` in `apps/belivune`; open `ios/App/App.xcodeproj`. Use a current Xcode compatible with Capacitor 8.
3. Test on a real iPhone and iPad: first launch, large text, VoiceOver, rotation, background/foreground breathing, offline relaunch, sharing to Files, restoring from Files, and deletion. Web and native storage are separate; test migration using JSON backups.
4. Review the archive's privacy report, SDK manifests, age rating, export compliance questionnaire, and app privacy answers against the final binary. Current app has no accounts, tracking, analytics or server data collection. Do not blindly reuse these answers after adding SDKs.
5. Replace the provisional launch screen if desired; create final 1024px artwork and actual device screenshots. Confirm brand ownership, support contact and public support/privacy URLs. The current web privacy summary is `/app#privacy`; it is a preview summary, not a completed store/legal review.
6. Set marketing/build versions, archive with signing, validate, upload to App Store Connect, and run TestFlight testing before submission.

## Review notes draft

Belivune is an on-device reflection app. No account or payment is required; the free tier is fully usable. An optional Pro auto-renewing subscription (see docs/PRO.md) is offered under Me, then What's included, with Restore purchases on that screen. Skip onboarding or choose an intention, then try Today (mood and small action), Journal (save/export/restore), Explore (optional symbolic lenses), and Me (activity history). All features are available offline in the native bundle. Astrology, numerology and tarot are clearly labelled as reflection, not prediction or medical advice. No background notifications or subscriptions are offered.

Apple determines approval. A native wrapper alone is not a guarantee of acceptance; assess the finished device experience against the current minimum-functionality and wellness/content guidelines. Store distribution has not been performed by this work.
