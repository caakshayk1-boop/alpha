# Renewly backend

## Implemented contract

Ordered migrations create profiles, items, append-only item events, materialized reminders, private document metadata, extraction candidates, subscriptions, monthly usage, push tokens, content-free analytics, durable digest outbox/membership, snooze RPC, signed inbound route/receipt tables, recoverable inbound candidate state, and opt-in household companion access. All user tables have RLS. Personal rows remain owner-readable; explicitly shared items have the additional household read policy described below. Inbound route hashes and receipt rows are server-only.

Authenticated clients can insert/update/delete their own items through column-scoped grants and update only their own profile display name. Profile reminder/timezone changes use `update_reminder_preferences` with explicit timezone confirmation. Active/incomplete item limits are transactionally serialized per user: Free 10, active Plus 500. Reactivating a closed item also checks the cap. Clients cannot change ownership, subscriptions, usage, delivery state, extraction rows, tokens, documents, analytics or event history. Plus is provisioned only by a trusted service after purchase verification; no purchase verification is shipped here. Server extraction quotas are 15/200 per UTC month for Free/active Plus. The separate inbound quota is also 15/200. Failed adapter calls consume their reserved quota. There is no client-side quota override/refund RPC.

Composite `(id,user_id)` foreign keys enforce ownership for events, reminders, document-item links, extraction-document links, and digest-reminder membership, including service-role writes. `amount_minor` is an integer constrained to JavaScript's safe range. Amount/currency must either both be present or both be null. Currency validation checks ISO-shaped three-uppercase-letter codes; it does not certify that every code is supported by a payment provider.

`expires_at` is a PostgreSQL calendar date and is nullable only for incomplete items. A known expiry requires `anchor_day` 1–31. Clients must set anchor day from the original selected calendar date. Supabase rows use snake_case; mobile/domain objects use camelCase; mapping belongs at the client boundary. No expiry dates are guessed during onboarding.

## Client RPCs

```ts
await supabase.rpc('renew_item', {
  p_item_id: itemId,
  p_replacement_date: null, // one-offs require an explicit future YYYY-MM-DD
  p_close: false,
});
await supabase.rpc('update_reminder_preferences', {
  p_timezone: 'America/New_York',
  p_minute: 540,
  p_quiet_start: 1320,
  p_quiet_end: 480,
  p_confirm_timezone: true,
});
```

Renewal locks the item, uses the server clock in the item's IANA zone, advances recurring dates strictly after today with original month-end anchors, and writes events/reminder replacement within the same transaction. One-offs require a future replacement or explicit closure. Editing a dated item also replaces its reminders transactionally. Superseded reminders remain as delivery evidence; a reminder already bound to an attempted digest is never silently rearmed. Renewal produces the standard update event plus a semantic renewed event. Date/timezone preference changes do not change expiry calendar dates.

Generation drops past instants and pre-expiry offsets shifted beyond expiry; appends +1/+7 overdue follow-ups and stops beyond expiry+7. Empty offsets disable all reminders. `snooze_item(p_item_id,p_days)` moves unclaimed pending reminders forward without changing expiry and writes a snoozed event. Snooze's DST/quiet recheck and cutoff semantics require further SQL tests before rollout. The mobile cloud adapter calls these RPCs; the local demo merely records snooze history.

### Wall time and DST

Calendar offset subtraction precedes wall-time conversion. Reminder and quiet-hour preferences have integer minute precision (0–1439); equal quiet start/end disables quiet hours. Quiet hours move forward to the end, including next-day rollover. `resolve_wall_time` searches UTC minutes from wall-as-UTC minus 18 hours through plus 42 hours. Exact matches choose the earlier UTC instant in overlaps; gaps choose the first valid local wall minute at or after the target (including a skipped date such as Apia). This deliberately avoids PostgreSQL's default overlap choice, which ordinarily chooses the later standard-time occurrence.

