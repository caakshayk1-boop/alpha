# Renewly — preview, continuation files, and launch plan

Updated 2026-10-07 (Asia/Jakarta). This is a portable handoff for any coding editor/agent that can open the existing repository. It is not a launch approval or deployment receipt.

## 1. Open the correct app folder

```text
/Users/akshaykumarkothari/Workspace/Apps/omnirush.ai/renewly/.worktrees/smart-household-os/renewly
```

Branch: `feat/smart-household-os`. Inspected HEAD: `2243cf4`. Important: the newest work is **uncommitted**, including source files and migrations. HEAD alone does not contain the current app. Open this exact folder in the other coding app; do not open the parent Alpha app, recreate the project, or discard existing changes.

## 2. App preview

- Local app: **http://localhost:18145**.
- Started the existing Expo app in local/demo configuration with dotenv loading disabled and a clean process environment. No cloud credentials were supplied.
- Verified: HTTP 200. The built-in browser opening timed out and produced no tab; this session does not claim a fresh visual/browser-flow pass.
- Existing synthetic UI screenshot: [mobile-notebook.png](../previews/mobile-notebook.png). This is an earlier screenshot, not a fresh capture of the running server.
- Preview process started as PID `36551`; verify the process identity before stopping it. Log is outside the repo at `/var/folders/d8/dpghb_bx3ms6cswhg0l7w2gh0000gn/T/omnirush/renewly-preview-18145.log`.
- This preview uses CI mode: Metro reload/watch is disabled. For interactive development, stop only this verified preview process, then run the foreground command below without CI.

From the app root:

```sh
env -i PATH="$PATH" HOME="$HOME" TMPDIR="$TMPDIR" EXPO_NO_DOTENV=1 EXPO_NO_TELEMETRY=1 BROWSER=none npm run web --workspace=@renewly/mobile -- --localhost --port 18145
```

On another machine, localhost points to that machine: open/copy the actual source folder and run the command there. A chat message or documentation ZIP is not the source app. Native testing requires a compatible Expo development build and actual devices; this web preview is not native verification.

### What to try in local mode

1. Complete onboarding and explicitly choose the local notebook.
2. Review Today and the action filters; add a synthetic renewal.
3. Open its detail screen, edit it, and exercise the existing renewal/history flow.
4. Paste text on Capture; review all fields before saving. Select an interpretation for ambiguous dates.
5. Review the local Autopilot suggestions and guided weekly reset; neither silently saves changes.
6. Open settings and theme/export controls. Cloud inbox/household features need a configured signed-in cloud notebook; unavailable integrations are not success states.

## 3. Continuation documents: read in this order

| File | Use |
|---|---|
| [CLAUDE.md](../../CLAUDE.md) | Repository rules and safety boundaries |
| This file | Latest session evidence, preview and next actions |
| [ARCHITECTURE.md](../../ARCHITECTURE.md), [DECISIONS.md](../../DECISIONS.md), [NOT_BUILDING.md](../../NOT_BUILDING.md) | Data contracts, date/money rules and scope |
| [2026-10-06 design](specs/2026-10-06-smart-household-os-design.md) | Current Household OS direction |
| [2026-10-06 implementation plan](plans/2026-10-06-smart-household-os-plan.md) | Ordered build gates |
| [EXECUTION_STATUS.md](EXECUTION_STATUS.md) | Earlier implementation history; some counts/status descriptions are stale |
| [BLOCKERS.md](../../BLOCKERS.md), [RELEASE_CHECKLIST.md](../../RELEASE_CHECKLIST.md) | Remaining product and external launch gates |
| [CLAUDE_CODE_BUILD_TO_LAUNCH.md](../../CLAUDE_CODE_BUILD_TO_LAUNCH.md), [CLAUDE_CODE_FINAL.md](../../CLAUDE_CODE_FINAL.md) | Detailed engineering/launch handoffs; usable in other agents, not just Claude |
| [LAUNCH_PACK_INDEX.md](../../LAUNCH_PACK_INDEX.md) | Index of existing product, deployment, pricing and growth documents |
| [docs/VERIFICATION.md](../VERIFICATION.md), [BUILD_LOG.md](../../BUILD_LOG.md) | Historical test/build records, not production receipts |

