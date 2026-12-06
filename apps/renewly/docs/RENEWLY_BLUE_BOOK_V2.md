# The Renewly Blue Book — Build, Launch, and Grow

## The living project Bible, version 2

Prepared 2026-10-05. This is an implementation-aware companion to the original 94-page Blue Book, **not an alteration of the original manuscript**. Original PDF and Markdown are preserved under `docs/source/`.

**Product:** Renewly — household deadline assistant.

**North Star:** Renewly exists to stop people losing money to dates they forgot.

**Promise:** One calm record of dated obligations, with warnings early enough to act and facts the user has confirmed.

**Honesty rule:** Existing code, passing local tests, deployed services and observed user outcomes are four different kinds of evidence. Never use one as a substitute for another.

## Contents

1. What we are building—and refusing
2. The person and the wedge
3. The end-to-end user journey
4. The application mechanism
5. The implementation truth
6. What remains to build
7. The build-to-launch roadmap
8. Global without reckless worldwide launch
9. Privacy and reliability as design
10. Distribution and useful virality
11. Cost, pricing and unit economics
12. Deployment, release and operations
13. Founder/Claude Code working protocol
14. Gates and document map

---

## 1. What we are building—and refusing

Renewly is not a generic productivity super-app. Its universal object is an item: a named obligation with a calendar deadline, optional amount/currency, optional recurrence, reminder windows and history. Insurance, road tax, permits, licences, passports, subscriptions, warranties and service dates all fit without separate apps or category tables.

Feature test: does this prevent a missed deadline, improve a date's correctness, reduce entry effort or make action easier? If not, reject it.

Permanently keep bank integrations, automatic payment/renewal/cancellation, broking and renewal-lead sales outside the product. No chat replacement for a faster list. No social feed, streak or badge economy. Household sharing is useful but deferred until permissions can be implemented correctly.

“Addictive” should become “dependable enough to keep”: the best day may be a day the user never opens Renewly because the right reminder reached them.

## 2. The person and the wedge

Primary user: the household operator, carrying dates for themselves and dependants. Their motivation is avoiding a lapse, surprise charge or last-minute search—not playing with AI.

Reachable initial wedge: expat/mobile household operators or car owners in one market where the founder can speak to users. Existing MY/SG/GB/AE/IN country packs are configuration coverage, not proof of local demand or legal clearance.

Before expanding, interview 15 people about actual past misses and current systems. Ask what happened, what it cost, how they found out, what system they created and whether it still worked three months later. Ask permission before recording, and do not request copies of real passports as research material.

Founder-set validation rule: fewer than 6 named costed misses among 15 means rethink the segment/problem. That is a decision discipline, not a statistically validated universal threshold. A compliment or a waitlist click does not establish willingness to pay.

## 3. The end-to-end user journey

| Stage | User experience | What must happen | Failure to avoid |
|---|---|---|---|
| Discovery | “That’s something I forget” | Useful public country checklist or actual workflow video | Generic AI hype or fictional savings |
| Trust | “What happens to my documents?” | Plain data/region/provider explanation, export/delete | Unsupported encryption/residency claims |
| Start | Confirm region/timezone and select essentials | 8–10 relevant starter choices; aim for five useful items | Empty dashboard and cold permission popup |
| Missing date | “I don’t have the letter” | Incomplete item, no invented date | Blocking setup or saving today as expiry |
| Entry | Add title and date quickly | Native date input, optional fields collapsed | 15 fields required for a two-field job |
| Capture | Text/photo/email becomes a review draft | Safe parsing and source comparison; explicit ambiguity selection | Auto-saving a confident guess |
| Quiet use | See list immediately, including offline | Account-safe cached records; obvious sync state | Cloud items disappear at cold start |
| Reminder | One timely actionable digest | Valid schedule, privacy controls, delivery monitoring | Three duplicate pushes or after-deadline shift |
| Action | Renew/Snooze/View from notification | Authenticated idempotent operation | Retry advances two cycles |
| Proof | Next date/history is correct | Original anchor retained; previous/new dates visible | Month-end drift or invented savings |
| Optional Plus | Need less typing/more items | Actual working capture/purchase/restore | Selling a planned adapter |
| Exit | Export/delete without traps | Real records and objects handled as disclosed | “Deleted” UI with retained live data |
| Share | Help someone with a blank checklist | User-initiated public link, no personal fields | Uploading private item data to a growth card |

