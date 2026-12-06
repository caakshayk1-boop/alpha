# Renewly — Claude Code: finish, verify, and prepare launch

**Paste this file into Claude Code in the existing `renewly/` repository, or ask Claude to read it.** This is the launch orchestrator; `CLAUDE_CODE_FINAL.md` remains the detailed engineering handoff. Do not start a new app or overwrite existing source.

## Mission

Turn Renewly from a verified local MVP plus unverified service boundaries into a tested release candidate, then execute only owner-approved deployments. Be autonomous for safe local work; explicit external authorization is still required.

North Star: **Stop people losing money to dates they forgot.**

The app is one object, an item, across insurance/identity/vehicle/subscription/warranty/service/property deadlines. The user confirms every capture. Code—not AI—owns arithmetic, scheduling, money, urgency, quotas and entitlements. Keep useful retention; no compulsive engagement design.

## Current truth — do not erase this distinction

Local evidence on 2026-10-05: 132 domain tests including 4,000 generated cases; 12 mocked Deno endpoint/contract tests; 5 browser checks; TypeScript/lint/build/Expo export passed. Database SQL migrations/RLS/outbox were not run. Native devices, production Auth/storage, actual push, real email, OCR/PDF and purchases were not verified or completed. Audit reported 30 advisories. New passes require fresh evidence, not copied old results.

## Read and maintain

1. ARCHITECTURE.md, DECISIONS.md, NOT_BUILDING.md, CLAUDE.md.
2. CLAUDE_CODE_FINAL.md, BLOCKERS.md, docs/VERIFICATION.md.
3. docs/launch/FEATURE_BACKLOG.md — ordered IDs/acceptance.
4. docs/launch/DEPLOYMENT_PLAYBOOK.md — actual account and environment sequence.
5. docs/launch/COST_AND_PRICING.md — verified vendor baselines versus estimates.
6. docs/RENEWLY_BLUE_BOOK_V2.md — launch/growth strategy, not authority to invent facts or override safety.

Follow current official documentation and installed version guides. Preserve the parent Alpha app if this remains a nested workspace. Private memory/secrets are never copied into project documentation.

## Execution policy

- Inspect repository status, versions, actual connection readiness and source before edits.
- Implement remaining slices continuously, tests first for high-risk logic; review each integrated diff.
- Do not ask about cosmetic details already approved. Ask once when missing operator/market/budget/provider choices materially change architecture or legal scope.
- Do not execute paid upgrades, production writes/migrations, DNS, remote signing, store submissions or public communications without specific approval.
- Do not invent provider/account readiness, purchases, receipts, deployed URLs, user counts, viral performance or savings.
- Never force dependency upgrades/downgrades to hide security results.
- If credential-blocked, finish tests/adapters/local fixtures, document exact blocked action, continue unblocked tasks. A placeholder adapter is not completed application functionality.
- If uncertain external send/write times out, inspect receipts/readback before retrying. Recurrence and payment actions need operation IDs.

## Chosen release strategy

Default recommendation: **Release A — free manual reminder beta**, one market/segment. Completion requires all relevant P0 gates, real delivery, data isolation, offline list, deletion/restore and truthful listing. Keep unfinished capture/billing flags off and hide marketing claims.

**Release B — paid Plus capture launch** adds P1 capture, documents, email inbox, purchase/restore and server entitlements after beta reliability. Do not sell the advertised Plus package until those flows genuinely work.

The founder may explicitly choose full Release B before any public launch; record this choice and its extra time/cost. A tentative market in the Blue Book is not permission to open worldwide territories.

## Phase 0 — measured baseline and decision record

Read the above docs; inspect migrations and API mapping. Run existing tests. Create `docs/launch/EXECUTION_LOG.md` listing feature IDs, owner, status, actual evidence, blockers. Record selected release/market/region. Capture dependency/security findings and native/SQL gaps without calling mocks staging tests.

Known immediate audit issues to verify:
- Auth allowlist currently uses `renewly://auth/callback`; client generates `/auth`. Align and test exact callback handling.
- Sweep currently processes one digest per request. A 15-minute single-call cadence is insufficient for morning cohorts. Add measured bounded batch throughput before scheduling.
- Cloud data is memory-only; local demo persistence is not an offline cloud cache.
- Manual preferences UI does not yet expose all server digest/quiet-hour settings.
- Current Plus cap 500 and separate channel capture quotas require honest packaging.
- Document DB backup and provider acceptance are not document backup/device delivery.

## Phase 1 — P0 data and correctness

Implement/test P0-01 through P0-05, P0-09, P0-12 and P0-13. Run local Supabase reset/tests against disposable data. Add two-account ownership attacks and schema parity fixtures.

