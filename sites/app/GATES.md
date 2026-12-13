# SitOut · open gates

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

Flags live in `configs/app.json`: `public` (indexing, preview-only state switcher), `payments` (no payment code exists), `beta_invite`.

Note on wording: the disclaimer avoids the word "recommendation" because the page check bans it everywhere, negations included. If the
consultant's required disclaimer uses it (G1), the check gets a named exception for that exact sentence, not a looser rule.
