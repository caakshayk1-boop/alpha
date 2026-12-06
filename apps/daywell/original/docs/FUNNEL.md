# Funnel implementation and Claude handoff

## State and access

`launch-config.js` is the one executable pricing configuration. mode=free-beta, billingEnabled=false, hardPaywallEnabled=false, freeCore=true. Live pricing is not activated by configuration: `advance` refuses unsupported live settings. Do not implement paid protection using client localStorage.

`launch-boot.js` runs before legacy `app.js` initializes a journal. A preexisting valid `daywell-v1` days object creates an active/grandfathered launch record. An existing active record is never routed to a paywall. Missing or malformed launch state is rebuilt from the existing journal. Storage failure fails open for the free beta. `daywell-launch-v1` stores lifecycle/preferences; `daywell-funnel-test-v1`, `daywell-test-receipt-v1`, `daywell-test-wallet-v1` are separate sandbox keys. No real journal is changed in test mode.

First value means **a personalised plan created and saved**, not exercise completed or a health outcome. Timer starts at lifecycle creation, includes idle/reload time, and resets for an explicit new plan. The under 60-second goal must be assessed from real sessions with consent; automation duration is not user research. Legacy users bypass this first-use cohort.

## Verify by hand

1. Fresh browser: open app, choose goal/time/energy, adult scope, optional diagnostics. Generate plan; reload and confirm retained result; continue to free app; start saved plan from Day0 checklist.
2. Existing journal: open app and confirm no onboarding or payment gate. Confirm records and export remain available.
3. Settings → Founder review tools → billing sandbox. Generate a plan; see annual selected and saving, switch monthly then annual. Try failure and canceled checkout: no entitlement. Then simulated success: test account active.
4. Review optional credit offer: current/after balance and per-unit value. Buy3 test credits; export one worksheet; balance 2. Replay onboarding, restore saved test purchase, confirm balance 2and receipt restored.
5. Cancel test subscription immediately; skip or submit optional reason. Free app stays available; no new pack purchase after cancellation. Existing credits remain usable. Canceled receipt cannot be restored as active.
6. Save a future return time and optionally export ICS; verify date/time in a calendar on the target device. On re-open after due time, see and dismiss return prompt. No server push/email is sent.
7. Settings: export/delete local diagnostics, disable diagnostics, remove reminder, optional beta exit survey.

## Events

All listed events use a fixed allowlist. Payloads admit only nonnegative durationMs, category strings plan/outcome/reason, and nonnegative units. No profile, goal, meal, sleep, health value, email or journal text is included. Live events require opt-in; test events are marked mode=test and stored separately. Retention is capped at300 events/device; export and deletion are local. There is no aggregate analytics endpoint. Session time-to-value is operational local data even when event collection is declined. Do not infer population conversion from a single export.

| Stage | Events |
|---|---|
| Start and value | onboarding_started, personalization_saved, first_value(durationMs), onboarding_completed |
| Offer and payment test | paywall_viewed, plan_selected(plan), checkout_started(plan), checkout_result(plan,outcome) |
| Restore test | restore_started, restore_result(outcome), credits_restored(units) |
| Usage | app_opened, checklist_viewed, first_activity, reminder_saved, reminder_exported, return_prompt_viewed, reminder_dismissed |
| Optional feedback | cancel_requested, subscription_canceled, cancel_reason(reason), survey_skipped |
| Credits test | credit_offer_viewed, credit_purchase(units), credit_used(units) |
| Export | analytics_exported |

D1 return: users with app_opened on next local calendar day / eligible activated users, only after consent-aware aggregation is deliberately implemented. First activity currently includes any recorded move/reset/focus/water/steps/meal/sleep; track session completion separately if that becomes the success criterion. Plan-created is not activity-completed. Funnel rates must report eligible count and consent coverage.

## Production billing blockers

Secure payment provider selection and server-side entitlement tables; signed webhook verification and idempotency; out-of-order event handling; restore bound to authenticated customer; refund/revocation; cancellation and expiry semantics; reconciliation; tax, billing currency, renewals and receipts; support and dispute path. Credit purchases/debits need transactional server ledgers and idempotency under concurrent requests. Client-only test receipts are forgeable and never production authorization. Retain purchased credit access after cancellation under the agreed terms.

Resolve the free-core versus hard-gate product decision before any live paywall. Preserve existing users and do not silently migrate them to payment. Review US$24proposal versus requested29.99 explicitly. Public policies require {{OPERATOR_LEGAL_NAME}}, {{SUPPORT_EMAIL}}, {{GOVERNING_LAW}} plus applicable review. Current linked notices are factual beta notices, not finalized commercial terms. Costs and provider fees cannot be promised zero.

## iOS translation and remaining checks

This is a web app, so iOS-first means mobile Safari onboarding, safe-area spacing, native selects,16px inputs to avoid zoom, touch targets, no required vibration or install prompt, local font loading, and usable calendar export. Haptics remain optional capability-based enhancement; no iOS vibration promise. Desktop Chromium QA cannot establish Safari correctness. Real iPhone must verify keyboard/focus, back navigation, storage persistence/private browsing, safe area, ICS import, home-screen mode and network loss before release.
