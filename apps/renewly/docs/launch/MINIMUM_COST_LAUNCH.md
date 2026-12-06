# Renewly — minimum-cost launch and scale decision plan

2026-10-05. Planning document, not a newly implemented release. USD before taxes. Provider baselines are from the official sources linked in COST_AND_PRICING.md; recheck before paying. Estimates exclude developer labor, Claude/API coding costs, devices, legal review and taxes unless explicitly listed.

## Recommendation

**Cheapest useful option: Android-first, device-local manual reminders, no account required.** Reuse the existing local notebook and domain engine; implement actual native local notifications and safe backup/import before release. Hide cloud/capture/billing promises until those paths are tested.

This is a deliberate product-scope change from the existing server-reminder-first architecture, not a feature already working. Founder approval and an architecture decision are required before implementation. It trades away cross-device sync and centrally monitored delivery to avoid monthly backend cost. If recovery/cross-device access is essential from day one, select the $25/month cloud option instead.

Do not launch the current demo as-is: it explicitly does not schedule notifications. Store screenshots, privacy notices, labels and onboarding must describe the selected real release rather than synthetic/demo behavior.

## Scenarios at a glance

| Scenario | Cash minimum | Monthly infrastructure | What users get | What remains absent | Estimated work from current code |
|---|---:|---:|---|---|---|
| 0. Research/browser demo | $0 with existing hardware/tools | $0 | Demo list and workflow, interviews | Native delivered reminders/store release | Ready for demos now; 2–5 days to organize research |
| A. Android local reminder beta | $25 Play registration if not already owned | Potentially $0 within build/static-host allowances | Manual items, on-device offline persistence, real local reminders, exports | Accounts/sync, server recovery, AI/email/OCR, purchases | 3–6 focused engineering weeks + testing/store access |
| B. iOS + Android local reminder beta | $124 initial store enrollment baseline | Potentially $0; Apple $99 annual renewal | Same utility on both platforms | Same exclusions as A | 4–8 focused weeks + store review |
| C. Cloud manual reminder beta | $25 Android or $124 both stores | About $25–45 for lean one-project backend + auth email allowance | Accounts, tested cloud persistence, server reminders/recovery | Automated capture and purchases until completed | Existing estimate 6–12 focused weeks + approval |
| D. Cloud capture + paid Plus | Store fees + reviewed service setup | About $50–100 lean planning budget at modest usage | Sync, working OCR/email/docs, real purchase/restore | Sharing/multi-region until later | C plus roughly 3–8 weeks; integration uncertainty |
| E. Broader production setup | Store fees + additional instance/provider costs | Earlier $140–220 budget scenario | Hosted staging, paid build plan, extra monitoring/reserves | Still no automatic guarantee of readiness | Buy only when workload/team requires |

Ranges are alternatives, not guaranteed completion dates. Scenarios A/B are cheaper partly because they remove unfinished integration work; faster does not mean production security or native testing can be skipped. Store identity checks/rejections and account-specific closed testing may add time. Nights/weekends take longer than focused full-time work.

### Minimum cash for the first three months

- Android local: **$25** enrollment, assuming no domain, existing device and free build/static-host allowances.
- Both-platform local: **$124** baseline enrollment.
- Android cloud: **$100–160** = $25 enrollment + 3×$25–45 backend/email assumptions.
- Both-platform cloud: **$199–259** = $124 enrollment + 3×$25–45.
- Domain optional: estimated $10–25/year. Use a commercial-permitted free hosting subdomain for privacy/support pages if acceptable.

These are infrastructure/store minima, **not total project cost**. Labor/tools/devices and any needed legal/security work are separate. Free allowances can change or run out. A legal review reserve is not a monthly SaaS bill; do not pretend legal obligations disappear at small download counts.

## The local reminder mechanism (A/B)

1. User selects starter obligations, confirms dates/timezone and grants permission after seeing useful items.
2. Validated records persist in an account-free local store. Add encryption/app-lock threat review for sensitive fields, or exclude policy/passport identifiers and retained documents from this lean version.
3. Domain creates future calendar-based reminder instants; an adapter combines items into one logical digest per device/local day.
4. Schedule only a bounded rolling horizon using platform-supported notification APIs. Store identifier/version mappings so edit/renew/delete cancels and replaces the correct scheduled digest.
5. On launch/foreground, check permissions, timezone, schedule health and the horizon; refresh safely without duplicate reminders.
6. On action, update the local item once using an operation ID, append history and refresh the schedule.
7. Offer real export AND validated import/restore with preview and duplicate/conflict handling. Clearing/uninstalling the app can erase local data; disclose this plainly.

