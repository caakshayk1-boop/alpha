# Verification record — 29 October 2026

## Automated checks

`node --test tests/*.test.mjs tests/*.test.cjs`: **16 tests passed, 0 failed**. Includes 10 new funnel tests, four planner tests, the Circle authorization/privacy suite, and the existing 240-combination remix suite. The new suite exercises all 27 onboarding plan combinations, consent/payload filtering, time-to-first-value, free/live guardrails, annual savings, failed/canceled payments, restore and canceled receipts, credit idempotency/debits, and existing/corrupt launch-state migration. Existing journal records are preserved; storage failure cannot create a payment gate.

JS syntax checks pass for the newly added scripts. Product Hunt tagline is 51 characters; description is 228 (limits 60/260). Build result is recorded in the release handoff after packaging.

## Browser walkthrough (Chrome, managed preview)

- New free flow: choice form → saved 2-minute plan → free dashboard. Saved plan shown in Day-0 checklist; Start my saved plan opens the actual two-interval routine.
- Return reminder form saves a future local time and updates the checklist from 1/3 to 2/3.
- Full sandbox: choices → saved result → annual-first offer; monthly/annual switching; failed and canceled checkout return to the unpaid offer; simulated success creates an active test receipt.
- Optional credits: before-confirmation unit cost and balances visible; buy 3, export a worksheet, balance 2.
- Replay onboarding and restore: active receipt and remaining balance 2 restored on this device.
- Cancel: receipt immediately canceled, new pack button disabled; optional reason form appears afterward. Existing worksheet credits remain available.
- Existing-user bypass is covered by the boot-state tests, including malformed launch metadata; normal return to the browser app also bypasses onboarding.
- Paywall visual inspection: dark background, electric-lime primary action and dominant annual card, monthly secondary, orange test-mode notices, readable pricing and legal links.

One preview interruption showed a different project because the shared preview had changed. Restarting the Daywell preview restored its routes; no app-source workaround was used.

## Limits, not passed claims

No physical iPhone / Safari session was available; mobile Safari, home-screen mode, calendar import/alarm delivery and assistive-technology behavior require device verification. No provider checkout, real subscription, cross-device receipt restore or production credit transaction was tested because none is configured. The free browser flow and sandbox are separate. The first browser plan timing included idle testing time; the sandbox's automated timing is not customer evidence or an under-60-seconds guarantee. No real users, revenue, retention or conversion rate were measured.

No launch post, submission, email, vote request or public access change has been made. Public-launch drafts must wait for a usable public URL, support details, policy review and device checks. Private deployment does not remove those gates.
