# Verification — 2026-10-05

Evidence is from local commands, not deployments or production service receipts.

| Check | Result |
|---|---|
| `npm install` | Completed; locked workspace dependencies |
| `npm run typecheck` | All three workspaces passed |
| `npm run lint` | Domain/mobile/public-site source passed |
| `npm test` | **132 tests passed**, including four 1,000-run property tests |
| `npm run build:web` | Passed; 11 generated route entries including fallback and five country pages |
| `npm run test:e2e` | **4 passed** across desktop and 390px mobile viewport |
| `npm run build:mobile-web` | Expo Metro export passed |
| `npx playwright test --config playwright.mobile.config.ts` | **1 passed**: local add/renew, reload persistence, ambiguous capture/confirmation |
| `npx expo install --check` from apps/mobile | Dependencies up to date |
| `npm ls react-native-worklets react-native-reanimated` | Compatible SDK versions resolved after explicit root pins |
| Deno check of five Edge functions | Passed |
| `deno test --allow-env supabase/tests` | **12 passed**; mocked backend/provider boundaries |
| `deno lint supabase/functions supabase/tests` | Passed, 11 files |
| `npm audit --omit=dev` | **Not clean:** 30 findings (11 moderate, 19 high). No force downgrade applied |
| Supabase migrations / pgTAP RLS/outbox/snooze | **Not run**: CLI absent and Docker daemon unavailable |
| Native Maestro/device accessibility/auth/push/purchase/email/OCR | **Not run / integrations unfinished** |

Reviewed screenshots: `previews/landing-1440.png`, `previews/landing-390.png`, `previews/mobile-notebook.png`. These contain synthetic browser-test data. The marketing phone is explicitly illustrative, not an actual screenshot or live reminder.

## Failures found and resolved locally
- React type-package peer mismatch: constrained compatible minor versions instead of force installation.
- Optional Reanimated/Worklets peers pulled incompatible newest versions: pinned SDK versions at the workspace root and mobile package.
- Missing Screen children prop: supplied a visible not-found state.
- A property test exceeded the initial 5-second budget under concurrent builds: explicit timeout/seed, then all cases passed.
- Playwright matched a hidden prior navigation screen: switched to the visible exact detail-date assertion.
- Port 3100 was occupied: tests use their own 3107 server rather than stopping the unrelated process.
- Review found collapsed local dates in skipped-day zones and multiple source-date guessing: fixed with four regression tests.
- Review found server historical-reminder generation and closed-item quota reactivation gaps: source and SQL tests updated, **DB runtime proof remains pending**.

Cloud notebook/source checks are not staging integration evidence. The local browser test does not verify native files/camera, persistent offline cloud synchronization, real subscriptions or scheduled delivery.

## 2026-10-07 Vault foundation evidence

| Check | Result |
|---|---|
| `supabase db reset --workdir . && supabase test db --workdir .` | **208 pgTAP tests passed** across six suites, including Vault and inbound recovery suites |
| `deno check` for five existing functions plus `document-ingest` and focused tests | Passed |
| `deno test --allow-env supabase/tests` | **19 passed**; includes MIME/size/hash helpers, text-only extraction boundary, review-gated endpoint and honest image OCR-unavailable state |
| `deno lint supabase/functions supabase/tests` | Passed; 16 files checked |
| `npm run typecheck` / `npm run lint` / `npm test` | Passed; 203 domain tests |
| `npm run build:mobile-web` | Passed; Expo web export |
| Real OCR/PDF provider, native device capture, production storage and staging/cloud receipts | **Not run / unavailable**; PDF/image ingestion explicitly reports unavailable and never claims OCR |

## 2026-10-07 inbound recovery evidence

| Check | Result |
|---|---|
| `deno test --allow-env supabase/tests` | **19 passed**; includes provider-event idempotency, payload mismatch rejection and bounded recovery states |
| `supabase/tests/inbound_recovery.test.sql` | Included in the **208-test** local pgTAP run |
| Real email provider, DNS and native signature verification | **Not run / unavailable**; the supported boundary remains signed normalized JSON |