### Limits that must be visible

- OS limits differ: iOS has a bounded number of pending notifications; Android alarm/permission/battery behaviors vary. Verify current platform/Expo documentation and actual device behavior; do not assume unlimited scheduling.
- A rolling horizon requires refresh. If a user never opens the app after its scheduled horizon, later reminders can stop. Show the scheduled-through date and a calm health state; validate a reasonable horizon before promising year-long reliability.
- Push/local scheduling does not guarantee exact display time; the OS/user settings can suppress or defer delivery.
- Force-stop, revoked permissions, clock/timezone changes, reboot and reinstall must be tested. Background refresh is opportunistic—not a guaranteed scheduler.
- Do not run server and local reminders for the same items later without an explicit source-of-truth policy; otherwise users get duplicates.
- No central delivery heartbeat or provider receipts for local-only mode. Aggregate anonymous bug reports cannot prove every reminder arrived.

If these tradeoffs don't meet Renewly's date-safety promise, don't disguise them. Choose cloud delivery or narrow the supported reminder horizon transparently. Local-only is a valid lean utility, not equivalent to a resilient synced service.

## Minimum setup and resources

| Need | Local version | Cloud version | Why |
|---|---|---|---|
| Developer/tools | One competent engineer, Claude assistance, existing computer | Same plus Supabase/transport work | AI reduces typing, not verification |
| Android hardware | One physical Android plus preferably another OEM tester | Same | Browser cannot test alarms/permissions/battery |
| iPhone | Only if shipping iOS | Required for iOS release | Real locked-device scheduling and actions |
| Store account | Play $25; Apple $99/year when selected | Same | Official distribution, ownership verification |
| Build service | EAS Free while quotas suffice or local compatible tooling | Same initially | Paid EAS isn't required merely for launch |
| Public notices/support | Static privacy/support/deletion info on commercial-permitted host | Same + cloud-data disclosures | Store/user obligations |
| Domain | Optional initially | Optional initially | Branding, not a reminder requirement |
| Backend | None | One Supabase paid production project | Sync, server schedule and recovery |
| Auth SMTP | None | Production-appropriate provider/configuration | Don't depend on restricted development mail for users |
| AI/OCR/email inbox | Deferred | Deferred until validated demand | No spend for unavailable differentiators |
| Paid billing | Deferred | Add only with verified paid functionality | No fake Plus unlock |
| Ads | None | None initially | Founder-led recruitment is cheaper and higher signal |

EAS Free's previously read allowance was 15 Android + 15 iOS builds, with low-priority queues. Treat allowance period/current terms as a vendor check, not a promise of unlimited builds. Vercel Hobby is not the recommended commercial free host. Static hosting must permit this use and apply privacy/security settings. Hosting choice has not been made or deployed here.

## Why a paid backend may be worth $25 before 1,000 downloads

Supabase Free can pause after inactivity and does not provide the same production backup posture. Reminder reliability is the reason to pay—not popularity. One paid production project with local staging avoids buying a second hosted instance. Keep manual beta data small and avoid retaining files; use measured quotas/alerts.

Default lean cloud budget: Supabase $25/month + $0–20 assumed SMTP/basic monitoring = **$25–45/month**, within included usage. Transport implementation, workload and privacy contracts still matter. Free push transport alone is not the entire operating cost.

## Scale from actual workloads—not download milestones

Track installs separately from monthly active users, confirmed items, eligible reminders, retained file bytes, model calls and support tickets.

