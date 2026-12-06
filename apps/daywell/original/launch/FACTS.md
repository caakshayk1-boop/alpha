# Facts and claims ledger

Sources inspected: README, package.json, public/wellness/index.html, launch.html, app.js, super.js, motion.js, dashboard.js, calm.js, circles.js, planner-core.js, server Circle route/service/schema, tests and the newly added funnel files. Original founder blueprint had stale static-only/no-account claims; those were corrected. Do not treat aspirations as implemented features.

| Field | Verified fact / proposed positioning | Source |
|---|---|---|
| Name | Daywell | UI title/brand |
| Current URL | https://daywell-akshay.ca-akshayk1.chatgpt.site — owner-private, not a launch-ready public demo | Sites metadata |
| Pitch | Small wellbeing plans for the day you actually have | Paraphrase of implemented time/energy flow, not outcome evidence |
| Problem | Friction from maintaining several routines when time/energy are limited | Founder hypothesis in launch.html; customer validation unknown |
| Intended audience | Busy adults seeking lighter daily wellbeing habits; initial English-first positioning | launch.html; audience is proposed, not observed customer demographics |
| Top feature1 | Goal/time/energy personalised saved plan and routine start | onboarding.js, funnel-core.js, activation.js |
| Top feature2 | Daily paired progress widgets, manual logs and calendar/ICS | dashboard.js, app.js, calm.js, planner-core.js |
| Top feature3 | Authenticated Circles with follow/membership and selected sharing controls | circles.js, app/api/circles/route.ts, server service |
| Stack | Vanilla HTML/CSS/JS UI; Vinext/Vite/React hosting shell; Cloudflare Worker; D1/Drizzle for Circles; browser-local journal | package.json, hosting config, routes, app.js |
| Pricing now | Free current core; no live billing | launch.html, launch-config.js |
| Proposed Plus | USD24/year or3.99/month, not sold; requested29.99 conflicts | launch-config.js preserves previous launch.html proposal |
| Numerical product facts | New plan choices2/5/10 minutes;3 goals;3 energy options. Savings23.88/year vs12 monthly payments, rounded50%. Sandbox pack3 worksheets for1.99USD; actual per-unit0.663333…USD, rounded display0.66 | funnel-core.js, launch-config.js |
| Business numbers | Users, payers, revenue, spend, elapsed build time and retention not established by repo | Must be supplied or explicitly marked not measured |
| Not implemented | Native iOS, automatic steps, Apple Health/wearable sync, live payments, production credit ledger, push reminders, clinical outcomes | Source audit |

## All placeholders to fill

- `{{PUBLIC_DEMO_URL}}`: public usable URL verified signed out. Do not paste the current private URL as if it were public.
- `{{DEMO_VIDEO_URL}}`: real accessible recording; optional asset, omit if not made.
- `{{MAKER_PRODUCT_HUNT_HANDLE}}`: actual maker account.
- `{{BUILD_DURATION}}`: truthful elapsed work period; distinguish calendar time from work hours.
- `{{METRICS_AS_OF_DATE}}`: date for the verified business figures.
- `{{VERIFIED_BETA_USERS}}`: defined unique users and source, or “not measured”.
- `{{VERIFIED_PAYING_USERS}}`: verified paying users, or “not measured”; do not infer0from missing integration.
- `{{VERIFIED_MRR_USD}}`: recurring monthly revenue in USD with definition/source, or “not measured”.
- `{{VERIFIED_MONTHLY_COST_USD}}`: actual costs and period, or “not measured”; free core does not mean zero operating cost.
- `{{UNEED_LISTING_URL}}`: only after acceptance/listing; not a prerequisite for submission.
- `{{SUPPORT_EMAIL}}`: founder-owned tested support inbox.
- `{{OPERATOR_LEGAL_NAME}}`: actual operator for finalized policies.
- `{{GOVERNING_LAW}}`: appropriate reviewed contractual jurisdiction, not guessed from MYT timezone.

The last two are release-policy handoff fields, not claims to put in a launch post. No customer testimonials, growth percentage, clinical benefit, ranking, traffic uplift or conversion result has been invented.
