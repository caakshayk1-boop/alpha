# Source-backed launch facts

Audit date: 29 October 2026. Original source commit: e458e44a2baf39c1f62bad6286365dbfcf713da1; updated implementation is in this package. The original repo had no README/pricing docs; the prior source handoff README was inspected and copied, then updated. Copy is grounded in the actual source, not user-count guesses.

| Fact | Evidence |
| --- | --- |
| Name: Tempo; existing line: “Your day. Your pace.” | dist/index.html title/footer |
| Current hosted URL: https://tempo-fit-akshay.ca-akshayk1.chatgpt.site | Sites metadata; owner-private, not an open public demo |
| Pitch: browser-local home-workout planning, lessons and guided sessions | dist/pro.js, academy.js |
| Problem: choosing a manageable home-workout starting point and understanding movements | Product intent in onboarding and lesson copy; not independently validated market demand |
| Intended audience: adults seeking beginner/general home fitness; also returning exercisers | pro.js questions, safety filters; not a proven customer segment |
| Top feature 1: 18-question preference-filtered plan and freestyle selection | questions/moves/personalIds in pro.js |
| Top feature 2: 20 lessons, simplified movement sketches and photo pairs for 3 exercises | moves in pro.js; illustration/photoMoves in academy.js |
| Top feature 3: guided work/rest sessions, feedback journal and editable routines | academy.js session and routine functions |
| Three four-week programme structures | academy.js programs; these are structures, not automatic progression |
| Stack | Buildless HTML/CSS/vanilla JS, SVG, localStorage; host provides private sign-in. No npm framework or model inference |
| Actual price | Free beta; free Pro preview; no live billing |
| New proposed price | USD $29.99/year versus $3.99/month; test only. $17.89/37% saving vs 12 monthly payments |
| New flow | Three-choice planning preview, then pricing review, then full suitability setup/Day-0 actions. Not a medical plan in 60 seconds |
| Metrics | No verified registered-user, WAU, MRR, retention, conversion or build-duration evidence |

## Every placeholder to resolve
- {{PUBLIC_DEMO_URL}} — a public tryable URL; the current owner-private URL does not qualify.
- {{FOUNDER_MOTIVATION}} — your real personal reason, in your own words.
- {{BUILD_DURATION}} — your actual elapsed/working time; specify which.
- {{METRICS_AS_OF}} — date and consistent observation period.
- {{REGISTERED_USERS}} — verified count, or explicitly “not measured; no standalone registration.”
- {{WEEKLY_ACTIVE_USERS}} — measured unique active users and definition, or “not measured.”
- {{MRR_USD}} — verified recurring revenue, or “not measured; billing not live.” Do not infer zero from absent records.
- {{D7_RETENTION}} — measured cohort retention with denominator, or “not measured.”
- {{SUPPORT_EMAIL}} — address you actually monitor for this product.
- {{PRODUCT_HUNT_URL}} — real page after you create/publish it; omit until then.
- {{UNEED_LISTING_URL}} — real accepted listing; omit until then.

Keep placeholders in drafts until verified. Do not post literal placeholder strings. Do not invent testimonials, outcome claims or native-platform availability. Legal operator identity/jurisdiction and production pricing approval are blockers described in docs, not fabricated company facts.
