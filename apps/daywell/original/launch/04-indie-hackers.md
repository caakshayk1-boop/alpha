# Indie Hackers · build in public · draft only

Suggested time: Fri 6 Nov 2026,21:00 MYT; replies21:00–21:30. Maker-availability experiment; no proven best-time claim. Choose the relevant current product/building group and check its posting rules.

## Paste-ready title

Building Daywell: a smaller first step, before a bigger feature list

## Paste-ready body

I’m building Daywell to test whether one small plan is a better starting point for daily wellbeing than asking people to maintain several separate tracking routines.

Time spent so far: {{BUILD_DURATION}}. It’s a mobile-first web beta with goal/time/energy-based plans, manual logs, a calendar and selective sharing in Circles.

The interactive app is plain HTML/CSS/JS, served by a Vinext/Vite Cloudflare Worker. Circles uses D1 and Drizzle; personal journals stay in localStorage. Plan suggestions are deterministic.

Honest numbers, as of {{METRICS_AS_OF_DATE}}:
- Verified beta users: {{VERIFIED_BETA_USERS}}
- Verified paying users: {{VERIFIED_PAYING_USERS}}
- MRR in USD: {{VERIFIED_MRR_USD}}
- Monthly operating cost in USD: {{VERIFIED_MONTHLY_COST_USD}}

The product does not currently sell subscriptions. Existing Plus pricing is a proposal, and checkout/credits are a separate simulation. If I cannot verify a metric above, I’ll publish “not measured” rather than a guessed zero.

One implementation lesson: a new onboarding gate needs to recognize existing browser journals before the old app initializes its default state. Otherwise a redesign can accidentally treat returning users as new. This version preserves their free access.

Next: watch people try the first-plan flow on an actual iPhone, fix confusing steps, and measure whether they complete a real activity after getting the plan.

Demo: {{PUBLIC_DEMO_URL}}

What would you measure first to distinguish “a nice plan generator” from something people actually return to?

## Assets checklist

- [ ] Fill verified figures with a source and period, or explicitly use “not measured”; do not fabricate zero users or zero revenue.
- [ ] Real first-plan screenshot and source architecture sketch if useful.
- [ ] Public demo verified; optional video {{DEMO_VIDEO_URL}}.
- [ ] Remove any analytics screenshot containing personal or health data.

## Three likely comments and draft replies

**“What’s your MRR?”**
As of {{METRICS_AS_OF_DATE}}, the verified figure is {{VERIFIED_MRR_USD}} USD. The app’s own subscription checkout is not live. I’m keeping any externally collected revenue separate from simulated checkout events.

**“How long did this take?”**
{{BUILD_DURATION}}. That needs to be based on my actual work history, not inferred from this code update. The latest changes focused on first value, usage follow-through and an isolated billing test.

**“Why not monetize immediately?”**
The repo already promises a free core and defers billing until cancellation, tax handling and support are ready. I preserved that constraint. The first question is whether people use the plan after seeing it; checkout design alone cannot answer that.
