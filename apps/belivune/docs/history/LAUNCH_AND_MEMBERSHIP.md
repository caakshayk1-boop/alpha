# Belivune — Reading-room and landing-page release
13 October 2026. Current authority for this iteration; supersedes earlier UI and astrology-status descriptions.

## Routes and preserved data
- `/` and `/welcome.html`: complete responsive marketing landing page.
- `/app.html#today`: the existing app, on the same origin and storage key.
- `/app.html#chart`: dedicated astrology input/report page; no longer a long modal.
- `/app.html#membership`: Free/Plus comparison and monthly/annual price preview.
Existing root hash links (`/#today`, `/#explore`, `/#space`, `/#chart`, `/#membership`) redirect to the app route. Journals, evidence, numerology settings and practice records retain the same origin and storage key. No access audience is changed.

## Connected astrology reading
The story engine uses the calculated Sun/Moon, personal-planet sign groups and actual aspects. It creates a headline, placement-specific strengths, the four closest qualifying squares/oppositions, three supportive/conjunction themes, do/reconsider prompts, work and relationship chapters, and a seven-prompt reflection plan. Each aspect carries its exact calculation basis. The seven-day plan is not a transit forecast and has no completion-tracking claim.

A same-sign group is not automatically described as a conjunction. A tight personal-planet group requires all included bodies to fit a 6° span, consistent with the conjunction orb. The example supplied by the founder is an editorial depth reference, not chart data that may be copied to everyone. The app never asserts a live JPL query, an exact independent chart match, inferred childhood events, a mental-health condition or a scientifically established personality. Unknown time withholds aspects and precise clusters from synthesis.

The interpretation is a deterministic, versioned editorial system, not an LLM. It combines original sign/planet passages and aspect-pair passages. It can be useful without claiming that every combination has been reviewed by a professional astrologer. Expand coverage and obtain qualified editorial review before paid release.

## Proposed membership and conversion design
| Free core at launch | Proposed Plus depth | Current preview |
|---|---|---|
| Birth overview and placements | Connected report and focused chapters | All unlocked |
| Basic numerology and daily theme | Name profile and cycle maps | All unlocked |
| Daily practice, promises and journal | Structured reflection journeys | Seven-prompt preview works; ongoing reviewed library still needed |
| Data export and deletion | Printable reading | Export/delete remain free |

Proposed prices: USD4.99 monthly or USD34.99 annually, before applicable taxes. Annual equivalent is USD2.92/month and approximately 42% below twelve monthly payments. These are price hypotheses, not a live commercial offer. No checkout, trial countdown, card capture, paid entitlements, waitlist or external messages are active.

Conversion sequence: deliver an immediately useful free result → expose one concrete chapter preview → explain the additional structure and recurring content → offer a clearly priced purchase only after billing is ready. Do not use fear, threats, destiny claims, fabricated testimonials, fake scarcity or safety-critical information locks. Never suggest that paying improves predictive accuracy.

Measure only with consent and without birth/journal content in analytics: entry route, report completion, chapter preview, practice completion, return visits, plan view, and later actual checkout/renewal/cancellation. Segment by cohort and billing interval. Subscription success depends on sustained value, not a one-time report. Pricing and copy should be tested against real willingness to pay before adding paid acquisition.

## Layout changes and checks
Astrology now occupies a full page with an intrinsic two-column desktop layout and one-column mobile layout. An internal section navigator is sticky only on wide screens. Forms, report cards and grid children permit wrapping. On small phones, the old overlapping absolute bloom is removed from the practice hero. Body/report copy is enlarged; buttons have 44px minimum targets except intentional compact controls. Long report passages are not placed in a narrow modal. Numerology retains its wider reading modal with corrected sizing. Print / save PDF opens chapters for printing and restores their previous state afterward; browser print behaviour still needs real-device verification.

Automated tests: node tests/numerology.cjs; node tests/astro.cjs; node tests/story.cjs; TZ=Asia/Kuala_Lumpur node tests/app-interactions.cjs. These include independent chart fixtures, clock changes, uncertainty, narrative-to-chart grounding, form/report navigation and plan interval state. Static link/asset checks are also required. Simulated DOM is not real browser, screen-reader or phone QA.

## Concrete launch gates — not yet a paid service
1. Complete 320/375/390/768/1280px actual browser checks: no horizontal overflow, readable labels, keyboard/focus order, modal date pickers, print output, zoom and reduced motion. Resolve observed overlaps with screenshots rather than asserting perfection.
2. Run a consented five-person usability pilot and review wording with qualified astrology/numerology editors. Validate more birth locations, historical time zones and unknown-time boundaries.
3. If accounts are offered, implement user isolation, secure authentication, backups, deletion/export and tested recovery. Current data remains browser-local and is not encrypted by this app.
4. Configure the founder's billing account, explicit price/tax disclosures, server-side entitlement checks, signed webhook verification, cancellation/refund handling and sandbox purchase tests. Client-side plan state must never grant production paid access.
5. Deliver enough reviewed recurring content for a subscription, establish a real support contact, privacy/terms appropriate to the launch markets, monitoring and rollback ownership.
6. Complete brand/domain clearance and obtain an explicit public-audience decision. This task preserves owner-private hosting. A polished landing-page preview does not constitute public release or business readiness.

## Agent continuation
Read this file, the previous engine release note and AGENTS.md. Keep Site identity and stored user data. Run tests, then perform real browser/mobile QA using supported tools. Do not install a browser workaround when the Sites environment prohibits it. Do not replace the UI with another mockup. Preserve grounded narrative, honest preview pricing and no-AI data defaults. Ask for external account setup only when its concrete integration is ready for the founder to complete.