| Situation | What to do | Upgrade trigger, not just count | Indicative infra scenario |
|---|---|---|---|
| 0–50 testers | Local utility or small cloud beta; personal onboarding | Any wrong date, missing schedule or privacy incident stops expansion | A or C |
| 1,000 total downloads, 100 monthly users | Keep same stack if healthy | Sync requested repeatedly, platform horizon unacceptable, support burden | A stays potentially $0 monthly; C stays about $25–45 |
| 1,000 monthly active users, manual items only | Load-test morning delivery; monitor DB/query/queue latency | Backlog/delivery SLO or CPU/connection/storage budget breach | Often same paid base possible; measure before claiming |
| 1,000 active users, capture enabled | Meter extraction, storage/egress and job recovery | Sustained paid capture demand, billed usage, failed jobs | Lean D ~$50–100 assumption; not a provider capacity guarantee |
| 10,000 active users | Dedicated workload/cost review; paged reads, batching, indexes, support process | Actual saturation or included-quota overrun | Quote compute/usage; no honest flat universal price |
| Multiple countries/languages/team | Review legal regions/translations/access ops | Proven demand and actual contractual requirements | Add projects/regions/build seats only when necessary |

Illustrative manual workload: 1,000 active users × 10 items × 3 pre-expiry offsets = 30,000 planned offsets over those items' cycles, **not 30,000 every month by default**. Monthly vs annual recurrence changes that substantially; overdue policy adds other events. A single morning cohort can be more important than average traffic.

Illustrative AI workload: 1,000 users × 4 extractions/month = 4,000 calls. Using COST_AND_PRICING.md's assumed token/rates gives $7.80/month text inference before retries/vision. This is not a selected provider quote. File retention and support may cost more than inference.

No download count requires microservices, a new server vendor or EAS Production. For a local-first utility, user growth does not itself create backend load—but tester/support, build/update and store-account responsibilities remain.

## Spend/add feature only when these facts are true

- **Cloud:** users demonstrably need account recovery/multiple devices or local scheduling coverage is inadequate.
- **AI capture:** manual entry friction blocks activation and a reviewed capture experiment actually improves it.
- **Inbound email:** users repeatedly forward notices; email processing is more useful than simple manual/text entry.
- **Paid EAS:** quotas/queue times/concurrency delay releases; compare to local builds and occasional paid usage.
- **Hosted staging:** local environment no longer reproduces provider integrations safely; repeated release risk justifies isolation cost.
- **Plus billing:** benefit is working, price demand exists and store/restore/refund behavior is tested. Not simply because downloads reach 1,000.
- **Ads:** retained/activated cohorts and contribution economics support a capped CAC experiment.
- **Multi-region:** legal/customer requirements, not the word “global” in marketing.

## Lean execution schedule

### Route A: Android local beta (estimated 3–6 focused weeks)
Week 1: approve architecture change; notification adapter and horizon/dedupe tests; remove misleading demo/Plus/cloud claims for the release flavor.
Week 2: real permission/actions/renewal/reschedule; safe export/import; device schedule-health screen; privacy/fields minimization.
Week 3: reboot/battery/timezone/large-text/accessibility tests on physical phones; audit remediation; support/privacy pages; signed internal build.
Weeks 4–6: fix feedback, closed beta, actual retained reminder cohort, store submission/access/review. Account verification and policy testing may extend beyond this window.

New Google personal accounts currently need 12 testers continuously opted in for 14 days before applying for production access. Start eligible closed testing as soon as a safe build is available; don't pay strangers for fake engagement or ratings. Internal testers do not automatically fulfill closed-test requirements.

### Route C: cloud beta (estimated 6–12 focused weeks)
Use existing FEATURE_BACKLOG P0 gates: runtime SQL/RLS, exact auth callback, idempotent actions, secure offline cache, preferences, push gateway/batching/health, real restore/delete/native tests. Start user research/store setup in parallel. Do not shorten this to “enter keys and deploy.”

### After live
First 30 days: founder answers support, verifies eligible actions, reviews cost and permission/schedule health weekly. Growth is public checklist + real demo + organic communities. No broad paid marketing until reliability holds. Add capture/sync based on measured pain, not arbitrary download milestones.

## Cost control without false savings

Avoid paid staging, AI, inbound mail, subscriptions, paid build plan, analytics SaaS and custom domain in the local first version. Do not avoid native testing, secure data handling, store compliance or truthful disclosures. Do not promise unlimited/offline synced functionality while charging nothing for a placeholder.

**Single next decision:** approve Android-first local reminder release (A), or choose the lean cloud release (C) because sync/recovery/server delivery is essential. No code or architecture change was performed by this document.