No step should depend on checking the app every day. Reminder permission is requested after concrete value, and refusal is respected.

## 4. The application mechanism

### Dates and money
Expiry is a plain Gregorian date. Reminder local wall time is resolved in an IANA timezone to a UTC instant. Calendar-day subtraction never uses a fixed 86,400,000ms shortcut. DST gaps move to the first valid instant; overlaps choose earlier. Quiet hours move forward. Pre-expiry warnings may not be quietly moved after expiry.

Monthly recurrence clamps a 31st to February's last day, then returns to the 31st in March using the original anchor. Long-lapsed renewals advance to after today. A passport-style one-off requires a replacement date or closure, not a fictitious recurring term.

Money is integer minor units + ISO currency with the correct exponent. No float persistence, no bare `$`, no combined mixed-currency total. Display locale is presentation, not permission to guess a source date.

### Saves and reminders
UI validates → Auth/RLS validates ownership → database transaction writes item/history/materialized reminders → durable outbox claims one logical digest/user/local-day → gateway attempt/receipt → optional observed open/action → idempotent renewal replaces pending reminders.

Provider receipt is acceptance, not necessarily a displayed notification. Exactly-once external delivery is not guaranteed by a Postgres lock. Record ambiguity and reconcile; don't resend blindly. A bounded batch worker and heartbeat/backlog alert are critical—the current single-digest endpoint needs throughput work before scheduling at scale.

### AI and capture
AI has one optional job: unstructured source → structured candidate. Code decides arithmetic/scheduling; human confirms facts. On-device OCR and text-PDF reading should precede costly vision. Strip boilerplate, select relevant windows, cap input and dedupe by user/hash before spending. Unknown fields stay unknown; issue date + duration must be computed by deterministic code if used at all.

Email is untrusted external input: authenticated provider gateway, opaque rotatable token, MIME/size/rate/replay controls, durable processing and candidate inbox. A generic signed-text endpoint is not a live email address.

## 5. The implementation truth

The existing workspace contains Expo mobile screens, a framework-free tested domain package, a static Next landing page and Supabase migrations/Edge Functions. Local CRUD/recurrence, persistence and ambiguous text confirmation have browser evidence. Five country packs exist. JSON/CSV/ICS export exists. Light/dark appearance and reduced-motion infrastructure exist; complete native accessibility/localization review does not.

Recorded baseline: **132 domain tests**, **12 mocked Edge tests**, **5 browser checks**; source typecheck/lint/build/Expo web export passed. These are historical checks from the recorded build, not a claim every future version is green.

Cloud notebook adapter and security policies are implemented but live SQL/Auth/storage/provider integration is unverified. Cloud records are memory-only; only local demo data survives offline restart. Push transport, registration/actions, email routing, OCR/PDF ingestion and purchases require more code. Dependency audit reported 30 findings requiring reachability/remediation review.

The original “80% one-go” instruction was an aspirational execution brief, not a measured completion percentage. Do not sell this as 80% production-ready. Define completion by tested journeys.

## 6. What remains to build

### Essential before real reminder beta
Database runtime/security proof; correct auth callback; replay-safe cloud actions; safe persistent cloud list; user reminder preferences; push registration/gateway/receipts; bounded sweep throughput; inline actions; privacy display control; snooze/DST/overdue policy tests; backup/delete drill; dependency review; feature flags; minimum privacy-conscious metrics; native entry/accessibility checks.

