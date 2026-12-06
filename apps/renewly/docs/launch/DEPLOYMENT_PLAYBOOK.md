# Renewly — end-to-end deployment playbook

Planning/runbook only, 2026-10-05. **No deployment is performed by creating this document.** Production is currently No-Go. Prerequisites and gates are in FEATURE_BACKLOG.md and RELEASE_CHECKLIST.md.

## 1. The actual mechanism

1. Client confirms a manual or captured candidate; it validates the shared schema.
2. Authenticated write reaches Supabase RLS. Database ownership/limits are authoritative.
3. The transaction writes item history and materialized UTC reminder rows from calendar dates, item timezone and preferences.
4. A protected backend scheduler invokes a bounded dispatcher. The dispatcher claims due digests with leases and a user/local-day uniqueness key.
5. Provider gateway accepts a push; tickets and receipts are persisted. Acceptance, device observation, open and action are distinct states.
6. A notification action calls an authenticated idempotent RPC. Mark renewed advances exactly once; old pending rows are superseded and future rows regenerated.
7. Capture follows separate job states: uploaded/received → parsed → candidate → needs user confirmation → saved or discarded. No AI result inserts active items directly.
8. Store/RevenueCat purchase events reach a verified server webhook. Server updates entitlements. Client never grants itself Plus.

The current backend uses a generic notifier/model gateway and signed normalized-text email input, not turnkey providers. Implement actual transports before enabling their flags. Current notifier only sends token/count data; a secure data contract is needed for specific-item digest copy and actions, respecting lock-screen privacy.

## 2. Owner decisions before remote changes

Record in a private deployment worksheet: operator legal identity/contact, first country/segment, public domain, hosting DB region, Apple/Google account type, app identifiers, approved spend cap, supported languages, provider retention terms, support inbox and incident owner.

Never commit private worksheet values/secrets. Repository docs may contain harmless project references, schema and redacted readiness summaries. Confirm permission for paid upgrades, remote migrations, DNS, signing and store submission separately.

## 3. Repository and CI

Use `renewly/` as the repository root if extracting from this workspace. Initialize/push Git only with owner authorization. Do not accidentally commit the parent Alpha app, node_modules, inbox attachments, user records, private `.env` files or build caches. The original project Bible copies in docs/source are intentional user-provided project documents; review sharing rights before making the repository public.

Pin working Node/npm/CLI versions and lockfile; `npm ci` in CI. Use private repo/protected release branch. CI gates:

```sh
# From renewly/
npm ci
npm run typecheck
npm run lint
npm test
npm run build:web
npm run build:mobile-web
npm run test:e2e
npx playwright test --config playwright.mobile.config.ts
deno test --allow-env supabase/tests
deno lint supabase/functions supabase/tests
npm audit --omit=dev
```

Add database integration job on an isolated ephemeral Supabase stack and native smoke on release candidates. Store only synthetic test artifacts. Audit failure requires review/remediation, not `--force` downgrade or pretending test success implies security.

## 4. Local backend proof first

Install official Supabase CLI and run Docker. These commands are for a **disposable local** database:

```sh
supabase start
supabase db reset
supabase test db
supabase functions serve --env-file supabase/.env.local
```

Copy the server `.env.example` to a private ignored `.env.local`. Use the local runtime values securely. Deno tests are mocks; pgTAP + actual Auth/storage tests are separately mandatory.

Fix auth redirect mismatch before testing: config currently allows `renewly://auth/callback`, while client asks Linking for `/auth`. Choose one exact route, update app callback parser/config/docs together, and test actual generated URL on iOS/Android and same-tab web. Do not add broad wildcard production redirects to bypass this problem.

Test two users, their items/documents, account deletion and server entitlement denials. Run non-production clock-driven reminder tests for spring/fall DST, date line, +14/-11 zones, quiet rollover, +7 cutoff and duplicate send/action attempts. Measure synchronous SQL timezone-resolution performance before larger datasets.

## 5. Staging Supabase

