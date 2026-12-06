# Build log

## 2026-10-05
1. Recorded approved isolated workspace, architecture and implementation contracts.
2. Three bounded implementation agents built pure domain/tests, Supabase security/backend and Expo mobile screens.
3. Main integration added the public static landing site and country pages, dependency lock/tooling, browser checks and configured cloud notebook adapter.
4. Fixed peer compatibility, test failures, multiple-date confirmation, skipped-day deduplication, historical reminder filtering and active-item quota checks.
5. Local verification: 132 domain tests, 12 mocked Edge tests, 5 browser checks; typecheck/lint/public build/Expo export passed. Screenshots reviewed.
6. Produced final portable Claude Code continuation file and explicit application/account/production gaps. No Git commits, deployments, purchases or remote account changes.
7. Dependency audit remains a launch blocker: 30 advisories. SQL/native/provider evidence remains unavailable; production No-Go.
8. Added the Vault ingestion foundation: server-owned 10 MiB/MIME validation, SHA-256 per-user dedupe, deletion-account fencing, UUID-scoped metadata, explicit ephemeral/retained storage, text extraction boundary, honest PDF/image OCR-unavailable result, and mobile cloud capture wiring that remains review-before-save. Added email route rotation/revocation, payload-bound replay protection and bounded recovery. Local verification: 19 Deno tests and 208 pgTAP tests passed; mobile typecheck/lint and Expo web export passed.

## 2026-10-07 candidate inbox
- Added cloud-only pending candidate review/discard, atomic server confirmation receipts and account/uncertain-write fences. Opening review never creates an item. Final decisions survive inbound recovery and confirmation retries cannot recreate deleted items.
- Corrected inverted fresh/cache cloud state and an existing browser-test hydration race. Verification: 23 mobile unit tests, 203 domain tests, 19 mocked Deno tests, 12 local browser tests; typecheck/lint/export passed. Backend worker verified 130 focused SQL assertions and multi-session races against disposable Postgres. No existing development/production database migration, commit or deployment.

## Next action
Set up an approved simulator runtime/physical device and founder-owned beta project; native accessibility/RTL and actual reminder delivery remain next. Resolve remaining dependency risks and verify live Storage/Edge capture/restart recovery. Hosted Auth/magic-link/signing/deployment need secure configuration and explicit deployment approval.

## 2026-10-07 sequential beta work
- Built repeatable isolated GoTrue/PostgREST migration/transport/cloud UI harness; real user JWTs and fresh databases, no existing DB resets. All 9 migrations/362 assertions, 3 HTTP suites and 5 cloud-browser checks pass.
- Fixed cloud profile query against a nonexistent timestamp and local-mode transition flash. Cloud tests validate actual CRUD/renewal/preferences/inbox/logout readback; password sessions are test fixtures, not magic-link delivery evidence.
- Added explicit upload/text consent, account-token binding, bounded reads, private-filename omission and uncertain-capture fences. Document leases prevent duplicate-loser upload/deletion; durable explicit bounded recovery added with MIME/content validation. Retention messaging now says discard does not erase metadata/fields.
- Applied five Expo SDK 57-compatible patches; compatibility passes. Audit remains blocked at 29 findings. Final unit checks: 58 mobile, 203 domain, 27 Deno. Local browser: 13 passed. Xcode exists but no native simulator runtime/device; no claims of native delivery or deployment.

## Live review release — 12 November 2026

Imported the supplied archive into `apps/renewly`. The shared Expo notebook is deployed with Next static landing pages on Cloudflare. Added direct app entry, fresh/example onboarding choice, persistent Today/Capture/Review/Settings navigation, date-list priority over suggestions, app icons/home-screen metadata, accurate local-only copy, security headers/CSP, deep-link fallback and repeatable deployment scripts. Native EAS profiles and release requirements are documented in `docs/NATIVE_RELEASE.md`.

Verified: 203 domain tests, 58 mobile adapter tests, 27 Deno function tests, 3 Worker routing/security tests, 14 local notebook browser tests, 4 landing browser tests, and 2 assembled-deployment browser tests. Both desktop and phone live tests passed on the Cloudflare workers.dev endpoint, including save, reload of item detail, tab navigation and JSON download. TypeScript, ESLint, Next static build, Expo web export and Expo dependency compatibility checks passed. Initial missing-browser/runtime compatibility and deep-link redirect failures were resolved.

Dependencies: Next 16.4.6, Vitest 4.1.12, Zod 4.6.7 and compatible Expo SDK 57 patches. Zod record schema updated for v4 and mobile now declares its direct Zod dependency. Final npm audit: 9 moderate findings, zero high/critical; remaining findings are minimatch dependency chains in Expo fingerprinting and TypeScript ESLint tooling. Do not apply npm's suggested Expo downgrade.

Deployment version: `39c59811-226e-4f67-8570-845abf3e5bef`. Cloudflare reports the custom domain attached and enabled. Initial public DNS checks returned no record; requested-domain verification is pending propagation/setup. Working fallback: https://renewly.askakshay.workers.dev/app/. No hosted database migration, cloud account activation, native signing, push receipt verification, purchase or store submission occurred.


## Review v2 — 13 November 2026

Belivune-inspired redesign deployed as `ceb988ae-e4a5-40ab-9a52-a7bb849449de`. See `docs/REVIEW_V2.md` for changes, test evidence and the unresolved DNS record.