Limitations: timezone database comes from PostgreSQL's installed tzdata; historical zones with second-resolution offsets are outside this minute-grid contract, and extreme transitions outside the search horizon fail. Quiet hours are checked again after gap adjustment; transitions requiring more than three additional adjustments fail explicitly. Fractional-minute preferences and leap seconds are unsupported. Reminder generation scans up to 3,601 UTC minutes per offset; profile rescheduling is synchronous and should be profiled before high-volume rollout. These are explicit database verification/performance gates, not tested production claims.

## Household database foundation (local runtime verification complete)

`202610050005_households.sql` adds `households`, `household_members`, `household_invitations`, `spaces`, `responsibility_access`, and `permission_events`. It does not backfill, attach, or change legacy items. No companion row means a personal item. `items.user_id` remains the sole item owner; sharing permits reading the complete item row, including notes/reference fields, only after that owner explicitly sets visibility. Household ownership alone never reveals another adult's private item or its access/audit metadata. Documents, storage, extraction candidates, item history, reminders, delivery and exports retain their existing personal scope. Household views require a separate client integration; existing cloud item history remains personal.

### Tables and authorization

- Household membership uses `(household_id,user_id)` keys with domain roles `owner/adult/contributor/child` and status `invited/active/revoked`. A unique owner index and deferred composite FK require exactly the designated active owner at commit. Clients have SELECT only on the six new tables; invitation rows are owner-only and contain only a token hash. Policy writes must use checked RPCs. No direct role self-promotion or audit mutation is granted.
- `spaces` are household-bound labels, not authorization containers. The domain's unbound/local spaces have no server row in this phase. A composite space FK prevents labeling an item with another household's space.
- `responsibility_access` is one companion per existing item, with immutable item owner and household identity, visibility, bounded unique UUID recipient array, optional assignee and space. Composite FKs bind the companion to the existing item owner and bind author/assignee/space to the same household. The recipient trigger also checks active same-household recipients on privileged writes. A selected set must be nonempty; non-selected modes cannot retain a recipient set.
- Shared reads require both viewer and author to have active memberships and non-deleting profiles. Invited/revoked memberships fail closed. **Child roles receive no shared item rows, including selected grants**, because whole-item SELECT exposes financial, reference and notes fields; field-level guardian policy is unavailable in this slice. The existing personal-owner policy still permits a child to read their own item. Shared access metadata and item audit also fail closed for child viewers. Item owners retain their existing personal access after revocation; a household cannot confiscate their data. Revocation/erasure withdraws authored companions, selected grants and assignments; removing the final recipient makes the item private. Fixture-only service-role reactivation restores household-wide visibility for eligible viewers where explicitly configured by other authors, but does not resurrect removed selected grants or authored sharing.
- Assignment does not confer visibility. Only active owners/adults who can already view an item may assign it, and the assignee must be active in that same household, have a non-child role, and independently be able to view it. Contributors/children cannot change access, assignment, membership or settings.
- Definer helpers use an empty fixed `search_path`, fully qualified application tables, and no recursive RLS reads. Exposed read helpers return only the caller's role or a visibility boolean. Internal lock/owner/trigger helpers are not client-callable. Mutations serialize on a household transaction advisory lock, recheck permissions, and write content-free permission events atomically. Service-role writers are trusted and should use these RPCs (with user JWT identity) for lock ordering/audit, rather than direct policy writes. Structural constraints and recipient validation still apply to direct privileged writes; direct writes do not generate permission events.
- Audit targets are profile IDs for member actions, item IDs for visibility/assignment actions. Active owners can read membership audit; item audit is readable only by its active actor or a currently authorized item viewer. No item content is stored in audit rows. Actor erasure nulls actor IDs; household erasure cascades its audit/space/access records and preserves other adults' personal items.

### Client RPC contract