Create a founder-owned project in the reviewed region. Enable admin MFA. Review project billing/spend limits. Store its reference securely, then run after approval:

```sh
supabase login
supabase link --project-ref YOUR_STAGING_PROJECT_REF
supabase db push --dry-run
supabase db push
supabase functions deploy extraction
supabase functions deploy export
supabase functions deploy account-delete
supabase functions deploy reminder-sweep
supabase functions deploy inbound-webhook
```

`YOUR_STAGING_PROJECT_REF` is a placeholder, not a configured account. Review pending migrations before every push. Use current CLI docs/help if flags changed. Do not `db reset` a linked production database.

Set secrets in project secret management, not inline command histories/screenshots:
- User endpoints: service role provided by server runtime; exact ALLOWED_ORIGINS.
- Extraction: optional HTTPS adapter URL/key; otherwise regex fallback.
- Sweep: machine secret + verified notifier gateway URL/key.
- Inbound: selected adapter + webhook verification secret.

`verify_jwt=false` in config does **not** mean public writes: user endpoints independently validate Auth `/user`; machine endpoints check their own credentials. Reconfirm this in live negative tests before exposing URLs.

Add production-grade Auth SMTP sender/domain and rate limits. Create private documents bucket through migrations, not an ad hoc public bucket. No anonymous uploads.

## 6. Scheduler and delivery deployment

This is a server application workload, not a request to create a personal recurring Automation. Do not create local OS cron, launchd, or Desktop-dependent reminders. Remote scheduler changes require approval.

Supabase documents hosted pg_cron + pg_net + Vault for Edge scheduling: https://supabase.com/docs/guides/functions/schedule-functions. A protected managed job can invoke the dispatcher. The machine secret belongs in Vault/secret manager; do not reuse a public client key as system authorization.

**Do not merely schedule the current one-digest worker every 15 minutes.** Implement bounded batching/fan-out, an invocation timeout/maximum batch, leases and a measured backlog drain target first. A worker may overlap safely only if database claims/action IDs fence duplicates. Load-test a realistic 08:00 cohort. Configure sweep-heartbeat and oldest-due-age alerts; provider outages must be visible.

One digest per local day is a user-facing product policy. Multiple devices may display the same logical digest; delivery should not be counted as multiple distinct renewals. Test token refresh, revoked permission and a deliberately lost provider response. Ambiguous transport outcomes need receipt reconciliation, not unconditional replay.

## 7. Native Expo/EAS environments

From `apps/mobile/`, after installing a reviewed/pinned EAS CLI:

```sh
eas login
eas init
eas build:configure
eas build --profile development --platform ios
eas build --profile development --platform android
```

These create/use remote projects/build resources and must be approved. Confirm the founder owns `app.renewly.mobile` or change to authorized unique identifiers **before** enrolling/signing. Add final icon/splash/privacy assets, projectId, runtime version/channel policy and consistent scheme/universal-link behavior.

Separate development, preview/staging and production configuration. Client may contain only public Supabase URL/publishable key and public RevenueCat SDK keys; service role, model key, webhook secret and sweep secret stay server-side. EXPO_PUBLIC variables are bundled and inspectable. A “secret” EAS visibility label does not turn client-consumed data into private runtime storage.

Use development builds for native integrations, not browser success or Expo Go as proof. Check microphone permission stays absent; camera/photos/files permissions have accurate purpose strings. Run Maestro + manual screen-reader/RTL/large-text tests. Never test future-date correctness by waiting a month—use the time-travel harness.

## 8. Purchases and email/capture gates

Create store product IDs under a single Plus entitlement; configure RevenueCat identity mapping and restore rules. Test signed-webhook replay/out-of-order events, purchase cancellation, renewal, refund, billing retry/grace and downgrade. Fees/taxes/prices come from stores. No web checkout shortcut for in-app digital unlocks unless separately reviewed for current storefront rules.