## 2026-10-07 candidate inbox evidence

Commands below run from the nested worktree `renewly/` app root. Earlier sections are historical evidence, not current production readiness.

| Check | Result |
|---|---|
| `npm run test --workspace=@renewly/mobile` | **23 passed**: strict candidate contracts, account switches, unresolved dates, uncertain writes, draft clearing and fresh/cache status |
| `npm test` | **203 domain tests passed** |
| `npm run typecheck` / `npm run lint` | Passed across existing workspaces/source |
| `deno test --allow-env supabase/tests` / `deno lint supabase/functions supabase/tests` | **19 passed**, 16 files linted; mocked boundaries |
| `npm run build:mobile-web` | Fresh Expo web export passed |
| `MOBILE_TEST_PORT=8144 npx playwright test --config playwright.mobile.config.ts` | **12 passed**: local inbox unavailable, mandatory ambiguous-date selection, saved readback and existing notebook/dashboard regressions |
| Worker: `supabase test db --db-url <disposable-local-db> supabase/tests/candidate_inbox.test.sql supabase/tests/inbound_recovery.test.sql` | **130 assertions passed**, including 108 candidate-inbox cases; all migrations applied to fresh disposable Postgres, existing app DB untouched |
| Worker: temporary multi-session concurrency harness | Competing confirmations returned one receipt/item/event; discard/deletion fencing passed. Harness is not committed/reproducible from the repo alone |
| `git diff --check` | Passed |
| New RPC JWT/PostgREST transport, live cloud inbox UI, native capture, OCR/PDF provider, production migration | **Not run** |

The first full browser run failed because an existing Autopilot test inspected zero suggestions before notebook hydration. Added an explicit hydrated-count wait and dismissal readback; the full rerun passed without removing the Free-cap checks. Fresh cloud reads had also been marked stale and cached reads online; the shared status mapping now has a regression test. The new migration assumes legacy confirmed candidates have valid receipts; reconcile any such rows before deployment. Docker reports vector healthy now, but ordinary startup recovery was not tested.

## 2026-10-07 beta gates: transport, cloud UI and capture recovery

Latest evidence supersedes earlier unrun statements for local transport/cloud UI only; hosted/native/provider evidence remains separate.

| Command / gate | Latest result |
|---|---|
| `deno run --allow-read --allow-write --allow-env --allow-run=docker,deno,node --allow-net scripts/local-backend-check.ts --cloud-ui` | **9 migrations, 362 SQL assertions, 3 HTTP integration tests (9 candidate steps) and 5 cloud-browser checks passed**. Fresh disposable GoTrue/PostgREST; normal app DB untouched; resources removed. |
| `deno test scripts/migration-preflight.test.ts` | **2 passed**; rejects incomplete/skipped/failed TAP and unsafe storage bootstrap |
| `npm run test --workspace=@renewly/mobile` / `npm test` | **58 mobile / 203 domain tests passed** |
| `deno test --allow-env supabase/tests` | **27 passed**; mocked document/account/provider boundaries |
| `npm run typecheck` / `npm run lint`; `deno lint supabase/functions supabase/tests scripts` | Passed |
| From `apps/mobile/`: `EXPO_NO_DOTENV=1 EXPO_NO_TELEMETRY=1 node ../../node_modules/expo/bin/cli export --clear --platform web` | Passed, new SDK-compatible bundle |
| From app root: `MOBILE_TEST_PORT=8145 npx playwright test --config playwright.mobile.config.ts` | **13 passed**, local notebook/inbox/capture-consent regressions |
| `npx expo install --check` from mobile; `npm ls --depth=0` | Passed after five compatible SDK 57 patches |
| `npm audit --omit=dev` | **Not clean: 29 findings (18 high/11 moderate)**, reduced from 30. No force fixes/risk acceptance. See `DEPENDENCY_AUDIT.md`. |
| `xcrun simctl list devices available` / `xcrun simctl list runtimes` | Empty. Xcode selected; native QA cannot run without runtime/device setup. adb/Maestro/EAS not on PATH. |