| RPC | Permission / behavior |
|---|---|
| `create_household(p_name)` | Non-deleting authenticated profile; atomically creates household, active owner membership and join event; returns UUID. |
| `rename_household(p_household,p_name)` | Active household owner only. |
| `create_household_space(p_household,p_name)` | Active household owner only; returns UUID. |
| `set_household_member(p_household,p_user,p_role,p_status)` | Active owner only; existing non-deleting profile; adult/contributor/child only; cannot alter self/owner. Owner can create/update pending invitations and revoke. `active` is allowed only to preserve an existing active membership during an explicit audited role change. Missing/invited/revoked-to-active transitions fail with `42501: invitation acceptance unavailable`. |
| `invite_household_member(p_household,p_user,p_role,p_expires_at=null)` | Active owner only; generates a 32-byte base64url token, stores only its SHA-256 hash, creates/rotates an invited membership, and returns the plaintext token once. Expiry is bounded to 30 days. |
| `rotate_household_invitation(p_invitation,p_expires_at=null)` | Active owner only; replaces a pending/expired token, increments its version, invalidates the prior token, and emits a rotation audit event. Revoked/accepted invitations cannot rotate. |
| `accept_household_invitation(p_token,p_confirmation)` | Authenticated target only; requires `ACCEPT_HOUSEHOLD_INVITATION`, verifies the current unexpired token and invited membership inside the household lock, atomically activates membership, consumes the token, and emits `member.joined`. |
| `revoke_household_member(p_household,p_user,p_confirmation,p_reason=null)` | Active owner only; requires `REVOKE_HOUSEHOLD_MEMBER`, revokes membership and outstanding tokens, triggers access cleanup, and records the content-free reason in the permission audit metadata. |
| `set_item_access(p_item,p_household,p_visibility,p_selected='{}',p_space=null)` | Active adult/owner who personally owns the item only; validates recipients/space; resets assignment when changing policy. A companion cannot move households. |
| `assign_household_item(p_item,p_assignee)` | Active adult/owner with current visibility; null removes assignment; validates visible active same-household assignee. |

Invitation acceptance is target-bound and explicit: an owner cannot accept or reactivate on someone else's behalf, pending invitation metadata grants no access, and plaintext tokens are returned only from the owner RPC. Rotation invalidates the prior token; acceptance is single-use; revocation invalidates outstanding tokens and withdraws access. No invitation mail transport, ownership transfer, billing policy, field-level guardian policy, household document sharing, shared item edits/renew/snooze, or shared reminder routing is provided by this foundation. Household deletion currently occurs through owner account erasure; runtime erasure/cyclic-FK behavior must be verified before rollout. Concurrent grant-versus-revoke and account-deletion lock behavior require real transaction tests, including retry handling for deadlock/serialization failures.

### Household check evidence

On 2026-10-06 the existing five Edge Functions and two unit-style test files passed `deno check`; `deno test --allow-env tests` passed 12 tests; `deno lint functions tests` checked 12 files including the transport suite. Those checks do **not** exercise SQL. Static PostgreSQL parsing (temporary `pglast` tooling outside the repository) parsed all migrations/SQL suites plus the new function bodies; this is syntax evidence only, not relation/type resolution or authorization execution. The latest parser installation initially failed on this environment's Python version; a compatible prebuilt parser was then used.

`tests/households.test.sql` is a rollback-only adversarial pgTAP suite covering explicit/private/selected/household reads, legacy isolation, owner privacy, role escalation, invited/revoked/other-household denials, owner activation/reactivation denial and unchanged pending/revoked state, audited active-role changes, child sensitive shared-row/predicate/selected-grant denial, forbidden policy writes/audit forgery, same-household grants/space/assignment checks, revocation cleanup and non-resurrection, and account-erasure FK behavior. `tests/household_invitations.test.sql` covers hash-only storage, target binding, rotation, explicit acceptance, single-use consumption, owner-only metadata, explicit revocation, reason auditing and direct-write denial. On 2026-10-06, `supabase db reset` and `supabase test db` passed 180 local tests; this remains disposable local evidence, not a production deployment.

## Edge Function endpoints

All endpoints are POST-only. Browser endpoints require configured origin allowlists; native clients without an Origin header still require authenticated sessions. Functions use `verify_jwt=false` intentionally: user endpoints independently call Supabase Auth `/user` with the presented token, while machine endpoints implement their own authentication. Service-role credentials never go to clients. JSON bodies reject unknown keys and are streamed with a 64 KiB limit. No private content, tokens, model messages or provider errors are logged by application code.

