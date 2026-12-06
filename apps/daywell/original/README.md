# Daywell

A mobile-first general-wellbeing web beta: choose a small action from your time and energy, log your day, and optionally share selected progress in Circles.

**Private review URL:** https://daywell-akshay.ca-akshayk1.chatgpt.site

Current core is free. No real checkout, subscription or credit sales are enabled. Proposed Plus pricing is US$24/year or US$3.99/month. `public/wellness/launch-config.js` is the canonical pricing and rollout configuration; do not change the free-core promise or enable live billing by toggling flags.

## Run and verify

Node >=22.13.0. `npm run install:ci`, then `npm run dev`. Open `/wellness/index.html`. New browser users get onboarding; existing `daywell-v1` journals keep free access. Review billing at `/wellness/onboarding.html?test=1` or Settings → Founder review tools. Sandbox storage and events are separate from the real journal.

`node --test tests/*.test.mjs tests/*.test.cjs` runs the behavior tests. `npm run build` builds the Vinext/Vite Worker. See the preserved framework instructions in `docs/FRAMEWORK.md` for runtime/storage setup. Hosting uses Cloudflare Worker, D1 and Drizzle. The interactive product is vanilla HTML/CSS/JS; the shell uses Vinext/React.

## Handoff

- `docs/LAUNCH-AUDIT.md`: audit, impact-ordered plan, status and first metric per rule.
- `docs/FUNNEL.md`: implementation, events, test walkthrough and live-billing blockers.
- `docs/VERIFICATION.md`: checks and limits observed for this release.
- `launch/00-calendar.md`: draft-only publishing sequence.
- `launch/01-reddit.md` through `05-uneed.md`: paste-ready platform kits.
- `launch/FACTS.md`: source-backed facts, unknowns and all placeholders.

No posts, submissions, messages or calendar bookings have been sent. No native iOS build, Apple Health integration, real payment or push delivery is claimed. iPhone Safari and public access remain release gates. `launch.html` is an internal founder blueprint, not a public offer; where it differs, current source and the audit govern.