### Before paid capture launch
OCR/text-PDF parsing; trusted private uploads and viewer; preprocessing/hash dedupe/cost controls; recoverable native email ingestion and candidate inbox; token rotation; store purchase/restore/verified entitlements; quota/cap parity; real support/waitlist path.

### Worth experimenting with later
CSV import, cancellation-notice/act-by date, native share-sheet capture, private early-renewal summary, OS widget and blank checklist sharing. These are ideas, not already implemented. Notice periods belong to user-provided contractual facts, not inferred legal advice.

### V2
Household sharing needs its own permission model: item ownership, invitations, assignments, access revocation, conflicting edits, exported data and deletion rules. Global region-routing and additional translated languages require demand/contracts; fact-only document comparisons need careful product review.

Detailed IDs and acceptance evidence: [FEATURE_BACKLOG.md](launch/FEATURE_BACKLOG.md).

## 7. The build-to-launch roadmap

Use gates, not a fictional fixed 30-day promise. Illustrative planning range after selecting providers: **6–12 focused engineering weeks for a safe manual reminder beta**, then **another 3–8 weeks for capture/billing**, with overlap possible. These are rough workload assumptions; solo evenings, unfamiliar native APIs, security fixes and store review can lengthen them. Reestimate after database/device work. Founder labor is a cost even when no salary is paid.

| Phase | Work | User/business evidence | Exit decision |
|---|---|---|---|
| 0: validate + audit | Interviews, exact wedge, local DB proof and current test baseline | Real costed misses, no unresolved architecture surprise | Continue or change segment |
| 1: complete core | Auth/caching/idempotency/preferences/security | Cold start, two users isolated, repeat action safe | Core can hold real data |
| 2: real reminders | Push/actions/batching/health/device QA | Controlled locked-device reminders and acts | Free private beta eligible |
| 3: private beta | 20–50 personally onboarded users, support, fixes | Five useful items + one relevant action per milestone user | Expand cautiously or pause |
| 4: capture + money | OCR/email/candidate inbox/purchases/retention | Real capture/purchase/restore/deletion flows | Paid package eligible |
| 5: public launch | Legal/store/infra approvals, truthful assets | Production smoke + rollout signals | One-market GA |
| 6: compounding | Source-reviewed content, user feedback, cost review | Retained eligible reminder cohorts | Second market/language only if justified |

Start store enrollments early so verification/testing doesn't surprise you. Current new Google personal-account rules require 12 opted-in closed testers continuously for 14 days, followed by production-access review. That clock is external, not an engineering task that an AI agent can skip.

Parallel work makes sense for independent domain/backend/UI tasks with agreed contracts. Integration, evidence and ownership still need one responsible reviewer. Do not delegate “make it production” to ten agents without a shared definition of success.

## 8. Global without reckless worldwide launch

One model; localized labels, currency, timezone, starter offsets and translation catalogues. Country packs must stay declarative. Use generic, non-advisory labels and editable offsets. ISO date storage avoids travel-induced expiry changes.

English-first is acceptable if disclosed and demand warrants it. Five English starter packs are not five translated experiences. Complete catalogue coverage, plurals, pseudo-localization, RTL and 200% text before claiming language support. Confirm actual Intl behavior on mobile runtimes.

Region-pinned DB is not a guarantee every subprocessor stays in that region; model/email/push metadata may cross regions. Document and review transfers. Start with one reviewed production region/territory cohort, not premature distributed complexity.

Store-localized prices need purchasing-power research and actual products. Do not convert obligations between currencies; no invented exchange-rate savings chart. Non-Gregorian/uncertain documents should request manual confirmation unless conversion is explicitly supported and tested.

## 9. Privacy and reliability as design

What is necessary to warn about the date? Store less. Full document retention is opt-in. Default can be extract-and-delete once ingest exists. Private bucket, owned metadata/path, 60-second signed URLs, short retained job inputs and genuine object deletion.

Native Auth secrets in OS-protected storage; web session storage is script-accessible and must be disclosed. Local AsyncStorage is not an encrypted vault. Cloud offline cache must be account-isolated and encrypted before production sensitive-data use.

