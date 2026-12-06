# Indie Hackers — build-in-public draft

## Paste-ready title
Tempo: testing the first useful minute of a workout-planning app

## Paste-ready post
Why I'm building this: {{FOUNDER_MOTIVATION}}

I've spent {{BUILD_DURATION}} on Tempo, a mobile-first web app for beginner home-workout planning. It brings a starter plan, movement lessons and a session timer together, rather than requiring people to assemble the workflow themselves.

Stack: buildless HTML/CSS/vanilla JavaScript, SVG movement sketches, browser localStorage and static hosting. The planner uses explicit preference filters; there is no AI model or inference bill behind it.

What exists: 18 detailed onboarding questions, 20 curated movement lessons, photos for three exercises, freestyle sessions and three four-week programme structures. The latest update adds a quick starting-point preview, a Day-0 checklist, local funnel events and calendar-reminder export.

Honest numbers as of {{METRICS_AS_OF}}:
- Registered users: {{REGISTERED_USERS}}
- Weekly active users: {{WEEKLY_ACTIVE_USERS}}
- Monthly recurring revenue, USD: {{MRR_USD}}
- Day-7 retention, with cohort definition: {{D7_RETENTION}}

Those fields need real measurements before I publish this. QA sessions are not users, and a test checkout is not revenue. The current beta and Pro preview are free; real billing isn't connected.

One implementation lesson: the existing Free promise changes how a pricing experiment should work. I kept existing beta access, separated test receipts from paid entitlements, and made the first useful result visible before the pricing screen. That is a design decision, not a demonstrated conversion lift.

Next: verify the full flow on real iPhones, complete exercise-content review, and test whether people return for a second session before committing to paid plans.

Demo: {{PUBLIC_DEMO_URL}}

One question: for an early fitness app, would you prioritise first-session completion or second-session return as the first activation signal?

## Assets checklist
- One genuine flow recording, showing test labels.
- Source-backed feature list and a simple local-state architecture image if useful.
- Real dated metrics screenshot only if available; otherwise leave numbers explicitly “not measured.”
- No invented growth chart, signup count, MRR or build duration.

## Posting time
Sun 8 Nov 2026, 9:00 PM MYT; reply 9:00–9:30 PM. A deliberate availability/US-morning overlap slot to test, not a universal best time.

## Three likely comments and reply drafts
1. “Why not charge now?”
   “The current app promises a free beta, and billing and account infrastructure are unfinished. I'm testing the usage path and pricing presentation first without taking money.”
2. “What have you learned from users?”
   “I don't want to turn my QA notes into customer evidence. The current findings concern implementation and usability. I'll separate actual interviews and retention data once measured.”
3. “What is the biggest technical risk?”
   “The older layered global overrides make state changes harder to reason about. The next refactor should consolidate routing and add validated migrations before server accounts and payments.”