Cloud tests seed actual password-grant Auth sessions into tab storage; they do not test magic-link delivery or PKCE callback UI. They cover real backend CRUD/renewal/history readback, source/date-gated confirmation, discard, preference persistence and logout/account isolation. Found and fixed the missing `profiles.updated_at` projection and leaveCloud onboarding flash. Profile fingerprints are pre-write conflict checks, not atomic CAS.

Capture consent does not send bytes on selection, omits filenames, bounds reads and pins account tokens. Server leases reserve before upload; 16 concurrent HTTP reservation requests produced one owner token. Expiry recovery requires explicit consent and is bounded. Actual Storage/Edge byte transport, abandoned-upload reconciliation, native files and app-restart recovery remain unverified. Client recovery fence is in memory; server state is durable. Discard keeps extracted fields/metadata, now disclosed accurately.

One parallel combined check timed out in Docker bootstrap, and a concurrent root command timed out before Deno checks. Cleanup completed; privacy-safe activity inspection showed no blocking transaction, but did not establish a cause. Sequential complete reruns passed. One browser invocation initially used the mobile directory rather than app-root config; rerunning from app root passed all 13 tests. Neither failed invocation is counted as passing.

## Live review release — 12 November 2026

Imported the supplied archive into `apps/renewly`. The shared Expo notebook is deployed with Next static landing pages on Cloudflare. Added direct app entry, fresh/example onboarding choice, persistent Today/Capture/Review/Settings navigation, date-list priority over suggestions, app icons/home-screen metadata, accurate local-only copy, security headers/CSP, deep-link fallback and repeatable deployment scripts. Native EAS profiles and release requirements are documented in `docs/NATIVE_RELEASE.md`.

Verified: 203 domain tests, 58 mobile adapter tests, 27 Deno function tests, 3 Worker routing/security tests, 14 local notebook browser tests, 4 landing browser tests, and 2 assembled-deployment browser tests. Both desktop and phone live tests passed on the Cloudflare workers.dev endpoint, including save, reload of item detail, tab navigation and JSON download. TypeScript, ESLint, Next static build, Expo web export and Expo dependency compatibility checks passed. Initial missing-browser/runtime compatibility and deep-link redirect failures were resolved.

Dependencies: Next 16.4.6, Vitest 4.1.12, Zod 4.6.7 and compatible Expo SDK 57 patches. Zod record schema updated for v4 and mobile now declares its direct Zod dependency. Final npm audit: 9 moderate findings, zero high/critical; remaining findings are minimatch dependency chains in Expo fingerprinting and TypeScript ESLint tooling. Do not apply npm's suggested Expo downgrade.

Deployment version: `39c59811-226e-4f67-8570-845abf3e5bef`. Cloudflare reports the custom domain attached and enabled. Initial public DNS checks returned no record; requested-domain verification is pending propagation/setup. Working fallback: https://renewly.askakshay.workers.dev/app/. No hosted database migration, cloud account activation, native signing, push receipt verification, purchase or store submission occurred.


Custom-domain follow-up: Cloudflare Workers API confirmed the domain enabled with a certificate ID; reapplying the same binding with explicit zone ID succeeded without conflicts. Authoritative Cloudflare DNS still returns NXDOMAIN. Existing OAuth token returns 403 for DNS read access. Secure DNS-scoped credential request opened; custom-domain verification remains blocked until DNS access/configuration is resolved.

## Review v2 — 13 November 2026

Belivune-inspired redesign deployed as `ceb988ae-e4a5-40ab-9a52-a7bb849449de`. See `docs/REVIEW_V2.md` for changes, test evidence and the unresolved DNS record.
