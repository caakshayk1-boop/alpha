# Current review release status

See `docs/NATIVE_RELEASE.md` and `deploy/README.md`. Local review deployment is implemented and tested. Cloud, push, OCR/email, billing, legal/operator details and real-device release gates below remain open. The archive’s dependency count is historical; current audit has 9 moderate and no high/critical findings.

# Blockers and unfinished integrations

Household OS branch status (2026-10-07): see `docs/superpowers/EXECUTION_STATUS.md`. Latest checks pass 203 domain, 58 mobile unit, 27 Deno, 13 local-browser and 5 real-local-backend cloud-browser tests, plus 362 SQL assertions and 3 Auth/PostgREST suites. Household/inbox/sync/capture safety boundaries are implemented; native/provider/staging evidence is still incomplete. No existing DB migration or deployment occurred.

## Environmental / account gates
1. Supabase CLI/Docker are installed. Current vector is healthy, but Studio/pg-meta/analytics were unhealthy during a load-sensitive timeout. A clean ordinary stack restart is unverified. Isolated backend checks passed after cleanup and sequential rerun; don't reset the existing database.
2. Local password-grant JWT/cloud CRUD/isolation are verified with disposable accounts. Hosted Auth configuration, magic-link delivery/PKCE callbacks, redirect allowlists and cloud deletion UI remain unverified.
3. Configure founder-owned native identities/EAS/signing. Xcode is installed but no simulator runtime/device is available; adb/Maestro/EAS CLI are not on PATH. Native accessibility and device QA are unrun; runtime installation/device access needs setup approval.
4. Supply a verified push gateway, native push tokens and scheduler placement. Test accepted/delivered/acted receipts separately.
5. Choose and configure an email provider/domain, native signature verification and DNS. The signed normalized-text webhook is not a turnkey email inbox.
6. Configure store products and purchase verification. No real subscription or RevenueCat adapter is currently operational.
7. Legal review, operator contacts, privacy retention/region contracts, backup restore and incident alerts are needed before public release.

## Application work still required (not merely credentials)
- On-device OCR and text-PDF extraction; optional retained-document viewer; the server-owned ingestion foundation now validates MIME/size, hashes and deduplicates per user, fences deleting accounts, and returns review-only candidates. PDF/image OCR remains an explicit unavailable state.
- Native push registration endpoint and APNs/FCM/Expo gateway implementation; actionable lock-screen interactions and receipt reconciliation.
- Store purchase adapter, sandbox purchase/restore, signed webhook verification and server entitlement updates; usable paywall. Plus is currently an unavailable planned state, not mocked success.
- Candidate RPC PostgREST and signed-in local cloud UI are verified; newest-50 truncation is disclosed, not full pagination. Real email provider/DNS/signatures remain blocked. Preflight legacy confirmed candidates before migration; current development/production databases remain unchanged.
- Live document Storage/Edge upload and app-process-restart recovery remain unverified. Upload leases and attempt paths prevent duplicate-loser deletion; abandoned paths need reconciliation/erasure. Expiry recovery is explicit and bounded, but can repeat a provider call and consume another allowance. Client recovery fences are in-memory, not restart-durable. Discard does not erase stored candidate fields/metadata.
- Security audit after compatible SDK patches: 29 npm findings (18 high, 11 moderate). No force downgrade applied. See `docs/DEPENDENCY_AUDIT.md`; native/toolchain and router reachability need mitigation or compatible upstream fixes before release.
- Extraction preprocessing, content-hash deduplication, provider token/cost telemetry and field-correction analytics. Current server adapter accepts text and returns validated candidates; it is not a specific vendor SDK.
- Complete translation catalogue coverage (some UI/error strings remain hardcoded), pseudo-locale and RTL/200%-text device review.
- Production/cloud verification of the new account-scoped cache, synchronization and conflict handling remains outstanding; the implementation is online-first and stale/uncertain states are explicit.
- Configurable digest minute/quiet-hour controls in mobile. Server preferences exist; the client currently sends 09:00 and 22:00–08:00 defaults.
- Timezone-travel detection/prompt and debug time-travel harness. Manual confirmed timezone editing is implemented.
- Scalable paged cloud history/item reads; current client refuses 1,000 returned items and shows up to 5,000 events.
- Domain/server schema generation parity and transaction performance profiling. SQL wall-time search is intentionally simple but potentially expensive.
- More integration tests for cloud adapter, uncertain writes and session changes. The disposable PostgREST household transport suite covers household reads, cross-user write denial and revocation; current browser smoke exercises local mode only.

These tasks are not labeled “the remaining 20%”: their size must be measured after integration testing. Production readiness cannot be inferred as a percentage.
