# Household OS execution — 2026-10-06

Working branch: `feat/smart-household-os`. Worktree app root: `renewly/.worktrees/smart-household-os/renewly` relative to the original Renewly directory. The worktree contains the whole parent repository; run Renewly commands inside its nested `renewly/`, not the Alpha repository root.

## Completed and verified

- Household domain schemas: household, member, role/status, space, assignment, companion visibility, permission event.
- Fail-closed membership-aware visibility/management/assignment predicates.
- Household owners cannot read another adult's private item by role alone.
- Child sharing fails closed until guardian field-level policy exists; personal ownership is preserved.
- 203 domain tests passed, including 41 household tests, 4 sync tests, 26 Today/suggestion tests and existing date/money/property cases.
- Mobile, web and domain typecheck passed. `git diff --check` passed.
- Colorful Today dashboard: cream/coral/sky/mint/lilac surfaces, action/category filters, exact dates, real history counts and existing CRUD routes.
- Local Autopilot: missing-date, possible-duplicate and vehicle-checklist proposals with source links. Review opens an unsaved edit; explicit Save remains mandatory. Dismissal is session-only and disclosed. Cloud Autopilot disabled.
- Guided weekly reset: stable snapshot of actual local items, edit/source links, accurate review/skip counts, restart and deletion handling. No silent item changes or persisted completion claim.
- Short reduced-motion-aware section transitions, dark palette and 44-point touch targets. Native screen-reader/large-text/RTL QA remains unrun.
- 11 mobile browser tests passed via `MOBILE_TEST_PORT=18144 npx playwright test --config playwright.mobile.config.ts`; includes legacy renewal/capture, dashboard, Autopilot and weekly reset.
- Source lint and Expo web export passed. Updated synthetic screenshot reviewed at `docs/previews/mobile-notebook.png`.
- Shared household lifecycle: server-owned invitation tokens are hash-only, target-bound, rotatable, expiring and explicitly accepted; revocation invalidates access and records a reasoned audit event. Mobile member/assignment management is exposed only after an active non-child server permission check, with explicit loading/error/unavailable states.
- Sync foundation: cloud rows carry account-scoped metadata, explicit operation IDs and optimistic updated-at checks. Cloud reads are online-first with an account-scoped stale cache fallback; writes pause on stale state, surface conflicts, and never retry uncertain transport outcomes automatically.
- Vault ingestion foundation: server-owned raw document endpoint validates the four supported MIME types and 10 MiB limit, computes per-user SHA-256 dedupe keys, locks/fences deleting accounts, stores metadata under the user UUID, defaults to extract-and-delete, and returns review-only candidates. Text extraction uses the existing bounded adapter; PDF/image OCR returns unavailable honestly. Focused Deno endpoint/shared tests pass (19 total Deno tests) and the full local SQL suite passes 208 assertions.
- Email recovery foundation: server-only route creation/rotation/revocation stores hashes only; inbound reservations bind provider event, route version and payload hash, use bounded recovery leases, and produce idempotent `needs_review` candidates without persisting inbound text.
- Candidate inbox: cloud-only bounded pending list, account-scoped ephemeral review drafts, mandatory field/date confirmation, explicit discard and uncertain-write fencing. Atomic `confirm_extraction` inserts the item and finalizes the candidate together; retries return the original receipt, even after ordinary item deletion. Auth-issued JWT/PostgREST candidate transport now passes 9 steps, including isolation, rollback, quota and deletion fencing.
- Repeatable isolated backend harness applies all 9 migrations to a fresh database, runs 362 assertions across 8 SQL suites and 3 Auth/PostgREST transport suites, then 5 cloud-browser checks. Existing app DB is not reset/migrated. Disposable credentials/resources are scoped and removed; no service key goes into the mobile bundle/browser.
- Cloud browser checks verify explicit notebook opening, CRUD/annual renewal/history readback, mandatory ambiguous-date confirmation, discard, timezone preferences and logout/account separation. Auth sessions are real password-grant test fixtures seeded into tab storage: magic-link delivery/PKCE UI is not verified. Fixed missing profiles.updated_at query using actual preference fingerprint (pre-write check, not atomic CAS), and leaveCloud onboarding flash.
- Capture now requires explicit cloud-processing consent, bounds file reads, omits private filenames, pins account tokens and pauses uncertain submissions until fresh inbox review. Document reservation precedes upload, token-fenced 120-second leases prevent competing uploads/model calls, and expiry recovery is explicit with two recovery attempts maximum. MIME/content checks run before storage/quota. Discard retains fields/metadata; consent accurately discloses this. Live Storage/Edge upload and app-restart recovery remain gaps.
- Latest combined checks: 58 mobile unit tests, 203 domain tests, 27 mocked Deno tests and 13 local mobile-browser tests passed; typecheck, lint, cleared Expo export and whitespace checks passed. SDK-compatible patches applied: Expo 57.0.27, constants 57.0.21, linking 57.0.12, notifications 57.0.22, router 57.0.25. Expo compatibility passes; security audit still has 29 findings (18 high/11 moderate), not release-approved.