**Conflict warning:** older notes contain reset commands, pre-Household scope and older test totals. Do not run `supabase db reset` against the existing current DB. Prefer the disposable runner below. Local tests do not establish production readiness. The old `Renewly-Launch-Documentation-Pack.zip` is documentation-only and predates the newest changes; it is not a current source-code backup.

## 4. Source files needed to continue the app

Keep the full `apps/`, `packages/`, `supabase/`, `tests/`, `scripts/`, project configuration and lockfile. This map identifies the working entry points; do not rebuild from only these filenames.

| Area | Files/folders |
|---|---|
| Workspace/dependencies | `package.json`, `package-lock.json`, `eslint.config.mjs` |
| Mobile configuration | `apps/mobile/package.json`, `app.json`, `eas.json`, `tsconfig.json`, `vitest.config.ts` |
| Screen shell/onboarding | `apps/mobile/app/_layout.tsx`, `onboarding.tsx`, `auth.tsx` |
| Today/notebook | `apps/mobile/app/index.tsx`, `edit.tsx`, `item/[id].tsx`, `reset-week.tsx`, `settings.tsx` |
| Capture/review/inbox | `apps/mobile/app/capture.tsx`, `confirm.tsx`, `inbox.tsx` |
| Household | `apps/mobile/app/household.tsx`, `apps/mobile/src/ui/HouseholdAccessPanel.tsx` |
| UI and translations | `apps/mobile/src/ui/`, `apps/mobile/src/i18n/` |
| Local/cloud data | `apps/mobile/src/data/store.tsx`, `items.ts`, `preferences.ts`, `captureDraft.ts`, `cloudCache.ts`, `cloudStatus.ts` |
| Client adapters | `apps/mobile/src/adapters/auth.ts`, `notebook.ts`, `candidates.ts`, `vault.ts`, `household.ts`, `notifications.ts`, `export.ts` |
| Domain logic | `packages/domain/src/`, `packages/domain/test/`, `packages/domain/README.md` |
| Public website | `apps/web/` — separate from the mobile app |
| Database/security | `supabase/config.toml`, `supabase/migrations/`, `supabase/tests/`, `supabase/BACKEND.md` |
| Shared server boundary | `supabase/functions/_shared/backend.ts`, `http.ts`, `extract.ts`, `vault.ts`, `webhook.ts` |
| Edge Functions | `supabase/functions/document-ingest/`, `extraction/`, `inbound-webhook/`, `reminder-sweep/`, `account-delete/`, `export/` |
| Disposable DB/transport runner | `scripts/local-backend-check.ts`, `migration-preflight.ts`, `migration-preflight.test.ts` |
| Browser tests | `playwright.config.ts`, `playwright.mobile.config.ts`, `playwright.mobile-cloud.config.ts`, `tests/mobile/`, `tests/mobile-cloud/` |
| Mobile unit tests | `apps/mobile/test/`; the native `.maestro/smoke.yaml` referenced by older notes was not found in this worktree |

### New document-ingestion safety files

- `supabase/migrations/202610070008_document_ingest_leases.sql`
- `supabase/functions/document-ingest/index.ts`
- `supabase/functions/_shared/vault.ts` and the vault methods in `_shared/backend.ts`
- `supabase/tests/document_ingest_leases.test.sql`
- `supabase/tests/document_ingest_test.ts`
- `supabase/tests/document_ingest.integration.ts`
- Updated document assertions in `supabase/tests/vault_test.ts` and `endpoints_test.ts`

The server reserves before upload, serializes owner/hash work, uses unique attempt paths and 120-second token leases, commits candidate + immutable marker atomically, and preserves final confirmed/discarded decisions. Recovery requires explicit `x-document-recover: true` after lease expiry and is limited to two recoveries. Retention on the original document is authoritative. Uncertain upload outcomes are not blindly deleted/retried. MIME signatures/UTF-8 are checked before storage/quota. The success shape remains `document` / `extraction` / `deduplicated`.

## 5. Latest actual checks in this conversation

Run commands from the exact app root above. These are uncommitted-worktree checks, not a merged revision or production deployment.