Build mutation idempotency: unique user/operation ID, validated request hash, transactionally recorded response, replay-safe recurrence. Offline cache must be encrypted/account-keyed, bounded and cleared on sign-out; start with offline reads, then add mutation conflict/outbox design if needed. Never silently resolve conflicts that change dates.

Add snooze cutoff/quiet-hour/DST tests. Clarify expired versus dismissed semantics and count active/incomplete items consistently on insert/reactivation. Reduce SQL recurrence cost safely; retain anchors and bounds.

## Phase 2 — P0 reminders/device utility

Implement push registration/gateway, batching/scheduler health, notification actions/privacy, time-travel harness and feature flags. Add confirmed timezone-travel prompt, reminders/quiet-hours/digest UI. Use one durable logical daily digest and late-arrival rules, not both local and server notifications doubling the same reminder.

Verify physical devices: 30/7/1/today/+1/+7 windows via fake clock; +7 hard stop; multi-currency digest; revoked permissions; multiple devices; lost ticket/receipt; token refresh; stale send after renewal; action retry; timezone travel; quiet midnight shifts. Default privacy should avoid policy references on lock screens without opt-in.

Make the app list-first. Native date picking and manual entry speed matter more than decorative animation. Complete i18n/tokens/accessibility and native offline cold-start gates.

## Phase 3 — staging and manual-reminder beta gate

After owner provides accounts/approval, deploy staging per playbook, with private secrets and disposable users. Record project/build IDs, approved migration list, test receipts and auth redirects. Real DB and push evidence are required. Add support/report-a-wrong-date flow and minimal first-party event ingestion.

Prepare truthful free beta landing/store copy. A live waitlist requires an actual backend with consent, rate limits and success/failure states. Do not change a static button label to imply collection.

Run backup restore and deletion across objects/Auth/relational rows. Assess audit advisories by reachability, remediate and record any reviewed residual risk. If date correctness, cross-user isolation or scheduler health fails, beta is No-Go.

## Phase 4 — P1 capture

Implement OCR/text-PDF first, then safe storage/viewer, preprocessing/dedupe and provider-specific extraction. Candidate source facts and field uncertainty stay separate from confirmed item facts. Multiple numeric/ISO dates require explicit selection; duration is not inferred expiry; plain model confidence is not permission to save.

Add upload/job limits, temp file cleanup, opt-in retained docs, cost/quality counters, server quotas and outage fallback. Send only necessary source text, never a whole mailbox. Capture invoice/policy references are private data; no raw-content logs. Stream/body/MIME/size checks apply before model calls.

Add durable inbound provider processing, normalized signed payloads, token provision/rotate, confirmation inbox, failure recovery and manual-entry escape. Distinguish candidate-created from item-confirmed events.

## Phase 5 — P1 paid product

Implement store-compliant purchases, paywall at demonstrated need, RevenueCat identity mapping, real restore, signed idempotent event processing and downgrade preservation. Entitlements are server-owned. Use store-localized product prices, reviewed quota/cap copy and privacy notices. Verify sandbox failure/refund/grace/replay cases. Do not ship fake mock-purchase completion as a paid product.

## Phase 6 — release hardening and owner review

Run all quality commands from CLAUDE_CODE_FINAL.md plus database/native/provider suites. Build a release report by feature ID, not “80% done.” Mark unrun tests unrun. Complete legal/privacy/subprocessor/retention contacts with owner-reviewed facts.

Prepare production migration/backup plan, EAS environment/build IDs, listing/screenshots, account deletion request URL, metadata and staged launch instructions. Recheck current Apple/Google policy, personal-account testing, prices and hosting terms.

Stop for **release authorization**, even if local work was autonomous. A general “build the app” instruction is not blanket approval to buy accounts, publish sensitive data or roll out worldwide.

## Phase 7 — approved launch and learning

Execute approved production steps in the playbook. Verify production smoke with disposable records, monitored actual delivery, restore/delete and correct store products. Capture approved receipt/build references without secrets. Roll out to a small cohort, monitor and halt on correctness/privacy failures.

Growth uses public checklist sharing and genuine value. No automated unsolicited outreach or fake ratings. Start organic experiments in docs/launch/VIRAL_GROWTH_PLAYBOOK.md. Paid spend requires a measured contribution/CAC decision and founder budget approval.

## Optional feature gate

P2 ideas—CSV import, notice deadlines, widgets, blank checklist sharing, private outcome summaries—must be individually approved after core metrics. V2 household sharing needs its own permission spec. Do not add every idea because this file mentions it.

## Required final output

Update execution log, BLOCKERS.md, verification and release checklist. Return changed paths, actual passed/failed/unrun gates, local and staging start instructions, production receipts if performed, spend incurred only with evidence, remaining code vs account blockers, rollout/rollback state and one next action. Never announce launch from a successful build alone.
