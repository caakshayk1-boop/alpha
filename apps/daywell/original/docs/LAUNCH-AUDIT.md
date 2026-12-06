# Launch audit — 29 October 2026

This audit and impact order were shown before implementation. Repo constraints: free current core; paid release deferred until billing/cancellation/tax/support are ready; proposed Plus US$24/year and US$3.99/month. User-requested US$29.99/year conflicts, so it was not applied.

| Rule | Initial current state | Gap | Fix / final status | First metric to watch |
|---|---|---|---|---|
| 1. Highest-value platform / iOS first | Responsive web app, no native binary; Safari evidence incomplete | No verified iPhone funnel | **Equivalent**: mobile-first web flow, native form controls, safe areas, 48px targets, 16px inputs, local fonts; real iPhone Safari remains blocked by device availability | iPhone Safari first-plan completion rate, failures reported with counts |
| 2. Value then hard paywall, restore/legal | Free-core promise, no provider | Production hard gate would break promise and has no entitlement backend | **Blocked for live billing**: complete isolated test funnel value → annual-first paywall → simulated success/failure/cancel → test account; local restore; terms/privacy notices. No actual charge | After approved billing: value-view → paid-entitlement rate, excluding all test events |
| 3. Personalise / first result <60sec / TTFV | Optional settings, no guided first result | No defined saved-plan activation or instrumentation | **Done in code**: goal/time/energy → persisted actionable plan, first-value timestamp. Under-60 target is not a proven population result | Median/p90 seconds to first saved plan and share ≤60sec among consenting new users; separately real activity rate |
| 4. Annual $29.99 unless conflict | Existing proposal $24/year | Requested anchor conflicts | **Equivalent under exception**: preserve $24, flag conflict, one config | Annual value acceptance after price approval; currently no revenue metric |
| 5. Annual dominant, monthly secondary, savings | Static pricing proposal only | No working selection | **Done in sandbox**: annual preselected; $24/year ($2/month equivalent), monthly $3.99; save $23.88 (rounded50%) vs12 monthly payments | Annual plan-selection share; do not label sandbox selections as paid conversion |
| 6. Optional credits | None | No clear unit or credit ledger | **Equivalent prototype / live blocked**: optional3 worksheet credits/$1.99 test price, current/after balance and unit price before confirmation; idempotent test orders; one credit exports one Markdown worksheet | Successful worksheet exports / purchased credits, excluding test for any business reporting |
| 7. Usage loop before discounts | Core routines/calendar, no Day0 checklist or exit survey | No onboarding continuation or return choice | **Equivalent**: checklist, start saved routine, opt-in return time + ICS alarm, in-app due prompt; optional beta exit feedback and nonblocking post-cancel test survey; no discounts | First real activity rate, then D1 return and low-usage cancel reason share with denominator |

## Plan in revenue-impact order (hypothesis, not measured lift)

1. Protect trust and existing free access; separate test entitlements and journal data.
2. Deliver one useful saved plan before any offer; instrument first value separately from completed activity.
3. Make return easy: Day0 checklist, actual routine start, optional reminder, feedback. Fix low usage before price experiments.
4. Review annual-first pricing and transparent savings against the existing proposal; test checkout/restore/failure/cancel.
5. Prototype credits only for an additional export, without consuming free tools or blocking cancellation.
6. Verify logic + browser funnel; publish private review build and source handoff.
7. Public launch only after usable public access, support/legal details and actual iPhone checks. Paid launch additionally requires secure provider-backed entitlements, tax/renewal/refund handling and end-to-end provider tests.

## Benchmarks are not Daywell claims

The requested12.11% versus2.18% paywall/freemium comparison and36% versus6.7% retention comparison appear in RevenueCat's **2025** report. The retention comparison also differs by price cohort, not only billing interval. They are observational benchmarks, not expected lift or this app's 2026 results. The user-supplied 37% low-usage cancellation figure was not established from a verified source here. No launch draft repeats these figures.

Sources consulted29 October 2026: https://www.revenuecat.com/state-of-subscription-apps-2025/ and https://www.revenuecat.com/state-of-subscription-apps/ . No claim of a universal2026 checklist or guaranteed conversion outcome.