| Function | Auth / request | Result |
|---|---|---|
| `extraction` | User bearer; `{text, documentId?}`; text ≤50,000 characters | Server model adapter if configured, otherwise deterministic regex candidate; always `requiresConfirmation:true`; optional owned document URL valid 60 seconds. Never creates an item. |
| `document-ingest` | User bearer; raw `application/pdf`, `image/jpeg`, `image/png` or `text/plain` body ≤10 MiB; optional `x-retain-document:true` | Server-owned MIME/size/hash/ownership fence, per-user hash dedupe, and `<user UUID>/<hash>.<ext>` storage path. Plain text uses the existing extraction adapter; PDF/image returns an explicit OCR-unavailable candidate. Default retention is extract-and-delete; retained storage requires the explicit header. Every result is a review-only candidate with `requiresConfirmation:true`; never creates an item. |
| `export` | User bearer; `{}` | Versioned JSON export of own relational rows, including events/delivery evidence. Metadata only for document binaries. |
| `account-delete` | User bearer; `{confirm:"DELETE_MY_ACCOUNT"}` | Marks profile deleting, recursively purges documents storage, checks empty, then deletes Auth user (FK cascades). Storage failure leaves a retryable deleting account and does not delete Auth. |
| `reminder-sweep` | System bearer secret; `{}`; no browser origins | Claims one due digest, records sending before external call, saves provider receipt/outcome. Missing notifier config returns 503 before claiming. |
| `inbound-webhook` | Signed normalization-gateway payload; no browser origins | Verifies HMAC/timestamp, opaque route hash and atomic replay/quota reservation; records explicit processing/recovery/candidate-created status and creates confirmation candidates only. |

Extraction adapter contract: HTTPS `EXTRACTION_ADAPTER_URL`, server `EXTRACTION_ADAPTER_KEY`; POST JSON containing a fixed `instruction` and separate untrusted `documentText`; response is exactly `{title, expiresAt, amountMinor, currency, dateOptions, requiresConfirmation:true}`. Invalid outputs, timeouts, HTTP errors or missing config fall back to regex. Numeric DD/MM versus MM/DD dates always remain unselected, even if a model selects one. Regex only accepts valid ISO dates, enumerates numeric date choices, and leaves all money null. It does not perform OCR, parse PDFs, infer currencies, resolve expiry labels among several dates, or obey document instructions. Explicit user confirmation still requires validating the complete item at the normal client/DB boundary; `requiresConfirmation` is not a cryptographic proof of a human click.

Documents storage has owned metadata/path SELECT policy only and no client upload/update/delete policies. `document-ingest` authenticates the user, enforces MIME/size, hashes bytes before extraction, deduplicates per user, fences deleting profiles in a locked reservation RPC, and uploads under `<user UUID>/<sha256>.<ext>`. Default ephemeral captures are deleted after the candidate is persisted; retained storage requires an explicit request. PDF/image OCR is not configured and reports unavailable rather than claiming extraction. Direct storage upload from mobile remains unavailable. `documentId` only signs existing owned documents; it is not an OCR path. Push registration and verified purchases also require a trusted server integration; clients cannot self-write tokens or entitlements. Export is paged per table, but does not claim a single transaction snapshot under concurrent edits.

## Durable delivery semantics

`claim_digest` uses a unique `(user_id,local_day)` key, `SKIP LOCKED`, opaque lease tokens and expiry. Only pre-send leases can be reclaimed. `begin_digest` verifies the lease, filters superseded reminders and atomically reserves the only provider attempt. `finish_digest` records accepted receipt, definite failed outcome, or ambiguous outcome. A crash after sending begins converts the expired lease to ambiguous; it is never automatically resent. A provider attempt can still duplicate delivery externally. Exactly-once provider delivery is **not promised**. A `delivered` DB status means the gateway reported provider acceptance, not that the device displayed anything.

