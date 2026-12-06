# v13.1 review release — 22 November 2026

## Product changes

- Daily path links directly to mood, small action, and journal. Completion reflects real local activity without streaks or a forced sequence.
- The chosen action precedes astronomy on Today. Larger touch targets, clearer contrast, safe-area spacing, reduced-motion support, and labelled dialogs.
- Visible on-device/offline readiness and last backup export. Exports are requests to the browser; the app cannot verify where someone ultimately saves a downloaded file.
- Removed speculative subscription prices/promises from the landing and plan screen. All current features remain free.
- **Moment practice**: a timed voluntary reflection with four intents (Calm, Confidence, Clarity, Rest). Three stages per session — read, settle, carry — with optional soft tones. Timer pauses on background/tab switch. Completion hands off a reflection prompt to the journal without overwriting existing drafts. Responsive mobile and desktop layouts, dark/light theme, reduced-motion support.

## Reliability

- Journal input saves immediately; navigating or saving cannot race a delayed draft timer.
- Writes detect changes made by another tab and refuse a stale overwrite; reload to continue. This is optimistic browser-local protection, not a distributed database transaction.
- Malformed saved state is preserved until explicit restore/deletion. Export can recover its raw contents. Unsupported future backup schemas and unrelated JSON are rejected.
- Unknown hash routes fall back to Today. Delete errors are reported. Onboarding prevents interacting with the background.
- Breathing pauses when the document becomes hidden.
- Offline cache versions derive from source contents. Updates wait for explicit reload. Only Belivune caches are removed. Redirected cached HTML is normalized for safe navigation.
- Same-origin script policy, restricted browser permissions, anti-framing, no-referrer, no-sniff, and noindex headers. No externally hosted scripts or fonts.

## Architecture

Plain HTML/CSS/JavaScript is retained. Calculation engines and vendored Astronomy Engine remain byte-identical to v12. Existing schema v3 is preserved with an optional backup timestamp. The v11 storage key is retained during migration. Native dependencies are isolated in the app package with their own lockfile.

## Scope and remaining work

This is a deployable review preview, not an App Store submission. Native-speaker translation review, real iPhone/Android browser checks, VoiceOver/TalkBack, signing, store support/contact details and store disclosures remain release work. Readings remain English. Birthplace coverage remains the supplied 131-city subset plus manual coordinates. Reminders require a running browser; native background notifications are not implemented. Accounts, sync, subscriptions and health claims are outside this release.

A different host or native app has separate storage. Export/restore is the supported migration path. Hosting can retain standard network request records; journal contents are not sent to a server.

## Rollback

Use Cloudflare Workers deployment history for the `belivune` worker to roll back to a known version, or redeploy a previous source checkout with `npm run belivune:deploy`. Existing installations receive the older shell through the same explicit update flow. Do not remove the v3 storage key as part of a deployment rollback.

## Verification and deployment record

- Original engine, state, i18n and birthplace suites passed; all engine/vendor bytes match the imported archive.
- 60 screen/language/viewport WCAG checks passed, plus dark-mode accessibility and 200% text layout across 15 routes.
- End-to-end checks passed for journal save/relaunch, immediate draft persistence, unknown routes, stale-tab protection, JSON export/import, offline reload, explicit deletion, security headers and missing asset 404s.
- Moment practice checks passed: intent selection, duration toggle, pause/resume, timed stages, completion, draft preservation, reload, route cleanup, five widths and both themes.
- Pro feature checks passed: free defaults, gated features, direct-call guards, preview toggle, backup entitlement rejection, provider purchase path.
- Xcode 27.2 unsigned iOS simulator build succeeded. This verifies compilation, not real-device behavior or App Store signing.
- Cloudflare deployment: `8422a1c7-b2f7-4dd0-9d94-fb477aeaa897`; offline shell: `belivune-13.1-abc38173c3aa`.
- Live HTTPS review URL: https://belivune.askakshay.com (public URL with indexing disabled).
- The full browser release suite also passed against the deployed custom domain, including offline relaunch and response headers.
