# Renewly — complete source handoff and deployment backlog

Prepared 2026-10-07 (Asia/Jakarta). **Start here after extracting the ZIP.**

## Snapshot and scope

This archive contains the current Renewly working files, including uncommitted features, not merely the last Git commit. Source branch: `feat/smart-household-os`; inspected base commit: `2243cf4b7f1e30c01d87cb09ed39e2d51160793f`. No deployment or store submission has occurred. Public-release decision remains **No-Go**.

The top-level `Renewly/` folder is the npm workspace root. It is independent of the unrelated parent Alpha app. Git history, installed dependencies, build outputs, credentials, local service state and raw test artifacts are deliberately omitted. `ARCHIVE_MANIFEST.json` records included file hashes and exclusion policy.

Original project specifications are included under `docs/source/`, alongside updated architecture, implementation plans and launch documents. Older notes contain superseded statements/reset commands. When they conflict, prefer this handoff, `docs/superpowers/EXECUTION_STATUS.md`, `docs/VERIFICATION.md`, `BLOCKERS.md` and `RELEASE_CHECKLIST.md`. Do not treat this ZIP as a production-ready release.

## Source map

| Folder/files | Purpose |
|---|---|
| `apps/mobile/` | Expo/React Native app, screens, adapters, local/cloud store, configuration, unit tests and native smoke specification |
| `apps/web/` | Next public website and country checklists |
| `packages/domain/` | Pure date/money/recurrence/reminder/household/sync rules and tests |
| `supabase/migrations/` | All nine current SQL migrations, RLS, quotas, household/inbox and document leases |
| `supabase/functions/` | Extraction, document ingestion, account deletion, export, inbound email boundary and reminder sweep |
| `supabase/tests/` | SQL, Deno and real Auth/PostgREST transport suites |
| `scripts/` | Disposable local backend/migration verification harness |
| `tests/`, `playwright*.ts` | Local web/mobile and real-local-backend cloud browser checks |
| `package.json`, `package-lock.json` | Reproducible npm workspace dependencies |
| `docs/`, root Markdown | Specifications, original brief, verification, blockers, privacy/security and launch plans |

## Implemented, with bounded local evidence

- Persistent local notebook: onboarding, CRUD, renewal/history, themes, exports and nullable dates.
- Today, review-only Autopilot and guided weekly reset; explicit save required.
- Household invitation/rotation/acceptance/revocation, ownership/RLS and assignment boundaries. Child sharing remains fail-closed.
- Online-first cloud notebook with account-scoped cache, explicit stale/conflict/uncertain-write states. Not a complete offline mutation engine.
- Candidate inbox with mandatory source/date review, atomic confirm/discard and idempotent receipts.
- Optional cloud capture consent, bounded file reads, account-pinned requests and recovery pauses.
- Document MIME/content/hash checks, reservation-before-upload, token-fenced leases and explicit bounded expiry recovery. No automatic retry of uncertain writes.
- Server-owned normalized email routing/replay/recovery foundation. Not a configured email provider.

Discard removes review eligibility but retains candidate fields/metadata until account deletion. Successful ephemeral captures delete the uploaded original; interrupted uploads may require reconciliation. OCR/PDF parsing and a retained-document viewer are not implemented.

## Recorded checks before packaging

These are previous development-session results documented in `docs/VERIFICATION.md`; packaging verifies archive integrity, not all product tests again.

| Check | Recorded result |
|---|---|
| Domain / mobile unit / Deno tests | 203 / 58 / 27 passed |
| Local mobile-browser / real-local-backend cloud-browser checks | 13 / 5 passed |
| Fresh disposable database | 9 migrations, 362 assertions across 8 SQL suites passed |
| Auth/PostgREST transport | 3 suites passed, including 9 candidate steps and concurrent reservation tests |
| Typecheck, lint, cleared Expo web export | Passed |
| Expo SDK dependency compatibility | Passed after five SDK 57-compatible patches |
| Production dependency audit | **Not clean: 29 findings (18 high, 11 moderate)** |
| Native device, hosted staging, real push/email/purchase/OCR providers | **Unverified or unimplemented** |

Cloud browser tests use real password-grant sessions seeded as fixtures into tab storage. They do not verify magic-link email delivery or PKCE callback UI. Profile preference fingerprints are pre-write conflict checks, not atomic compare-and-swap. Local checks are not production receipts.

## Run after extraction

