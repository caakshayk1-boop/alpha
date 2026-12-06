# Tempo launch audit → plan → build → verify

29 October 2026. The pre-code table was shown to the owner in conversation. This document preserves the findings and records the implementation.

## Before coding

| Rule | Current state | Gap | Chosen fix |
| --- | --- | --- | --- |
| 1. iOS/highest-value platform first | Responsive browser app | No native app or actual iOS Safari certification | Web equivalent: mobile-first flow, safe-area padding, 16px form text, touch targets, reduced-motion preservation; real iPhone QA remains necessary |
| 2. Hard paywall after value | Free/Pro beta with no billing | Payment, secure entitlement and restore backend absent; hard paywall conflicts with existing Free promise | Isolated hard-gate test funnel; normal Free option remains; existing profiles grandfathered |
| 3. Day-0 personalisation, <60s result | 18 questions before a workout plan | No short useful preview or TTFV measurement | Three choices produce a personalised time/learning/session scaffold; full suitability questions still precede exercise; timestamp first-value event |
| 4. Annual $29.99 | No paid pricing | Repo explicitly promises no-payment beta | One test-only pricing config; $29.99/year proposed, current beta still free |
| 5. Annual dominant/monthly secondary | No selector | No comparison | Annual preselected, $3.99/month proposed comparator, $17.89/37% saving calculated from integer cents |
| 6. Credit packs | No metered service | No commercial unit or accounting server | Optional, explicit demo ledger only; 10 tokens, proposed $1.99; $0 simulated grant; 1 token sample export. No core feature moved behind credits |
| 7. Usage before price reductions | Planner/journal exist | Activation/re-engagement/cancel feedback missing | Actual completion checklist, optional .ics reminder, optional cancel survey, local event export; no discount work |

## Revenue-impact order
1. Help a person see a useful personalised starting point; measure first-value time and abandonment.
2. Support first saved workout and next-session intention; measure Day-0 activation and Day-1 return before price cuts.
3. Test comprehension of annual/monthly terms and explicitly compare value; no real conversion can be measured with simulated payments.
4. Connect verified identity, cloud records and provider test-mode billing before any commercial gating. Persist legacy grants on the server before a rollout.
5. Define a valuable optional consumable service only if users need it. Do not charge for the demo text export.

## Final rule status and first metric

| Rule | Status | What is implemented / why blocked | First metric |
| --- | --- | --- | --- |
| 1 | Equivalent | Mobile web safeguards and phone-width QA; actual iPhone Safari/device suspension testing still pending. Not a native iOS app | Safari first-session completion rate; no data yet |
| 2 | Blocked for live billing | Fully walkable local test gate, checkout success/failure, test receipt restore, terms/privacy routes. Real restore, accounts, signed receipts and server enforcement absent. Free conflict preserved | Value → paywall → real checkout completion, segmented from sandbox |
| 3 | Equivalent | Three-choice personalised planning result and TTFV event; full exercise plan follows 18 suitability questions. Under-60-second goal is not a population-level promise | Median/p90 first_value_viewed.ttfv_ms; eligible quick starts reaching value |
| 4 | Done for proposal | Annual 2999 USD cents in pricing.js, explicitly labelled test-only. Not a live subscription price | Price comprehension in user tests, then net paid conversion after billing |
| 5 | Done for test UI | Annual-first radio group with honest price/saving calculation; monthly can be selected | Annual selection share plus total checkout conversion, not selection alone |
| 6 | Blocked for commercial sales | Working optional ledger simulator; nonnegative balance and idempotent debits tested. Real unit value, server ledger, checkout and refund logic not configured | Optional useful-unit consumption and complaints; exclude demo grants |
| 7 | Equivalent | Actual Day-0 completion state, calendar file export, cancellation reason survey, first-workout events. No background notification delivery or genuine subscription cancellation | Day-1 second session rate; low-usage cancel share later |

## Evidence corrections
The cited 12.11% vs 2.18% paywall conversion numbers are from RevenueCat's 2025 report, not measured Tempo results. The 36%/6.7% comparison also relates to different pricing/plan cohorts in that report; it is not proof that changing the default will cause that lift. The supplied 37% low-usage cancellation figure was not independently validated in this audit and is not repeated as a Tempo or established 2026 claim. Benchmarks are observational, not guarantees.

References: https://www.revenuecat.com/state-of-subscription-apps-2025 ; https://www.revenuecat.com/state-of-subscription-apps .

## Production blockers
- Public demo/access decision. Current deployment remains owner-private.
- Real user accounts, server-authoritative entitlements, signed checkout/webhooks and purchase restore.
- Final approved prices, currency/region/tax handling, renewal/cancellation/refund disclosure.
- Qualified review of exercise content and professional demo assets; commercial asset rights.
- Real-device iOS Safari QA, backup migration and data deletion/retention design.
- Named legal operator, support contact, jurisdiction and legal review of public terms/privacy.
- Central consent-aware analytics if aggregate business measurements are needed.

A static client gate is not a security boundary. Do not flip mode or hide the test label and call this production billing.