| Command | Result |
|---|---|
| `npm run typecheck` | Passed for mobile, web and domain |
| `npm run lint` | Passed for existing source targets |
| `npm test` | 203 domain tests passed |
| `npm run test --workspace=@renewly/mobile` | 58 mobile unit tests passed, including 34 Vault adapter cases |
| `deno test --allow-env supabase/tests/*_test.ts` | 27 tests passed |
| `deno check supabase/functions/document-ingest/index.ts` | Passed |
| Targeted `deno lint` of document/shared backend/helpers and focused tests | Passed, seven files |
| `git diff --check` | Passed for the inspected tree |
| Disposable runner `--sql-only` | All nine migrations, eight SQL suites, 362 assertions passed; 46 focused ingestion assertions |
| Disposable runner with `supabase/tests/document_ingest.integration.ts` | One real Auth/PostgREST integration test passed, including 16 concurrent reservation callers and token supersession |
| `curl` health request to `http://localhost:18145` | HTTP 200 |
| Built-in browser open | Timed out; no tab was created |
| Fresh native build, physical-device QA, production storage/model/email/push/purchase receipts | Not run |
| Fresh full browser/cloud suite or production builds during this preview/handoff step | Not run; historical runs are documented separately |

Safe, reproducible backend commands (existing Deno, Docker and local Supabase containers required; no installs):

```sh
deno run --allow-read --allow-env --allow-run=docker,deno --allow-net scripts/local-backend-check.ts --sql-only
deno run --allow-read --allow-env --allow-run=docker,deno --allow-net scripts/local-backend-check.ts supabase/tests/document_ingest.integration.ts
```

The runner creates and removes its own disposable database/containers. It does not migrate/reset the existing current application DB. Do not run every integration file without the required loopback configuration and then count missing-config failures/skips as a pass.

## 6. Immediate next engineering steps

1. **Integrate and verify the newest complete capture flow.** Run the disposable candidate/document transport suites and authenticated cloud UI checks, including upload consent, account changes, no automatic retry, candidate inbox recovery, duplicate retention mismatch, confirm/discard and deletion. The runner supports `--cloud-ui`; its gateway currently proxies Auth/PostgREST, not the document Edge Function/Storage service. Inspect that coverage before claiming end-to-end cloud file upload. Real Storage HTTP/blob behavior remains a separate gate.
2. **Close the reminder-delivery gap.** Implement/test native token registration and a real push gateway with the existing durable outbox, permission handling, receipts and failure/ambiguous-outcome recovery. Verify locked-device behavior. Do not relabel the existing local snooze/history or notification permission adapter as scheduled delivery.
3. **Close Vault/OCR and cleanup gaps.** Add local text-PDF/image preprocessing where supported, or keep the explicit manual fallback. Build a retained-document viewer only with explicit retention consent. Reconcile bounded abandoned upload paths; record metadata and physical-blob deletion evidence. Explicit post-expiry recovery may repeat provider work; never promise exactly once.
4. **Verify household and sync boundaries on devices.** Test two users, invitation acceptance/revocation, sharing isolation, stale-cache/conflict/uncertain-write states. Guardian field-level policy is unfinished: keep child sharing fail-closed. Durable offline mutation and persisted suggestion decisions are not implemented.
5. **Finish supported paid/email features or exclude them explicitly from beta.** Billing needs real store products, purchase/restore/webhooks and server entitlement enforcement. Email needs provider/DNS/native signature verification beyond the signed normalized-JSON boundary. Do not market either as operational before receipts exist.

Suggested next verification command, after checking the runner's current source:

```sh
deno run --allow-read --allow-write --allow-env --allow-run=docker,deno,node --allow-net scripts/local-backend-check.ts --cloud-ui supabase/tests/candidates.integration.ts supabase/tests/document_ingest.integration.ts
```

This command is a **next step**, not a result claimed by this handoff. Keep browser reports content-free and private test data out of evidence files.

## 7. Launch-pending checklist

**Public launch decision: No-Go today.** Development preview and internal testing can continue.

