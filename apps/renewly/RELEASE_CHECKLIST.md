# Release gates

## Checked locally
- [x] Isolated workspace, unrelated Alpha files preserved.
- [x] Domain unit/property tests, strict TypeScript and source lint.
- [x] Static public-site production build.
- [x] Expo web export and browser local-flow smoke.
- [x] Deno function typecheck/lint and mocked endpoint tests.
- [x] Fresh isolated local DB: 9 migrations and 362 SQL assertions.
- [x] Local Auth-issued JWT/PostgREST household/candidate/document-lease suites; five real-backend cloud-browser checks.
- [x] Explicit cloud capture consent and bounded, account-bound uploads; SQL/mocked lease recovery checks. Live Storage/Edge and restart tests remain below.

## Required before launch — unverified
- [ ] Hosted staging migration/RLS/outbox checks (fresh local stack verified, not deployed).
- [ ] Hosted Auth/magic-link/cloud CRUD/extraction/deletion integration (local password-session CRUD/inbox verified).
- [ ] Native iOS/Android cold start/offline/reduced-motion/RTL/200% text.
- [ ] Physical locked-device push, inline actions, revoked permission, receipts and duplicate recovery.
- [ ] Scheduled sweep health alert and restore drill.
- [ ] Private document ingestion, OCR/PDF pipeline and retention/deletion tests. (Server ingestion/hash/dedupe/deleting-account fence and local retention SQL tests checked; OCR/PDF provider, device flow and production storage remain unverified.)
- [ ] Email routing/signatures/recovery and token rotation. (Server signed normalized-JSON routing/token recovery and local candidate UI checked; real provider/DNS remain unverified.)
- [ ] Real store purchase/restore/webhook/downgrade behavior.
- [ ] Localization catalogue completion and contrast/screen-reader audit.
- [ ] Dependency-advisory remediation/reachability review.
- [ ] Legal/operator/privacy/subprocessor disclosures and region contracts.
- [ ] App identities/assets/screenshots/EAS signing/store approval.
- [ ] Real validation cohort; no claimed testimonials or savings without evidence.

Production decision: **No-Go** until the above gates have evidence. This does not prevent local development use.

## Live review release — 12 November 2026

Imported the supplied archive into `apps/renewly`. The shared Expo notebook is deployed with Next static landing pages on Cloudflare. Added direct app entry, fresh/example onboarding choice, persistent Today/Capture/Review/Settings navigation, date-list priority over suggestions, app icons/home-screen metadata, accurate local-only copy, security headers/CSP, deep-link fallback and repeatable deployment scripts. Native EAS profiles and release requirements are documented in `docs/NATIVE_RELEASE.md`.

Verified: 203 domain tests, 58 mobile adapter tests, 27 Deno function tests, 3 Worker routing/security tests, 14 local notebook browser tests, 4 landing browser tests, and 2 assembled-deployment browser tests. Both desktop and phone live tests passed on the Cloudflare workers.dev endpoint, including save, reload of item detail, tab navigation and JSON download. TypeScript, ESLint, Next static build, Expo web export and Expo dependency compatibility checks passed. Initial missing-browser/runtime compatibility and deep-link redirect failures were resolved.

Dependencies: Next 16.4.6, Vitest 4.1.12, Zod 4.6.7 and compatible Expo SDK 57 patches. Zod record schema updated for v4 and mobile now declares its direct Zod dependency. Final npm audit: 9 moderate findings, zero high/critical; remaining findings are minimatch dependency chains in Expo fingerprinting and TypeScript ESLint tooling. Do not apply npm's suggested Expo downgrade.

Deployment version: `39c59811-226e-4f67-8570-845abf3e5bef`. Cloudflare reports the custom domain attached and enabled. Initial public DNS checks returned no record; requested-domain verification is pending propagation/setup. Working fallback: https://renewly.askakshay.workers.dev/app/. No hosted database migration, cloud account activation, native signing, push receipt verification, purchase or store submission occurred.


## Review v2 — 13 November 2026

Belivune-inspired redesign deployed as `ceb988ae-e4a5-40ab-9a52-a7bb849449de`. See `docs/REVIEW_V2.md` for changes, test evidence and the unresolved DNS record.
