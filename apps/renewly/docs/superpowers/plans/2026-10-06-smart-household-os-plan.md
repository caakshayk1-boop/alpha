# Smart Household OS Implementation Plan

> **For agentic workers:** Implement this plan task-by-task with tests and review checkpoints.

**Goal:** Complete Renewly's remaining household, cloud, capture, notification, billing, and release-safety work without enabling unverified shared access.

**Architecture:** Keep the pure domain separate from Supabase adapters and Expo UI. Prove database behavior first through PostgREST and Edge Function integration tests, then expose shared capabilities behind a server-confirmed permission gate. Treat offline sync, OCR, notifications, and billing as explicit adapters with truthful unavailable states.

**Tech Stack:** TypeScript, Expo/React Native, Supabase Postgres/RLS/PostgREST, Deno Edge Functions, Vitest, Deno tests, pgTAP, Playwright.

---

### Task 1: Transport and account-erasure gate

**Files:** `supabase/tests/transport_test.ts`, `supabase/tests/endpoints_test.ts`, `supabase/functions/account-delete/index.ts`, `docs/superpowers/EXECUTION_STATUS.md`, `BLOCKERS.md`.

- [ ] Add disposable-user PostgREST tests covering cross-user select/update/delete, household membership, private item visibility, and revoked access.
- [ ] Add account-delete integration coverage proving storage is enumerated and purged before Auth deletion, retryable failure preserves Auth, and unrelated user storage/data survives.
- [ ] Run the local Supabase stack tests and record exact counts. Do not enable shared UI unless all checks pass.

### Task 2: Shared household domain and UI

**Files:** existing household domain/schema, cloud notebook adapter, new member/invitation/assignment UI modules, permission-gate tests.

- [ ] Add acceptance/token rotation and revocation flows with server-owned state and audit events.
- [ ] Add member and assignment persistence with explicit loading/error/unavailable states.
- [ ] Add guardian field-level visibility only for explicitly allowed fields; preserve private ownership by default.
- [ ] Enable UI only from a verified server permission gate and add browser tests.

### Task 3: Sync foundation

**Files:** `apps/mobile/src/data/`, cloud adapter, domain operation types, sync tests.

- [ ] Define operation IDs, version/updated-at conflict metadata, and an encrypted per-account cache boundary.
- [ ] Queue only explicit user mutations, reconcile server truth, and surface conflicts for review rather than silently overwriting.
- [ ] Keep local demo mode independent and truthful when cloud sync is unavailable.

### Task 4: Vault/OCR and email recovery

**Files:** capture adapters, extraction function/shared preprocessing, candidate inbox UI, tests.

- [ ] Validate MIME, size, content hash, ownership, replay, and retention choice before ingestion.
- [ ] Extract locally before remote models, dedupe before model calls, and always return a review candidate requiring explicit save.
- [ ] Add bounded email token rotation, attachment limits, crash recovery, and provider-signature verification.

### Task 5: Notifications and billing boundaries

**Files:** notification adapter/UI, registration endpoint, scheduler/outbox integration, purchase adapter/UI, webhook tests.

- [ ] Add push token registration, preference controls, quiet hours, receipt states, and duplicate/ambiguous delivery fencing.
- [ ] Add store/RevenueCat adapter seams and signed idempotent entitlement updates; keep Plus unavailable until configured.
- [ ] Test downgrade behavior, restore, webhook replay, and client attempts to self-grant.

### Task 6: Release QA and documentation

**Files:** translation catalogue, accessibility tests, QA docs, `BUILD_LOG.md`, `docs/VERIFICATION.md`, `RELEASE_CHECKLIST.md`.

- [ ] Run typecheck, lint, domain, SQL, Deno, export, web, browser, accessibility/RTL, and race suites.
- [ ] Update release evidence with local versus staging/device/provider status and remaining blockers.
- [ ] Stop short of deployment/store submission unless separately approved.