| Gate | Pending work / acceptance evidence |
|---|---|
| Launch scope | Founder chooses first market, audience, platforms and a clear beta feature set. Unsupported features remain hidden/unavailable with truthful copy |
| Staging backend | Review the full diff and migration preflight; reconcile legacy confirmed candidates before applying new migrations. Configure real Auth redirect allowlists, RLS, private storage and service-only keys. Obtain two-user staging CRUD/capture/confirm/discard/deletion evidence |
| Reminders | Real scheduling/gateway, native registration, physical locked-device delivery, permission revocation, retry/duplicate fencing and accepted/delivered/acted receipts |
| Documents | Native picker/consent/read/upload flow, MIME/size rejection, lease/crash recovery, actual Storage/blob retention/deletion and honest OCR availability |
| Households | Real invitation/revocation/cross-user tests; exclude child sharing until guardian policy is complete |
| Native quality | Cold start, poor network/offline, auth callback, pickers, secure storage, export and account switch QA on iOS/Android. VoiceOver/TalkBack, contrast, reduced motion, RTL and 200% text. Restore/create the missing native smoke test referenced by older docs |
| Paid Plus (if offered) | Store products, real purchase/restore, webhook validation, entitlement lifecycle and downgrade behavior. Never self-grant paid access |
| Email import (if offered) | Provider setup, DNS, native webhook signatures, token rotation and production replay/recovery tests |
| Security/dependencies | Fresh dependency audit/reachability review and SDK-compatible remediation. Earlier audit findings are historical, not a clean current audit |
| Operations | Scheduler placement, health alerts, backups and restore drill, incident runbook, error/receipt monitoring and rollback procedure |
| Legal/privacy | Real operator/support contacts, privacy policy and consent copy, subprocessors/retention/region review, deletion limits and store privacy disclosures |
| Store setup | Founder-owned developer accounts; verify existing `app.renewly.mobile` identifiers, EAS project linkage, signing/provisioning, icons/splash, screenshots, metadata and review requirements |
| Distribution | Authorized staging/internal builds, TestFlight/Play internal testing, real validation cohort; fix feedback before approved store submission |
| Public release | Written go/no-go with evidence, production deployment approval, release monitoring and rollback readiness. No unverified testimonials, savings or delivery claims |

Related detailed documents:

- [FEATURE_BACKLOG.md](../launch/FEATURE_BACKLOG.md)
- [DEPLOYMENT_PLAYBOOK.md](../launch/DEPLOYMENT_PLAYBOOK.md)
- [MINIMUM_COST_LAUNCH.md](../launch/MINIMUM_COST_LAUNCH.md) — alternate architecture requires an explicit decision, not a silent replacement
- [COST_AND_PRICING.md](../launch/COST_AND_PRICING.md) — recheck external prices before purchases
- [VIRAL_GROWTH_PLAYBOOK.md](../launch/VIRAL_GROWTH_PLAYBOOK.md) — after reliability gates
- [SECURITY.md](../../SECURITY.md), [PRIVACY.md](../../PRIVACY.md), [APP_STORE_COPY.md](../../APP_STORE_COPY.md), [RUNBOOK_REMINDERS.md](../../RUNBOOK_REMINDERS.md)

## 8. Paste this into another coding app

```text
Continue the existing Renewly app in:
/Users/akshaykumarkothari/Workspace/Apps/omnirush.ai/renewly/.worktrees/smart-household-os/renewly

Read CLAUDE.md and docs/superpowers/CONTINUE_BUILDING.md first, then the
current 2026-10-06 Household OS design/plan, architecture and launch gates.
Inspect git status/diff: newest source is uncommitted on feat/smart-household-os.
Preserve all existing work and the unrelated parent Alpha app. Do not recreate
the project, reset/migrate the existing DB, install dependencies, commit, push,
deploy, change DNS, purchase services or submit to stores without authorization.

First verify the newest combined cloud capture/candidate flow with disposable
accounts and the isolated backend runner. Identify which checks cover actual
Edge Function/Storage upload rather than only Auth/PostgREST. Preserve the
document-ingest lease/token recovery boundary and current success shape.
Then close real reminder-delivery and native-device gates before launch claims.
Keep private credentials out of client code, docs, logs and archives. Report
exact changed files, real test results, remaining blockers and the next action.
```

This works as a neutral instruction for a repository-aware coding app. No app-specific accounts or integrations were changed. If transferring to another machine/service, include current source and the lockfile, but exclude `.env*`, credentials, private logs, user exports, DB dumps, authentication state, `node_modules`, and generated build/cache folders. Re-provision secrets separately in the destination's secure settings; never paste them into a chat.
