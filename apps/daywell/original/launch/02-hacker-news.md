# Hacker News · Show HN · draft only

Suggested time: Tue 3 Nov 2026,22:00 MYT; replies22:00–22:30. This is a test slot with US morning overlap, not an algorithm claim. Submit a directly usable product URL, not just a landing page or waitlist. If access is still owner-private, do not submit.

## Paste-ready title

Show HN: Daywell – Small wellbeing plans from your available time and energy

## URL field

{{PUBLIC_DEMO_URL}}

## Paste-ready first comment

I built Daywell to explore a smaller starting point for daily wellbeing than maintaining several separate tracking routines. Choose a goal, time and energy; it builds and saves a short plan before asking you to do anything else.

The interactive UI is plain HTML, CSS and JavaScript. It’s served through a Vinext/Vite Cloudflare Worker; authenticated Circles routes use D1 and Drizzle. The personal journal stays in localStorage. Plan generation is deterministic, not an LLM call. Fonts are bundled locally, and the planner can export ICS events.

The hard parts are preserving local data through changes, keeping first-use simple without hiding privacy choices, and making selected social sharing understandable. Existing journals bypass the new onboarding. The payment and credit flow is an isolated, simulated sandbox; there is no production billing provider or secure paid entitlement system.

I’d like the local-state and migration assumptions torn apart: which realistic browser-storage or interrupted-onboarding case would make this unreliable? I’m also interested in whether the first plan is actually a useful result. No native app or wearable integration is claimed.

## Assets checklist

- [ ] Signed-out public demo verified; allow trying a real interaction without a mailing list.
- [ ] Record a brief walkthrough at {{DEMO_VIDEO_URL}} as optional supporting context, not a substitute for usable software.
- [ ] Have repo architecture notes and data-sharing explanation ready. Do not advertise a public source repository unless one exists.
- [ ] Verify iPhone Safari and local data export/import before calling them reliable.

## Three likely comments and draft replies

**“Why localStorage rather than a database?”**
For the journal, it keeps the current beta simple and device-local. The tradeoffs are real: no encryption, no cross-device backup and possible loss when site data is cleared. Circles does use D1 for shared state. I’m not describing localStorage as a secure health vault.

**“Why Vinext when most of it is vanilla JavaScript?”**
The current hosting shell provides the Worker and authenticated API routes while the interactive product remains plain JS. It is more infrastructure than the journal alone needs; the server-backed Circles feature is the reason the source is no longer just a static app.

**“Is that paywall secure?”**
No—the visible payment flow is intentionally a local simulation and cannot take money. Live sales need provider-verified server entitlements, idempotent webhooks, restore, cancellation and tax/refund handling. Current core features remain free.
