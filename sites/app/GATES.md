# Writbook · open gates

Questions this build does not answer by assumption. Each stays open until the named person decides it.

| id | question | why it matters | who decides | state |
|---|---|---|---|---|
| G1 | SEBI: does the app, as built (educational, paper only, the user's own rules, no recommendations), need registration or fall under the research analyst or investment adviser rules? What wording does the consultant require? | Public launch and charging are held until the written opinion and a registration path exist. | AK with his SEBI consultant | open · `flags.public` and `flags.payments` are false |
| G2 | NSE data: is showing end-of-day levels, the market gate and paper results derived from NSE bhavcopy and index data allowed for this use, and for a paid product later? | The build only reuses data the live sites already show. No new source was added. | AK (licence check) | open |
| G3 | Yahoo-sourced prices used by the existing engines (paper tracker): are terms compatible with display in this app and with simulation use? | Same as G2 for the second source. | AK | open |
| G4 | Simulation use: may engine paper results be shown as "paper proof" in a public product, or only privately? | The Prove room shows the system's paper books. | AK with consultant | open |
| G5 | R1 personalisation line: onboarding sets only the user's own limits (max open, risk share, check-in time). Does the consultant agree this is not personalised advice? | The line between a rule the user sets and advice. | AK with consultant | open |
| G6 | `sites/app` is not yet an npm workspace, to keep the lockfile unchanged without a local install. It resolves packages from `sites/node_modules`. | Launch prep should add it to `sites/package.json` workspaces and refresh the lockfile. | engineering, at launch prep | open |
| G7 | The NSE holiday list in `apps/tripwire/src/calendar.ts` covers 2026 only; from 2027 every weekday counts as a session. | Streaks and staleness would count holidays as missed sessions. | engineering, before 2027 | open |
| G8 | Astro's island hydration needs `script-src 'unsafe-inline'`. Styles are strict (`style-src 'self'`). | A tighter CSP needs hashes or a different hydration path. | engineering | open |
| G9 | Cloudflare Access for `sitout-preview`: switched on by AK, who also sets `ACCESS_TEAM_DOMAIN` and `ACCESS_AUD`. Until then the Worker answers 403 to everyone. | The preview must not be public. | AK | open |
| G10 | Google Play, if the beta ships there as an app: a new personal developer account must run a closed test with at least 12 testers opted in for 14 days in a row before production access can be requested. Finance-category apps also face Play's financial-features declaration. | Sets the earliest Play date. The web beta needs none of this. | AK (account, testers, declarations are his) | open · nothing submitted |
| G11 | Beta counts (`/api/t`): the app sends a screen name, the build, and for an error a cleaned 160-character message. No cookies, no identifiers, nothing the user writes; off under Do Not Track or GPC. Cloudflare may still log the request address under its own terms. Does the consultant or a privacy adviser want more in the notice (India's DPDP Act), or the counts off for the beta? | Telemetry is the one thing the app sends. | AK, optionally with an adviser | open · `flags.analytics` is true, the notice is on the legal page |
| G12 | Invite list: the beta has no signup. The Cloudflare Access policy on `sitout-preview` is the invite list (each invited email added there by AK). | Adding a tester is an access change, so it is AK's step. | AK | open · nobody invited |

| G13 | Launch decisions D1–D6: see `LAUNCH.md`. Decided 13 Dec: D1 prices ₹249 a month or ₹1,999 a year; D3 `writbook.askakshay.com` (not attached); D4 all three Pro items kept; D5 name Writbook (lawyer's search still needed); D6 App Store skipped for now. Open: D2 GST wording, deferred by AK. | S5 (pricing page) waits on D2. | AK | open: D2 only |

Flags live in `configs/app.json`: `public` (indexing, preview-only state switcher), `payments` (no payment code exists), `beta_invite`
(the "invite beta" label), `analytics` (the beta counts in G11), `pricing_page` (builds /pricing/; off, see LAUNCH.md S5).

Beta checks (Phase B2), run on every push by `scripts/quality.mjs`: axe-core with no serious or critical violation (phone light and dark,
desktop), visible focus on the first Tab stops, no overflow; speed on a throttled mid-range phone (4x CPU, slow 4G) within LCP ≤ 2.5 s,
CLS ≤ 0.1, blocking time ≤ 300 ms and ≤ 90 KB gzip JavaScript per screen; and the offline shell with the server really stopped. Results
are in the run summary and `shots/quality.json`. Offline covers screens opened at least once on that device; a screen never opened shows
the offline page.

Note on wording: the disclaimer avoids the word "recommendation" because the page check bans it everywhere, negations included. If the
consultant's required disclaimer uses it (G1), the check gets a named exception for that exact sentence, not a looser rule.