The in-app privacy view says what is stored, where, who/which providers process it, retention, how to export/delete and how to contact support. Do not say “only you can read it” merely because RLS exists; privileged operators/service keys may have access unless end-to-end encryption actually removes it.

In-app account deletion and required external request routes must meet store rules. Backup expiration differs from immediate live-data deletion; disclose both. Review actual model no-training/retention agreements rather than guessing.

Wrong date, cross-user leak or stalled scheduler is a launch-stopping problem. Delivery outages should not be hidden behind a cheerful toast. Native push permission refusal is respected; app UI remains usable and warns calmly about missing delivery.

## 10. Distribution and useful virality

### The memorable story
“Life has dates. You have better things.” Emotional positioning.
“One place for the dates that cost you when you forget.” Practical explanation.

Lead with actual situations: a passport found too late, insurance expiry buried in email, cancellation notice earlier than the renewal date. Explain facts; don't exaggerate fines or outcomes.

### The shareable object
A blank source-reviewed country checklist is useful independently of the app. Reader shares it; recipient sees their own obligation; app helps record it; reminder makes the value real. This can compound without exposing anyone's personal records.

Share workflow video only when that exact mechanism works. A manual demo is honest today; an OCR/email instant transformation is not, until implemented. Use synthetic documents, not customer passports or policy numbers.

Household invitations can be a later growth loop after a real access model. Do not use v2 sharing as a v1 promise.

### Why “viral” is not a guarantee
`k = average shares/user × recipient activation rate`. Example 0.3×0.2=0.06, not autonomous viral growth. Count real qualified visits/activated users with uncertainty, not vanity impressions. No fabricated trend or benchmark claims.

Plan: one owned checklist/search channel; one short-video platform; relevant community participation; selective creator/newsletter collaborations. Organic before paid. Product Hunt is a launch moment, not a retention engine.

Ten ready-to-test hooks, experiment calendar, loops and ethical guardrails: [VIRAL_GROWTH_PLAYBOOK.md](launch/VIRAL_GROWTH_PLAYBOOK.md).

### Activation beats attention
Target founder milestone: 20 users each with five useful items and one actual relevant reminder action. This is a proposed operational gate, not a statistically sufficient claim of product-market fit. Report numerator/denominator, eligible recipients and missing delivery telemetry.

D30 app-opening may be low in a working utility; also measure reminder-enabled users with healthy future schedules, early actions and completed renewal cycles. Do not add nags just to inflate a daily-active-user metric.

## 11. Cost, pricing and unit economics

Official baseline read on 2026-10-05: Apple $99/year; Google Play $25 one-time; Supabase Pro from $25/month (two Micro-project example $35 total); EAS Starter $19/month plus usage; Vercel Pro $20/month developer seat plus usage; RevenueCat free up to $2,500 monthly tracked revenue, then 1% of tracked revenue. Recheck at purchase, including tax/eligibility.

Recommended planning budget for a small paid capture launch: **$140–220/month** including illustrative email/monitoring/model allowances and 25% contingency; **excludes** labor, legal/device costs, coding tools, tax, variable store commissions and RevenueCat after its threshold. Private manual beta can be cheaper. Vercel Hobby is personal/non-commercial, not the commercial default. Supabase Free may pause; don't rely on it for deadline safety.

Example three-month self-build launch envelope with store fees/domain, $500–3,000+ review reserve and optional tester/assets allowances: **$1,154–4,609+**, before labor/devices/tax. This is a budget scenario, not a vendor quotation or a guarantee of compliance.

AI token formula: `calls×(inputTokens×inputRate + outputTokens×outputRate)/1,000,000`. Illustrative 1,200 input + 150 output at assumed $1/$5 per million gives $0.00195/call, $7.80 for 4,000 calls before retries/vision. Replace assumed rates with the actual provider bill and measured telemetry.