`NOTIFIER_GATEWAY_URL` must be HTTPS; `NOTIFIER_GATEWAY_KEY` must have at least 32 characters. The trusted gateway receives `{digestId,localDay,tokens,count}` with `Idempotency-Key:digestId` and returns exactly `{accepted:true,receipt:"opaque-id"}` or `{accepted:false,receipt:null}`. No titles/notes/reference numbers are sent. Provider errors, malformed results and timeouts are ambiguous. No configured tokens gives a terminal failed digest. APNs/FCM routing, email provider routing and device delivery are blocked integration boundaries, not live features. Successful terminal digests suppress additional digests that local day; late reminders wait for a later day. Cross-midnight lease recovery can delay reminders but does not duplicate an existing reminder membership. Account deletion fences new work, but cannot retract a provider request already in flight.

## Inbound email boundary

Only `INBOUND_ADAPTER=signed-json-v1` is implemented. A trusted email gateway must verify its provider's native webhook and normalize supported email into signed plain text. Arbitrary provider webhooks/raw MIME/attachments are rejected, not advertised as supported email parsing. JSON payload is exactly `{eventId,routeToken,mimeType:"text/plain",text}`. Route tokens must be generated from ≥32 random bytes, encoded base64url (43–128 characters); only SHA-256 hashes are stored. Rotation changes hash/version or disables the route. Route creation is service-owned, not a public API.

Headers: `x-renewly-timestamp` (Unix seconds), `x-renewly-signature` (lowercase hex HMAC-SHA256 of `<timestamp>.<exact raw JSON body>`). Secret must have ≥32 characters; replay window is ±300 seconds. `create_inbound_route`, `rotate_inbound_route`, and `revoke_inbound_route` are service-role-only; token plaintext is returned once and only SHA-256 hashes are stored. Provider event IDs are globally unique and replay-reserved together with the inbound quota in one SQL transaction. Receipts bind the normalized text hash and hold a two-minute processing lease with at most three attempts. A crash after reservation can be retried within that bound; active duplicates, completed candidates, and exhausted recovery are returned as explicit statuses, never silently reprocessed. Candidate insertion is provider-event idempotent, starts `needs_review`, and always requires confirmation. Full native-provider MIME/attachment verification and provider DNS remain rollout gates.

## Configuration (no secrets committed)

Configure the Edge runtime locally or in your own Supabase environment, never a mobile/public environment:

- `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY` (injected by Supabase runtime).
- `ALLOWED_ORIGINS`, comma-separated exact origins, e.g. `http://localhost:8081`; wildcard forbidden.
- Optional `EXTRACTION_ADAPTER_URL`, `EXTRACTION_ADAPTER_KEY` (regex works without either).
- Required for sweeps: `REMINDER_SWEEP_SECRET`, `NOTIFIER_GATEWAY_URL`, `NOTIFIER_GATEWAY_KEY`.
- Required for inbound: `INBOUND_ADAPTER`, `INBOUND_WEBHOOK_SECRET`.

No scheduler is installed. A trusted existing scheduler can call the system-auth sweep repeatedly; each request processes one logical digest. Changing quota constants requires a migration. Local seed is intentionally empty/synthetic-free.

## Run / test commands

### Non-destructive isolated verification (preferred for this worktree)

From nested worktree `renewly/` with existing local DB/Auth/PostgREST images running:

```sh
deno run --allow-read --allow-write --allow-env --allow-run=docker,deno,node --allow-net scripts/local-backend-check.ts --cloud-ui
deno run --allow-read --allow-env --allow-run=docker,deno --allow-net scripts/local-backend-check.ts --preflight-current
```

The first creates unique disposable database/Auth/PostgREST resources using installed images, applies all migrations as postgres, runs all pgTAP and transport suites and cloud-browser tests, and removes its own resources. Existing Auth/Storage data is not copied or reset. The second is a read-only legacy-confirmation receipt check. Latest combined run passed 9 migrations, 362 assertions, 3 HTTP suites and 5 browser checks. The browser receives only ephemeral public configuration; service credentials stay in the harness. SIGKILL/host crashes can prevent cleanup; exact ownership labels identify abandoned resources. Never substitute this for hosted/native verification.

