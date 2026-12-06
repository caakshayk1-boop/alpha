# Renewly — what is left, what to add, and what not to build

Audit date: 2026-10-05. This is a planning artifact, not evidence of new implementation. Baseline: existing source, BLOCKERS.md and docs/VERIFICATION.md. No new production integrations were deployed during this documentation pass.

## Recommendation

Launch a reliable **manual-entry reminder beta** first. Finish useful capture and paid subscriptions next. Global architecture now; one reachable market and one persona at launch. A new social feed will not compensate for a missed reminder.

Proposed initial wedge: internationally mobile household operators, using one of the existing country packs where the founder can personally recruit users. Malaysia is an illustrative first-market choice, not an approved commercial decision. Confirm founder reach before setting store territories or legal terms.

## Status legend

- **Local verified:** domain/browser behavior has evidence.
- **Implemented/unverified:** code exists; real service or device tests are absent.
- **Missing:** additional application code is needed, not just a key.
- **Optional:** feature hypothesis, not approved scope.

## P0 — finish before real-user reminder beta

| ID | Feature/gap | Current status | Finish mechanism | Acceptance evidence |
|---|---|---|---|---|
| P0-01 | Database/RLS runtime proof | Implemented/unverified | Fresh local reset, pgTAP tests, two-user staging attacks; fix failures | Migration log + A/B read/update/delete/foreign-key denials |
| P0-02 | Auth callback consistency | Implemented/unverified | Reconcile config's `renewly://auth/callback` with client's `/auth` callback and actual Linking URL; exact allowlists | Successful native/web same-user sign-in; hostile callback rejected |
| P0-03 | Cloud write safety | Implemented/unverified | Operation IDs for renewal/snooze; dedupe server-side; uncertain writes read back | Lost-response replay produces one action, not two cycles |
| P0-04 | Persistent offline cloud list | Missing | Encrypted, per-user cache; safe hydration; clear on logout; offline reads first | Force-quit and reopen offline with no cross-user leakage |
| P0-05 | Reminder preferences UI | Partial server only | Offset defaults, digest minute, quiet hours, privacy level and disable controls | Future rows match confirmed preferences across DST |
| P0-06 | Push registration and gateway | Missing | Authenticated token upsert/revocation; Expo/APNs/FCM transport; tickets/receipts | Physical iOS/Android locked-device notification |
| P0-07 | Sweep throughput and health | Outbox exists; delivery unconfigured | Bounded multi-digest batch, backpressure, protected scheduler, heartbeat/backlog alert | Load test, missed-sweep alert and recovered backlog |
| P0-08 | Inline reminder actions | Missing | Mark renewed/Snooze/View, authenticated replay-safe actions, deep links | Works from lock screen; expired session recovery |
| P0-09 | Snooze + overdue correctness | Partial/unverified | Define snooze vs expiry/+7 cutoff; DST recheck; stale-item send fencing | SQL tests for transitions, renewal races and cutoff |
| P0-10 | Notification privacy | Missing control | Default generic lock-screen summary; detailed content opt-in; no full references by default | Public-lock-screen review with synthetic sensitive fixtures |
| P0-11 | UI friction and accessibility | Partial | Native date picker, optional-field collapse, full tokens/catalogue, screen-reader labels, empty-state starters | <15-second manual entry study; 200% text/RTL/contrast checks |
| P0-12 | Backup/export/deletion | Local export verified; server deletion mocked | Live DB+object restore, real deletion, backup retention disclosure, support process | Staging export/delete/restore drill and retention record |
| P0-13 | Dependency/runtime security | Audit not clean | Evaluate 30 advisories against app/runtime/build inputs; compatible updates; no blind force downgrade | New audit + documented justified residual risk review |
| P0-14 | Server-controlled feature flags | Missing | Client-readable safe flags, server enforcement for capture/billing/vision/delivery | Disable capture without breaking manual entry |
| P0-15 | Minimum first-party analytics | Table exists; pipeline incomplete | Allowlisted event ingestion and consent; delivered vs accepted vs acted IDs | One real test loop measured without document contents |