Use Node 22.13+ and npm; inspect `CLAUDE.md` before edits. From `Renewly/`:

```sh
npm ci
npm run typecheck
npm run lint
npm test
npm run test --workspace=@renewly/mobile
npm run web --workspace=@renewly/mobile
```

Expo prints the actual local preview URL; URLs/PIDs mentioned in older notes are machine/session-specific and are not a service included in the ZIP. `npm ci` may report unresolved vulnerabilities; do not use `npm audit fix --force` to hide them.

Cloud setup uses `EXPO_PUBLIC_SUPABASE_URL` and `EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY` in a local, uncommitted environment file. No actual credentials are included. Never put service-role, model, webhook or provider secrets in public Expo variables. Configure server credentials only through secure local/staging service configuration.

## Remaining work, in execution order

1. **Native environment and QA.** Approve/setup an iOS simulator runtime or physical test device; configure Android tooling/device separately. Xcode was installed but simulator runtime/device lists were empty; adb/Maestro/EAS were not on PATH. Run cold start, secure storage, offline/failure, account-switch, picker/export and accessibility checks (VoiceOver/TalkBack, 200% text, RTL, contrast, reduced motion). Simulator checks do not replace physical push evidence.
2. **Resolve security/dependency risks.** Review the 29 remaining findings in `docs/DEPENDENCY_AUDIT.md`, runtime/build-tool reachability and compatible fixes. Review licenses, untrusted source/link parsing and backend boundaries. No security risk acceptance has been given. Do not downgrade Expo/React Native or force an incompatible router major.
3. **Complete document transport/recovery verification.** Test actual Storage/Edge byte uploads, ownership, consent, size/MIME rejection, retention and physical deletion. Reconcile recorded abandoned upload paths. Test app-process restart and crash recovery; the client recovery fence is currently in memory. The cloud harness currently proxies Auth/PostgREST, not document Edge/Storage. Explicit expiry recovery may repeat provider work and consume another allowance.
4. **Real reminders.** Implement authenticated native push registration, provider gateway, preference/quiet-hour controls and trusted scheduler placement. Exercise accepted versus device-delivered/acted receipts, token expiry, denied/revoked permission, locked devices, renew-during-dispatch and ambiguous/duplicate outcomes. Preserve one logical digest per local day; never promise exactly-once external delivery.
5. **Separate staging deployment.** Founder supplies/approves a staging Supabase project, public Auth config and redirect allowlists. Review/preflight every migration, back up before changing an existing database, and reconcile legacy confirmed candidates without receipts. Verify magic-link/PKCE, two-user isolation, CRUD, capture/inbox, household revocation, deletion and rollback in staging. Existing development/production DBs have not received the new migrations in this work.
6. **Beta build/distribution.** Confirm founder-owned bundle/package IDs, Expo/EAS project linkage, signing and developer accounts. Produce installable internal builds, real screenshots/assets, privacy/support disclosures and an invite-only validation cohort. Hide/disable unsupported paid/email/OCR features. Obtain explicit approval before deployment, builds requiring external accounts, DNS changes or store distribution.
7. **OCR/PDF and retained-document support, if offered.** Prefer supported local parsing, keep inference/date ambiguity explicit and manual fallback honest. A retained viewer requires opt-in retention, private signed URLs and deletion tests. Do not claim encryption/residency/provider-training properties without implementation/contracts.
8. **Real email, if offered.** Choose provider/domain; approve DNS changes; verify native provider signatures before normalization, attachment/rate limits, replay protection, token provisioning/rotation and crash recovery. Current signed-JSON boundary alone is not a working inbox service.
9. **Billing, if offered.** Implement real purchase/restore, verified store products/prices, signed idempotent webhooks and server entitlements. Test downgrade and preserve existing reminders/export. Plus must remain unavailable until configured and verified; a free beta can exclude billing.
10. **Operations/legal/public launch.** Verify backup restore, monitoring/sweep health alerts, incident handling and rollback. Complete localization and household/device checks; keep guardian sharing disabled until field-level policy exists. Finalize operator/support identity, privacy/subprocessor/retention/store disclosures. Collect actual validation feedback; obtain written release approval and store acceptance. No fabricated testimonials, savings or delivery claims.

## First concrete next action

Open this extracted workspace, inspect the handoff/blockers, and approve native runtime/device setup. Continue local code/test work without resetting user databases. External account configuration and deployment require explicit authorization; request secrets through secure configuration surfaces, never chat.
