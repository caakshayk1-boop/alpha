# Writbook · launch checklist (Phase A2)

**Verdict today: NO-GO.** Every launch switch is off, and the SEBI opinion (GATES.md G1) that gates them has not arrived. This file
lists every switch, where it lives, what it does, the evidence that unlocks it, and who flips it. Nothing in Phase A2 flipped any of them.
`test/launch.test.ts` fails if `public`, `payments` or `pricing_page` is switched on, so flipping one is a deliberate, visible change.

## Switches

| # | switch | where | now | what it does when on | evidence that unlocks it | who flips |
|---|---|---|---|---|---|---|
| S1 | Cloudflare Access on `sitout-preview` | Cloudflare dashboard, Workers & Pages → sitout-preview → workers.dev | off (Worker answers 403 to all) | Lets the people on the invite list open the beta | None beyond AK's choice; then set `ACCESS_TEAM_DOMAIN` and `ACCESS_AUD` | AK |
| S2 | Invite list | Zero Trust → Access → the app's policy | empty | Each email added can open the beta (G12) | The tester agreed to try a paper-only beta | AK |
| S3 | `flags.analytics` | `configs/app.json` | on | Screen and error counts, no cookies or IDs (G11) | Already on for the beta; turn off if the G11 notice review says so | AK |
| S4 | `flags.beta_invite` | `configs/app.json` | on | Shows "invite beta" beside "Paper only" | Turn off at public launch | AK |
| S5 | `flags.pricing_page` | `configs/app.json` | off | Builds `/pricing/` into the deployed app (today it only exists in the CI draft build) | G1 written opinion allows charging for this product; tax wording confirmed (D2); prices confirmed 13 Dec (D1) | AK |
| S6 | `flags.public` | `configs/app.json` | off | Drops the page-level noindex and the preview state switcher | G1 opinion and registration path; G2–G4 data and simulation answers; landing wording cleared (G5). **Not enough alone:** `public/robots.txt` and the `X-Robots-Tag` line in `public/_headers` also say noindex, and the Worker refuses everyone without Access. Going public is a reviewed change to all four, not one flag. | AK |
| S7 | `flags.payments` | `configs/app.json` | off | Nothing yet: **this app has no payment code.** Charging needs a separate build (provider, receipts, refunds, tax invoices) after S5 and S6 | G1 registration path in place; payment provider KYC done (AK's step, as for Alpha Pro); refund and grievance policy written | AK |
| S8 | Custom domain | Cloudflare → the Worker's Domains & Routes | none (workers.dev only) | Serves the app on its own address at `writbook.askakshay.com` | D3 and D5 decided 13 Dec; a trademark lawyer clears Writbook; Access (S1) covers the new hostname before it is attached | AK |
| S9 | Play Store listing | Google Play Console | none | The app in Play as a wrapped web app | G10: developer account, 12 testers for 14 days, financial-features declaration | AK |
| S10 | The three live sites | their own repos and workflows | running, unchanged | Redirects from alpha, tripwire and rulebook to the app | AK decides when, after S6; old saved data imports on the same origin only (gate-2 risk) | AK |

The app checks that charging needs S5, S6 and S7 all on at once (`canCharge` in `src/lib/launch.ts`), so no single switch can start it.

## Decisions for AK (none of these is assumed in the build)

| # | decision | what the build does today |
|---|---|---|
| D1 | **Prices: decided.** AK confirmed on 13 Dec 2026: Pro is ₹249 a month or ₹1,999 a year. | Draft shows ₹249 a month, or ₹1,999 a year (about ₹167 a month, 33% less) |
| D2 | **Tax: deferred.** AK chose on 13 Dec 2026 to decide later whether prices are shown inclusive of GST. Consumer-facing prices in India are normally shown inclusive; whether GST applies depends on the selling entity, which the tax adviser settles. S5 stays blocked until this is decided. | No tax line on the draft |
| D3 | **Domain: decided.** AK chose a free subdomain on askakshay.com on 13 Dec 2026 (the zone is already on Cloudflare): first `sitout.askakshay.com`, then `writbook.askakshay.com` once the name changed (D5). Not attached yet: attaching it is S8. | workers.dev only |
| D4 | **Pro list: decided.** AK kept all three on 13 Dec 2026: ledger kept in step across devices, full paper-book history with exports, a weekly discipline review. None is built, so the draft keeps calling them proposed until each one ships. | Shown as "proposed, not built" |
| D5 | **Name: decided 13 Dec 2026: Writbook** (AK's pick from the shortlist below; it replaces the working name SitOut). A trademark lawyer's search is still needed before filing or spending on the name. Not legal clearance. Found: (1) a live Google Play app named "Sit Out: Quit Sports Betting" (Kafra Technologies, updated 1 Dec 2026) that already holds the package id `app.sitout`; (2) a pickleball app called "Sitout" announced as coming soon; (3) Indian marks for "Sit Out" in classes 3 (incense), 5 (pharma, objected) and 43 (restaurants), with none seen in classes 9, 36, 41 or 42, read from a third-party mirror of the IP India register showing its top 100 matches only (the official search needs AK's own sign-in); (4) sitout.com is listed for sale. Risks: a common dictionary word is hard to protect, and the closest app ties the name to gambling. A trademark lawyer's search is still needed before filing. | Configurable, unchanged **New names, first check 13 Dec 2026 (same method, not legal clearance):** shortlist Stillhand (no Indian mark with that name seen; nearest is a software mark "Skillhind", objected; on the web only a small indie tactics game), Writbook (no Indian mark seen; on the web only placeholder text and a notebook seller), Keptbook (no Indian mark seen, but "Keepbooks" is registered for online accounting in class 35, a sound-alike in a nearby field; nothing found on the web). Ruled out: Rulekept (a live trading journal for rule-based traders), Plumbline (an Indian mutual-fund list uses the name), Paperproof (an expenses app on the App Store), Vowline (an invoicing app in Singapore), Holdline (several apps, one a purchase-pause app), Proofbook (a contractor-report app), Tallykeep (too close to Tally), Steadline (a CRM and ERP use it). |
| D6 | **App Store: skipped for now.** AK chose on 13 Dec 2026: web app first, Google Play second. Apple usually rejects apps that are only a website in a wrapper (guideline 4.2), so the App Store waits until Writbook has features that only work on a phone. Nothing is submitted anywhere. | Nothing submitted |

## Built in Phase A2 (all behind the switches above)

- **Landing page** `/welcome/`: one story, discipline-first paper investing. It carries no performance figures on purpose; the paper books stay in Prove with their dates and method, and a results claim on a landing page is for the G1 review.
- **Pricing page** `/pricing/`: built only when S5 is on, or in the CI draft build (`dist-pricing`), which is checked, screenshotted and never deployed. It says "Not open" and "No payment is taken here" while S7 is off. The deployed build's page check fails if a `/pricing/` page appears.
- **Store listing drafts** in `store/LISTINGS.md`: Play short and full descriptions, App Store subtitle and text, all checked against the same advice-word list as the app.

## Name change: what keeps the old name on purpose

The app is called Writbook from 13 Dec 2026 (D5). Everything a person sees says Writbook: the header, the installed-app name, the store drafts and the ledger download (`writbook-ledger-<date>.json`). These internal names keep `sitout` on purpose, because no one sees them and changing them would break things:

- Storage keys `sitout:decision-ledger/1`, `sitout:ledger`, `sitout:probe`: renaming them would hide every ledger already saved in a browser.
- The preview Worker `sitout-preview`: renaming it makes a new Worker without the Access setup.
- The build variable `SITOUT_PRICING_DRAFT`, the offline cache name and the telemetry log key.
- "Sit out" as an action (choosing not to act) stays: it is the idea, not the brand.

## Steps for public launch, in order (each needs AK's yes when its turn comes)

1. G1 written opinion and registration path received; any wording it requires goes into the footer, legal page and listings as exact sentences.
2. G2–G4 data answers received; anything not allowed is removed from See and Prove.
3. D2 decided (D1, D3, D4, D5 and D6 decided 13 Dec; D2 deferred by AK on 13 Dec); Writbook cleared by a trademark lawyer.
4. S8 domain added; S1 stays on until step 6.
5. Beta runs with S2 testers; for Play, G10's 12 testers × 14 days runs in parallel.
6. Public change reviewed as one diff: S6 plus robots.txt, `_headers` and the Worker's Access check.
7. Only then, and only if G1 allows charging: a payments build (S7), then S5.
