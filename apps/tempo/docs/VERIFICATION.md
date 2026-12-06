# Verification — 29 October 2026

## Automated checks
`node --test tests/*.test.cjs`: **8 tests passed, 0 failed** on the final implementation.

1. New-user route gate and first-value event emitted once.
2. Checkout failure/success/idempotency, restore, cancellation and history retention.
3. Legacy profile access never forces checkout.
4. Sandbox does not mutate persisted flow/profile; exit restores snapshot.
5. Deep-linked checkout cannot bypass the first-value step for a new user.
6. Annual price, integer-cent savings and disabled live checkout/credits config.
7. Gate decisions for legacy, unlocked and new profiles.
8. Insufficient credit funds and duplicate debit IDs rejected; balance never negative.

JavaScript syntax checked with `node --check` for the new flow. Node test harness loads all application scripts with a DOM stub to test state transitions; it is not a substitute for a real browser.

## Browser QA performed
- Desktop Chromium: entered isolated test funnel; chose focus/time; saw personalised result; annual preselected at $29.99 with $3.99 monthly alternative and computed $17.89/37% comparison.
- Simulated failure visibly left access unchanged; simulated success moved to Day-0 checklist.
- Test receipt restore returned to Day 0 and explicitly said no store purchase was checked.
- Demo credit grant showed 10, debit showed 9 and requested a sample file.
- Cancel survey accepted “Not using it enough”; completion returned to Free access and explicitly retained workout data.
- Optional future calendar reminder requested an .ics file; UI correctly did not claim import/delivery.
- 390px pricing and 320px onboarding rendered in phone-width browser frames. The initial fixed navigation obscured the pricing CTA; launch-flow navigation was hidden and visual recheck confirmed unobstructed buttons.
- Relevant console check showed extension metadata messages, not an application exception.

## Limits
No live financial transaction, real provider sandbox, server entitlement check, App Store purchase restore, email/push delivery, calendar import, real-device Safari, assistive-technology pass, legal approval or professional exercise review was performed. No measured revenue or population-level conversion/retention claims can follow from these QA events. Existing core workout flow was tested in the preceding release; this update's browser QA focuses on launch changes, with the full source load covered by the integration harness.

## Manual acceptance before public release
Run the same funnel on a real iPhone in Safari and Home Screen mode, with keyboard, rotation, text enlargement and reduced motion. Verify tab suspension/resume and storage restrictions. Verify an existing exported profile can migrate without losing workouts or being asked to pay. Finish the actual 18-question setup and a saved workout, then return the following day. Run screen-reader labels/focus and 200% zoom checks. Provider test-mode billing, identity and legal/content sign-off must precede live sales.

## Review the app
Open #funnel from Pricing & access or the dashboard's Test funnel link. Run isolated new-user test funnel. Use #paywall for the proposal, #day0 for the checklist, #billing for restore/cancel, #credits for demo accounting, #privacy and #terms for draft policy content. A new browser is guided through the quick preview; existing profiles keep access. A source refresh or reload exits the in-memory sandbox; it does not overwrite the real profile.