## Historical preparation (superseded by isolated runtime checks above)

- Migration `supabase/migrations/202610050005_households.sql`, invitation suite `supabase/tests/household_invitations.test.sql`, and disposable transport suite `supabase/tests/postgrest.integration.ts` (1 focused PostgREST transport test passed locally).
- Household SQL suites now contain 108 assertions in `households.test.sql` and `household_invitations.test.sql`.
- Nonrecursive RLS helpers, owner-only policy RPCs, opt-in companion item sharing, permission audit and revocation cleanup.
- Owner cannot unilaterally activate missing/invited/revoked members. Acceptance is token-bound to the invitee and requires explicit confirmation; active memberships in tests use disposable Auth users or trusted service fixtures.
- Worker reported Deno typecheck/lint and 12 mocked tests passed. These do not establish PostgreSQL enforcement.

## Blocked gate

Main-session checks on 2026-10-07: Supabase CLI 2.119.0 installed using Homebrew after owner approval. Colima 0.10.3 provides a local Docker daemon. With explicit nested `--workdir`, `supabase db reset` applied all seven migrations and `supabase test db` passed **208 tests** across household, invitation, Vault, inbound recovery, outbox and security suites. A repeatable real-PostgreSQL race harness previously passed **23 cases × 2 repeats**, including grant/revoke, selected-grant serialization, deferred owner constraints, account-erasure cleanup and cross-access denial. The PostgREST transport suite passed 1 focused test covering invitation lifecycle, item visibility and revocation. A live local Edge Function check created an Auth user, uploaded a private storage object, called `account-delete` with the user JWT, and verified the object list was empty and the Auth admin lookup returned 404. Local SQL, PostgREST household access, account-delete, Vault and inbound recovery gates are runtime-verified; production deployment remains unverified.

The local SQL gate is complete. Reproducible commands must use the explicit nested worktree path to avoid ancestor discovery selecting the parent Alpha project: `supabase db reset --workdir <renewly-worktree>/renewly` and `supabase test db --workdir <renewly-worktree>/renewly`. These are local disposable-db commands; production deployment remains separate.

## Not implemented

Guardian field-level policy, durable suggestion decisions, richer assignment/completion animations, on-device OCR/PDF parsing, retained-document viewer, real notification delivery and billing remain unimplemented. Today/Autopilot/weekly reset work for the local notebook; shared member/invitation/assignment flows, sync foundation, server-owned Vault ingestion, inbound email recovery and candidate inbox are implemented with bounded local verification, but this is not complete Household OS support. Production/cloud/provider/native-device verification remains outstanding. The inbox shows the newest 50 pending candidates and discloses truncation rather than claiming a complete paged inbox.

## Next action

Native QA requires a simulator runtime or physical device: Xcode is selected but `xcrun simctl list runtimes` and available devices are empty; adb/Maestro/EAS CLI are not on PATH. Beta EAS project ownership/signing is not configured. Choose/approve the native setup, then continue device accessibility/RTL, actual reminders and staging/provider setup. Also resolve remaining dependency risks and verify live Storage/Edge capture before enabling it in beta. Candidate/document migrations are tested only in disposable DBs; existing development/production databases remain unchanged. Preflight legacy confirmed candidates before migration. No deployment/commit occurred. The vector was healthy in current observation but Studio/pg-meta/analytics were unhealthy; ordinary startup recovery is unverified. Preserve existing work.
