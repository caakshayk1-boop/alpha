# Renewly — competitor user feedback and lean opportunities

Research date: 2026-10-05. This is an initial qualitative scan, not a representative review census or new implementation. Publicly selected US/English reviews from two products were readable: 10 unique Bobby reviews and 3 TimelyBills reviews. Duplicate HTML copies were counted once. Bobby examples span 2017–2023; TimelyBills includes 2025 and September 2026. Historical requests may have since been addressed. No competitor was tested hands-on.

Other attempted sources did not yield usable review evidence: Rocket Money Play page showed product text but no reviews in the retrieved content; Trustpilot/Capterra returned access errors; Apple's recent-review feeds returned no entries; web search returned no results. Do not extrapolate findings to those products or the whole market.

## Sources

- S1: Bobby US App Store reviews: https://apps.apple.com/us/app/1059152023?see-all=reviews&platform=iphone
- S2: TimelyBills Google Play listing, reviews and developer responses: https://play.google.com/store/apps/details?id=in.usefulapp.timelybills&hl=en_US
- S3: Bobby current listing/release notes: https://apps.apple.com/us/app/bobby-track-subscriptions/id1059152023

Review statements describe user experiences/perceptions, not independently verified bugs or current plan entitlements. Dates below use the source's displayed date; US Bobby dates are interpreted month/day/year. Short quotes retain only relevant wording; reviewers' names/private records are not needed.

## Evidence → interpretation → Renewly opportunity

| Signal | Evidence and date | Type and limits | Proposed response |
|---|---|---|---|
| Keep custom entries free | TimelyBills, Sep 14 2026: user reports inability to type a business name without premium and says “Time to uninstall”; developer Sep 16 points to provider list/suggestions | Pricing/workflow friction; no hands-on verification | Always allow user-defined titles, regardless of catalogue coverage |
| Avoid feature bloat | Same review: “too bloated with features I don't need” | One explicit complaint, reinforced by historical Bobby praise for focused simplicity | Keep list/add/act central; no budget/bank/chat additions |
| Make prices and limits understandable | TimelyBills Sep 14 2026: user says reports became paywalled; developer says Reports remain free and only AI Insights are Pro | Disputed entitlement claim; supports clarity, not proof reports are paid | Show exact Free/paid feature names; never label a basic report as AI to upsell |
| Preserve exact values | Same review objects to rounded category amounts and loss of drill-down | User report; budgeting aggregation isn't Renewly's mission | Keep currency/exact amounts visible; link history to items; don't build a budgeting suite |
| Faster batch setup | Bobby Aug 28 2018: “select all the subscription services first”; user created blank entries then filled details | Historical explicit feature request | Multi-select starter items; unknown dates allowed; edit dates later |
| Dates, not only countdowns | Same Bobby review asks for actual date rather than “2 weeks” | Historical request | Display “15 Sep 2027 · in 14 days”, localized, without ambiguous numeric-only labels |
| Category organization and editing | Bobby Aug 2018 requests categories beyond subscriptions; TimelyBills Sep 2026 requests deletion of unwanted categories | Cross-product organizational signal, not prevalence estimate | Useful fixed starter categories initially; filters; test editable/hideable categories later |
| Know whether it was handled | Bobby Oct 5 2021 asks paid/unpaid and disabling inactive subscriptions; May 2 2023 asks a payment checkbox | Two distinct historical reviewers | Clear handled/renewed history + archive/reactivate; don't infer payment from renewal or perform payment |
| Respect larger screens/accessibility | Bobby Jan 11 2023: user with disability requests iPad/laptop use and sync | One explicit accessibility/multi-device request | Large text and responsive layout now; actual tablet and cloud sync later after demand |
| Sorting control | TimelyBills May 25 2025 asks account sorting; developer acknowledges work | Account sorting != obligation sorting, so adaptation is a hypothesis | Test due-date/category/title sorting instead of building financial accounts |
| Subscription fatigue | Several historical Bobby reviews praise free core/one-time upgrades; May 2023 explicitly rejects subscription proliferation | Self-selected historical sentiment, not willingness-to-pay measurement | Test optional one-time local-only unlock versus recurring cloud/capture benefits |
| Free calendar is a substitute | Bobby Feb 8 2020 review argues Calendar/Reminders already offer familiar organization/sync/sharing | Competitor comparison opinion, not technical audit | Show a demonstrable advantage in setup, history and deadline handling—not just a nicer calendar |
| Automatic wallet/payment request | Bobby review asks for wallet-funded automatic subscription payments | One feature suggestion, outside approved scope | Reject: financial/regulatory complexity, contradicts minimum-cost utility |

S3 lists a Dec 9 2025 update improving long-running subscription notifications. This is **developer maintenance evidence**, not a user complaint and not proof Bobby's current notifications fail. Renewly should still test long-horizon reminders as a safety gate.

## Positive evidence matters

Bobby reviewers also praise simplicity, custom entries, recognizable templates, clear next payments, flexible cycles and useful free functionality. Existing apps already satisfy many users. These reviews validate valued jobs; they do not establish an empty market or an exclusive feature moat.

## What to prioritize for the cheapest release

1. **Reliable reminders + visible schedule health:** required for safety irrespective of review counts. Missing today; keep existing minimum-launch gates.
2. **Free custom names, clear exact dates/amounts:** protect basic utility. Existing domain/manual-entry work covers parts; verify actual screens before changing code.
3. **Batch starter selection with incomplete items:** existing starters/nullable dates are a foundation; inspect and test whether the full multi-select workflow exists.
4. **Handled history + inactive/archive behavior:** renewal/history/closure exist locally; verify labels and preserve history on reactivation. Do not equate renewed with paid.
5. **Simple filtering/sorting and large text:** useful low-infrastructure improvements; implement only after checking current UI and usability evidence.
6. **Optional backup/import:** minimum local-release recovery guardrail, not a direct complaint demonstrated by this sample. Export already exists; tested restore/import is unfinished.

Do not add automatic payments, broad budgets, wallet/bank integration, multi-device cloud, family permissions or AI just because some reviewers request them. Preserve the local-first cost hypothesis until actual target users prove a reason to change it. No features were implemented during this research.

## Pricing hypothesis, not a new commitment

Local features incur development/support costs but not per-user AI/backend consumption. A modest one-time optional local upgrade is worth testing; no specific price is established by old reviews. A cloud/capture subscription can fund genuine recurring cost later. Never offer lifetime unlimited cloud/AI based on evidence that people dislike subscriptions.

## Validation before building a longer wishlist

Recruit 10–15 reachable household operators, not only subscription-app enthusiasts. Ask about their last missed deadline, actual loss, current tool and switching friction. Show three workflows: their calendar, an existing competitor and Renewly. Observe five-item setup, finding the next deadline, recording an action and recovering an export. Don't ask only “would you like this feature?”

Proposed founder decision rule: prioritize a request when at least 5 of 15 participants independently encounter the same task problem and a prototype measurably improves that task. This is a practical gate, not statistically representative market proof. Record real task completion/errors/time and follow up after an eligible reminder; do not claim success from mock screens or download intent.

Next research slice: obtain accessible recent negative reviews from at least three more relevant expiry/subscription apps, using official pages or user-provided exports; inspect dates, developer replies and current product behavior. No bypass of blocked sites. A wider current sample is needed before calling any complaint widespread.