For inbound email, choose a provider supporting receiving—not just outbound SMTP. Set separate auth-mail and inbound subdomains; apply provider-specific MX/SPF/DKIM/DMARC records after approval. Verify the provider's raw webhook signature before normalizing text/attachments. Anti-replay, 10MB caps, MIME sniffing, malware handling and deletion policies are application work.

Verify OCR/PDF fixtures, source confidence, durations versus expiry, duplicate hashes, adapter outage and quota limits. “Extract and delete” means objects/temp files/job payloads obey documented retention, not merely hiding the file in UI.

## 9. Public landing deployment

The current site is static export, with no working waitlist backend. Default commercial Vercel path:
- Connect the authorized repo.
- Project Root Directory `apps/web` **when renewly is the repo root**; if retaining the parent repo structure, use `renewly/apps/web`.
- Framework Next.js; enable required outside-root workspace access for `packages/domain` and use the workspace lockfile.
- Verify `@renewly/domain` resolves in the preview build; do not deploy node_modules from the local machine.
- Preview first; review HTTPS/security headers, country links, robots/canonical/sitemap/social metadata and accessibility.
- Add domain/DNS only after owner approval. Do not publish unsupported savings/testimonials/residency claims.

Cheaper alternative: `npm run build:web` exports `apps/web/out`, which a commercial-permitted static host can serve. Reimplement equivalent headers/routing on that host; `vercel.json` is not universally applied. Quote its actual cost separately.

If a real waitlist is added, implement API/server collection outside pure static pages, consent + rate limits + verified success states, unsubscribe and deletion. A link/button in static HTML is not signup evidence.

## 10. Store review and beta distribution

Once staging/device gates pass:

```sh
# From apps/mobile/; production account and build approval required
eas build --profile production --platform ios
eas build --profile production --platform android
eas submit --platform ios
eas submit --platform android
```

Select explicit build IDs/environment and testing track; do not blindly submit “latest” if it could be staging. EAS Submit uploads binaries; it does not prove approval or fill all metadata/screenshots. Apple builds reach App Store Connect/TestFlight, then require separate App Review and release control. Android track/release status must be reviewed before submission.

New Google personal accounts created after 2023-11-13 currently require **12 continuously opted-in closed testers for 14 days**, then production-access application. This is a minimum opt-in rule, not a substitute for real tester engagement. Source: https://support.google.com/googleplay/android-developer/answer/14151465. Recheck in the account; organizations/account situations differ.

Prepare: actual support/privacy URLs, account deletion in-app and required external deletion-request route for Play policy, Data Safety/privacy labels, content rating, permissions, subscription disclosures/restore, export-compliance answers and working reviewer access. Do not place reviewer secrets in repository docs. Legal/operator review precedes public metadata.

## 11. Production cutover, gradual launch, rollback

Use separate production project/keys and approved migration artifact. Rehearse backup + restore first. Deploy backend and compatible client; enable flags one at a time. Smoke: sign in, add, receive real controlled reminder, renew once, export, delete disposable account. Record build/commit IDs and receipts.

Open 20–50 testers → 100 users in one market → broader territory availability only after cohort reliability/cost signals. Use staged release where supported; account for new-app store rollout constraints rather than assuming update controls apply identically.

Rollback plan:
- Bad capture → disable capture; manual entry and reminders stay operational.
- Bad billing → disable new purchases; preserve verified entitlements and user data.
- Wrong scheduling → pause affected dispatch safely, reconcile pending/claimed rows, fix with forward migration; do not replay all dates.
- Client regression → halt rollout/restore compatible bundle only if runtime/native fingerprint supports it. Native changes need a new signed binary; OTA is not a universal undo.
- Never roll back DB by deleting users or dropping history. Restore backups to scratch first; incident owner approves remediation.

## 12. Definition of launched

Store listing/production URL + approved version + actual auth/data isolation + real delivery evidence + monitored scheduler + deletion/restore proof + truthful capture/purchase availability + legal disclosures + accountable support owner. A successful build or Vercel URL alone is not end-to-end launch.