Test annual pricing rather than declare it right: $29/$39/$49 equivalent in a reference market are hypotheses. Store-localize, then measure paid conversion/churn/support and contribution. A $39 annual example at assumed 15% commission, 3% reserve and $2 variable cost yields roughly $29.98/year contribution; $140–220/month fixed ops require roughly 57–89 payers to cover those ops only. This is not founder income or guaranteed demand, and 15% is not universal store policy.

Full sources, calculations and cash caveats: [COST_AND_PRICING.md](launch/COST_AND_PRICING.md).

## 12. Deployment, release and operations

Local → staging → approved production. Supabase regional DB/Auth/private Storage/Edge; protected hosted scheduler; measured push gateway; store-compliant billing; email gateway if enabled; EAS signed apps and Vercel/commercial static landing.

No key can turn an unfinished transport into a tested service. Migrations must run cleanly, RLS attacks must fail, real devices must receive/action reminders, purchases must restore/downgrade correctly, exports/delete/restore must be proven. Store review and production rollout require founder authorization.

Critical deployment corrections: exact Auth redirect parity; one-digest endpoint throughput before 15-minute scheduling; default Free pause risk; static landing has no signup backend; production public values must not include secrets; DB backup doesn't cover objects automatically.

Complete commands, accounts, environments, secrets, signing, store testing, monitoring and rollback: [DEPLOYMENT_PLAYBOOK.md](launch/DEPLOYMENT_PLAYBOOK.md).

### Weekly founder ritual (90 minutes)
Review reliability/backlog, support messages, eligible reminder action counts, extraction corrections/cost, active/paid cohort trends; publish one useful piece; update the no-list. Incidents are not deferred to the ritual.

Support has three first questions: wrong confirmed date, missing notification, billing issue. Wrong dates are high priority; missing notification requires scheduler/provider/permission investigation; refund policy should be clear and store-compatible.

## 13. Founder/Claude Code working protocol

Founder owns market/operator/budget/provider/legal choices, architecture scope, approvals and user conversations. Claude Code owns implementation/tests/docs inside authorized boundaries. Neither can fabricate external receipts.

Start Claude in existing `renewly/` with `CLAUDE_CODE_BUILD_TO_LAUNCH.md`. It reads the engineering handoff, backlog, deployment plan and this Bible, then executes safe local slices and records actual evidence. Owner explicitly approves remote paid/production actions.

A session closes with: changed paths, decisions, tests actually run, unresolved findings, deliberately omitted work, and the next gate. No completion percentage substitutes for the user journey.

## 14. Gates and document map

**Today:** development build; production No-Go until unresolved gates pass. These docs are launch preparation, not newly implemented features.

- Original 94-page PDF: [source/Renewly-Blue-Book.pdf](source/Renewly-Blue-Book.pdf).
- Original full Markdown: [source/RENEWLY_ORIGINAL_BIBLE.md](source/RENEWLY_ORIGINAL_BIBLE.md).
- Start Claude: [../CLAUDE_CODE_BUILD_TO_LAUNCH.md](../CLAUDE_CODE_BUILD_TO_LAUNCH.md).
- Engineering detail: [../CLAUDE_CODE_FINAL.md](../CLAUDE_CODE_FINAL.md).
- Feature status: [launch/FEATURE_BACKLOG.md](launch/FEATURE_BACKLOG.md).
- Deploy: [launch/DEPLOYMENT_PLAYBOOK.md](launch/DEPLOYMENT_PLAYBOOK.md).
- Cost: [launch/COST_AND_PRICING.md](launch/COST_AND_PRICING.md).
- Growth: [launch/VIRAL_GROWTH_PLAYBOOK.md](launch/VIRAL_GROWTH_PLAYBOOK.md).
- All files: [../LAUNCH_PACK_INDEX.md](../LAUNCH_PACK_INDEX.md).

Protect the moment when a person learns about a date early enough to act. Everything else earns its place by helping that moment happen reliably.
