# iOS apps

One small native shell, three apps: **Radar** (`com.askakshay.radar`), **Tripwire** (`com.askakshay.tripwire`) and **Rulebook**
(`com.askakshay.lockedfree`). Each opens its live site full screen and adds what a browser would supply, plus what it cannot:
a launch cover, an offline screen with Retry, haptics, the share sheet for saved files, a status bar that follows the page,
and links to other sites opened in Safari's view. Radar also checks price alerts in the background and raises the notification
on the phone.

- `Shared/` is the shell. `AlertRule.swift` holds the alert rule, the same one as `checkTargets` in `apps/radar/dist/session.mjs`.
- `Radar/`, `Tripwire/`, `Rulebook/` hold only icons and launch colours.
- `project.yml` describes the project. Run `brew install xcodegen && xcodegen generate`, then open `Family.xcodeproj`.
- The **iOS apps** workflow builds all three for a simulator, runs the tests and keeps screenshots. It signs nothing.

The page reaches the shell through `window.webkit.messageHandlers.family` (`apps/radar/dist/native.mjs`): `{type:'haptic',kind}` and
`{type:'alerts',items}`. The shell hands back alerts that fired in the background through `window.radarHits(list)`.

## To publish
1. Join the Apple Developer Program, then pick your team for each target in Xcode.
2. `apps/lockedfree/mobile/ios` (Capacitor) uses the same identifier as Rulebook here. Ship one of them, not both.
3. Archive, upload to TestFlight, and try on a real phone: airplane mode, an alert while the app is shut, a backup saved to Files.
4. Privacy labels: no data collected, no tracking. Privacy and help links: `/privacy` and `/support` on Radar.

App Review can refuse an app that is only a website (guideline 4.2) or several alike from one publisher (4.3). Radar has the
strongest case, with paper trading, chart replay, haptics and on-phone alerts. Submit it first and alone.