**Important throughput gap:** the current sweep handles one digest per request. One request every 15 minutes is only 96 potential digests per day and can delay a morning batch. Do not deploy that topology for hundreds of users. Implement bounded batching or a safe dispatcher before choosing cadence. The outbox remains the dedupe source of truth.

Do not enqueue offline recurring mutations until operation IDs/conflict rules exist. A read-only offline cloud cache is a safe first slice; “offline first” does not authorize pretending offline changes are server-saved.

## P1 — finish before selling the advertised Plus capture package

| ID | Deliverable | Current status | Finish mechanism / gate |
|---|---|---|---|
| P1-01 | OCR and text-PDF capture | Pickers/manual fallback only | On-device OCR + sandboxed text-PDF parsing, supported-type tests, camera permission denial fallback |
| P1-02 | Private document ingestion/viewer | Read policies exist, uploads absent | Authenticated server upload; sniff MIME; 10MB cap; per-user SHA dedupe; opt-in retain; 60-second URLs |
| P1-03 | Extraction preprocessing and cost controls | Regex + generic model gateway | Strip/limit text, compact windows, user/hash unique job, timeout, quotas and actual token/cost telemetry |
| P1-04 | Inbound email | Signed normalized-text boundary only | Provider-native verification, DNS, MIME/attachment parsing, token provision/rotate, durable recoverable ingestion |
| P1-05 | Confirmation inbox | Local draft only | Owned candidate inbox; received/processing/needs-review/failed states; never create active items automatically |
| P1-06 | Purchase/restore/paywall | Planned unavailable state | RevenueCat/store products, auth-linked customer ID, verified idempotent webhooks, sandbox purchase/refund/downgrade |
| P1-07 | Capture/plan limits parity | Separate 15/200 quotas; Plus cap 500 | One clear paid contract; combine channel allowances; pricing copy matches tested server limits |
| P1-08 | Correction analytics | Not wired | Field-change counts only; bounded redacted debugging samples with permission, retention and deletion |
| P1-09 | Real public waitlist/support | Public site has no collection | Consent, privacy link, unsubscribe, rate limits, verified email delivery; no fake submission success |

A Free manual reminder beta can ship without P1 capture. A paid subscription cannot be marketed as email/OCR/document storage if those flows remain manual placeholders.

## P2 — valuable differentiators to test after the loop works

| Feature idea | Why it belongs | Cheap first experiment | Privacy/scope guardrail |
|---|---|---|---|
| Spreadsheet import | Reduces migration from the actual incumbent | CSV upload → mapped preview → confirmed batch | No guessed dates/currencies; per-row errors and limits |
| Cancellation/notice deadline | Expiry may be too late to prevent auto-renew | Optional “act by” date shown before expiry | User enters contractual facts; no legal inference |
| Category-specific lead times | Passport action window differs from a subscription | Editable 180/90/30 starter offsets | Defaults are suggestions, not guaranteed legal requirements |
| Shareable blank country checklist | Genuinely useful acquisition object | Share public checklist link, no account needed | Never expose item records, policy numbers or dates |
| “Handled ahead of time” summary | Shows real value without gamification | Count confirmed early renewals, optional private summary | No invented money saved or public proof card |
| OS widgets | One-glance usefulness | Small “next date” widget on one platform | Generic display option; user-controlled privacy |
| Share-sheet text/file capture | Lowers entry friction | Native share extension only after normal capture is stable | Same limits and confirmation gate |

These are recommendations, not already built or approved changes. Do not expand the v1 spec automatically.

## V2 — only after retained cohorts

Household sharing with per-item access/assignment; consent-based invitation; revoked access and exports/deletion semantics. This is a real permission-model project, not “add a share button.” Multi-country/regional tenancy routing and translated UI follow proven demand. Fact-only document comparisons are later research, not advice.

## Explicitly excluded

Bank/card integration, automatic payment/cancellation/renewal, insurance lead sale, broking, budgets, chatbot, social feed, streaks, contacts scraping, forced referrals and exposing real documents as marketing.

## Acceptance journey

User finds a useful country checklist → opts into beta → confirms region/timezone → adds five items (unknown allowed) → sees a local cached list → grants notification permission after value → receives a tested digest → acts from the notification → renewal advances once → history records it → exports or deletes at will.

If any arrow fails, fix it before adding another channel or feature.