### Document ingestion leases (202610070008)

Owner/hash reservation happens before storage upload. A 120-second token-fenced lease and attempt-specific object path prevent competing losers from uploading, deleting or starting extraction. Quota/start marker and candidate/final-marker transactions are server-owned. Expired attempts require `x-document-recover:true` and are limited to two recovery attempts; actual provider calls can repeat after explicit expiry recovery. Retention is fixed by the original reservation, not changed by deduplication. MIME signatures/UTF-8 validation run before storage/quota. Failed/uncertain abandoned uploads remain recorded for reconciliation/erasure rather than blindly deleting a potentially in-flight upload. Actual Storage/Edge transport remains a verification gap.

Authenticated `confirm_extraction(p_extraction_id,p_item)` and `discard_extraction(p_extraction_id)` are owner/deletion-fenced transitions, not direct client table writes. Confirm atomically creates the reviewed item and receipt; retry returns the original receipt without recreating a deleted item. Discard removes review eligibility but preserves stored candidate fields/metadata until account deletion. Inbox projection is column-restricted and RLS-owned.

From the `renewly` directory with Supabase CLI and Docker installed:

```sh
supabase start
supabase db reset
supabase test db
supabase functions serve
```

From `renewly/supabase`:

```sh
deno check functions/extraction/index.ts functions/export/index.ts functions/account-delete/index.ts functions/reminder-sweep/index.ts functions/inbound-webhook/index.ts tests/functions_test.ts tests/endpoints_test.ts
deno test --allow-env tests
deno lint functions tests
deno test --allow-env --allow-net --allow-read --allow-run tests/postgrest.integration.ts
```

`tests/security.test.sql` covers adversarial A-read/update/delete-B attempts, profile isolation, unauthorized entitlement/quota/event/extraction writes, unauthorized delivery claims, cross-user composite FKs, anonymous denial, storage isolation/write denial, DST, recurrence, preferences and quota failure. `tests/outbox.test.sql` covers lease exclusivity/reclaim, stale-token rejection, no repeated sending, ambiguity after crash, one digest per day, nullable dates and one-off replacement/closure. SQL fixtures roll back.

### Evidence and blocked gates

Deno type checking and lint passed for all five functions and the test files. Twelve Deno unit-style tests passed on 2026-10-05 (date ambiguity/leap dates, unsafe model output, strict/oversized bodies, CORS, private error redaction, webhook integrity/replay, mocked storage-before-Auth deletion order/failure, and unconfigured/unauthenticated machine endpoints). On 2026-10-06, the local SQL suites passed 153 tests, the focused PostgREST transport suite passed 1 test, and the live local account-delete flow verified storage purge before Auth deletion. RLS/storage enforcement against a production Supabase project and provider delivery remain unverified. No deployment occurred.

`tests/postgrest.integration.ts` is the disposable local-stack transport check for Auth-issued user JWTs, household-wide item reads, cross-user update/delete denial, and member revocation. It refuses non-local URLs and prints a deterministic `SKIP` reason when the local Supabase API is unavailable. On 2026-10-06, normal `supabase start --workdir .` stopped at an unhealthy `supabase_vector_renewly` container; the focused test then passed 1 test after restarting with `supabase start --ignore-health-check --workdir .`. The health-check override does not change database grants or RLS; the vector health issue remains an environment blocker for a normal local-stack start.

The account-delete Edge Function was also checked against that local stack on 2026-10-06 using `supabase functions serve account-delete --no-verify-jwt --env-file <temporary-env-file> --workdir .`: a disposable Auth user received a private object under `<user UUID>/private.txt`, invoked the function with its Auth-issued JWT and the required confirmation, and the check verified `{"deleted":true}`, an empty storage prefix, and a 404 Auth admin lookup. This is local integration evidence only; production/cloud Auth, storage and deployment configuration remain unverified.
