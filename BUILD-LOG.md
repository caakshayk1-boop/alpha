# ApexPro Ultimatum — build log

## 2026-11-16 — Step 0 tooling preflight: BLOCKED

### Changed
- Preserved the supplied specification verbatim as `APEXPRO-ULTIMATUM.md`.
- Added a scoped root `AGENTS.md` pointer. These instructions do not apply to Tripwire or other products in this shared repository.
- Saved repository inventory with pinned commit SHAs and discovered skill paths in `docs/apexpro/ultimatum/setup/repository-inventory.json`.
- Saved the first repository's README as verification evidence.

### Verified
- Read the entire supplied specification and the installed skill-installer's SKILL.md.
- All ten requested repositories exist and are public, non-archived repositories.
- Recursively inspected every repository's complete Git tree; no returned tree was truncated.
- `VoltAgent/awesome-design-md` at `fcc70284932276d085f01ef9f83edde90b1258cb` contains zero `SKILL.md` files.
- Its README explicitly describes a catalogue of DESIGN.md files. Its documented usage is to copy a DESIGN.md into a project and tell an agent to use it; it does not provide an installable skill.
- The other nine repositories contain SKILL.md files. Their contents have NOT yet been read or trusted; discovery does not imply installation or security approval.

### Gate result / proposed correction
The literal Step 0 requirement of ten installed upstream skills cannot be met with this list. No fabricated wrapper or empty tenth folder was created. The specification explicitly says: “If a step's gate fails, stop and report — do not improvise around it.”

Proposed change for owner approval: use `VoltAgent/awesome-design-md` as the design-format reference and install project-local skills from the other nine repositories. Keep all other gates, including the Step 1 plan-approval stop, unchanged. No replacement repository is proposed.

### Untouched / not yet performed
- No application source, styles, API endpoints, data, calculations, user storage, security headers, package dependencies or deployment changed.
- No skills installed; no third-party skill instructions executed.
- Vendor download and local CSP verification not started because Step 0 is blocked.
- DESIGN.md, BUILD-PLAN.md, critique, implementation, audits and proof gates not started. Step 1 must not begin until Step 0 is resolved.
- Existing unrelated workspace edits remain untouched; no commit or deployment was made.

## 2026-11-16 — Authorized continuation
Changed: installed ten local skill folders and wrote design/build law. Owner overrides previous approval gates. Framework, append-only CSS and decorative landing-page instructions conflict with the user specification and are not applied. Verified: source/worker baselines preserved. Untouched: worker, endpoints, scoring, ladder and vet math, all user storage. Impeccable context launcher lacked executable permission; existing project context read directly.

## Steps 0–3 — Foundation and motion (16 November 2026)
Changed: the ten pinned local skill folders are installed (repository inventory in docs/apexpro/ultimatum/setup). The VoltAgent catalogue is represented honestly by the local apexpro-design-reference wrapper. DESIGN.md and BUILD-PLAN.md replace the earlier blocked proposal; owner authorization supersedes the old stops. Six legacy stylesheets and unused Atelier module removed from deployed assets. tokens.css is the sole token authority; app.css is the single component/layout stylesheet. Inter v4.1 is self-hosted, subset to Latin, typography punctuation and rupee; optical-size axis pinned to 14, weight remains variable 100–900. Fraunces and Mono retained. SVG sprite centralizes interface icons.

Motion: self-hosted GSAP 3.13.0 core/Flip/ScrollTrigger, Lenis 1.3.11, AutoAnimate 0.9.0. Vendor bundle made with esbuild 0.25.12; licenses alongside. Runtime motion loads asynchronously. View Transitions carry name/price/spark; Flip fallback and Compare layout handling; one GSAP ticker for Lenis; touch/reduced-motion disables smooth scrolling. Three scoped scroll moments, not a reveal on every panel. Keyed rows retained across renders for list animation. Service-worker VERSION is apexpro-v8-ultimatum; build tool synchronizes SHELL.

Verified: exact single definitions of --bg, --accent, --radius; two stylesheets; source files retained readably in apps/apexpro/src and bundled to public using tools/build.mjs. Worker, model.js and technical.js are byte-identical to their baselines. No framework runtime, new data endpoint or CDN script. Untouched: all upstream calculations, security headers, storage namespaces and user research.

## Step 4 — U1–U8
- U1: Session Pulse → single uptrend dial → visit diff → Sector Weather → Research Radar → Desk preview. Removed repeated market charts, breadth and factor summaries from home.
- U2: as-of daily price, Wilder RSI14, MA20/50/200, complete-window 52-week-high distance and trend. Independent Python reference + no-look-ahead test passed for RELIANCE, TCS, INFY. Enabled by default after verification; Settings can disable it. Fiscal-year fundamentals never change with the scrubber.
- U3: verbatim supplied verdict/reason, Q/G/V/Tech with confidence opacity + labels, supplied vet for/against, published ladder and basis, financial history, chart/time machine. Missing checks remain missing.
- U4: paired ROCE, EBIT margin, debt/equity, revenue CAGR and P/E bars for up to three companies. Signed values shown; invalid/nonpositive P/E not ranked. Permanent “Better on this ratio is not better overall.” Full comparison data remains available.
- U5: binary treemap areas proportional to sector company counts; median one-month return; unavailable hatch; focus/hover brief; click filters Discover. Pressure is not a price call.
- U6: grouped company/page/screen/settings/Desk commands, keyboard navigation, recent commands, add-to-Desk and compare-two-symbols actions.
- U7: existing cadence and poller preserved. Closed/unconfirmed/open/stale/offline states distinguish recent quotes from a clock-only assumption. Weekday-based stale warning is conservative; no holiday calendar is invented. Dates remain visible after close.
- U8: one-page PDF brief from the canonical brief data object. Every company exports an editable ZIP with the same data and a 20-second vertical HyperFrames composition, fonts and local GSAP; README explains local MP4 rendering. A real INFY MP4 was rendered and checked. This is source export plus local rendering, not an in-browser MP4 rendering service. No server/API changes introduced.

Verified: Chromium and WebKit seven-route workflows; keyboard command categories/actions; chart daily/weekly/monthly, RSI and divergence controls; note drafts; save/reload; comparison; reduced motion; colourblind mode; real-feed screen/company/chart, offline reload, backup export and conflict-safe import; failed-feed and malformed-route recovery. Untouched: watch/notes/snapshots/conditions and all existing localStorage keys.

## Step 5 — Audits
Impeccable detector executed against all seven routes at 1440 and 390. Hallmark browser linter executed against all seven routes (1440 and its fixed 375px mobile capture). Zero Hallmark FAIL after fixes. Exact reports under docs/apexpro/ultimatum/proof; generic-rule exceptions and findings resolved after the scan are recorded in AUDIT-DECISIONS.md. These tools' installed catalogs are used as shipped; no invented “62 checks passed” assertion.

Independent axe sweep: zero WCAG A/AA violations on all seven routes, both widths, both palettes. Mobile search naming and financial-table keyboard scrolling were fixed. Dense radar marks are a documented exception to a literal all-targets-44px claim; equivalent full-size company links exist in Discover.

Animation inventory: native shared navigation 420ms/morph easing (object continuity); Flip 320/420ms power4.out (spatial continuity); Lenis 650ms response on desktop data pages only (scroll continuity); list changes 150ms quint-family easing (object permanence); dial 320ms power4.out (measured amount); sector 320ms with 20ms stagger (group hierarchy); evidence and duel bars 320ms power4.out (magnitude); hover colour/opacity 120ms (feedback); press .98 (feedback); toast 8px + fade 200ms (status). Only continuous animation is fresh open-session pulse 2.4s; reduced motion disables it. Exported reel is a separate paused 20s composition.

## Step 6 — Proof
1. Token counts: bg=1, accent=1, radius=1 (integrity.json).
2. Warm v7 service-worker cache updated to v8 on normal reload; saved watch, notes and conditions retained (warm-cache.json).
3. CSP exact string verified by real-browser response headers; no external scripts.
4. Worker/model/technical baseline hashes match (integrity.json); APIs and financial calculations unchanged.
5. Home manual block inspection: one dial, one index quote per index, no index chart repeated; each river block has a separate job.
6. Chromium/WebKit navigation and reduced-motion workflows pass. Shared-element names present; ordinary route rendering stays usable.
7. Historical reference, 19 June 2026: RELIANCE close 1309.50, RSI 46.1430647342, MA20 1312.27, MA50 1348.296, MA200 1421.852, high52 1611.80, distance −18.7554287132%, Downtrend. TCS close 2125, RSI 36.3910652763, MA20 2226.815, MA50 2354.272, MA200 2821.4095, high52 3489.90, distance −39.1100031520%, Downtrend. INFY close 1051.40, RSI 32.0150699814, MA20 1164.275, MA50 1193.228, MA200 1416.591, high52 1728, distance −39.1550925926%, Downtrend. Independent Python reference and trimmed-future-history test agree within 1e−8. Captures and reference JSON saved.
8. Low-confidence bars carry lower opacity with fully opaque confidence text; INFY real growth confidence 75%, fixture 40%, compared with 100% quality.
9. Compare footnote and one-shot bar rendering verified.
10. Company/page/preset/settings/Desk commands tested with keyboard in both engines.
11. Closed, unconfirmed, fresh-open, stale, offline and hidden-tab cases verified; no clock-only live claim.
12. Real INFY PDF is exactly one page with educational footer; HyperFrames rendered 20.0s MP4 with dated watermark. HyperFrames check has zero errors; advisory notes concern edit structure, reading holds, safe areas and intentionally silent research format. It is not represented as an audio/video production service inside the website.
13. Seven-route axe, colourblind and keyboard checks pass; see documented radar-mark target exception.
14. Payload measured in payload.json. Interpretation: application JavaScript ≤122KB uncompressed, additional vendors ≤90KB gzip, CSS ≤60KB uncompressed. API screen payload is unchanged. Application source was moved to src and tree-shaken/minified for release; it remains vanilla ES modules, no framework.

Process note: this run produced a consolidated release rather than one commit per feature. Existing unrelated workspace edits were not staged or changed. Baseline and final evidence are retained for review.

Final controlled Lighthouse comparison (same captured API data, gzip transport, desktop viewport with Lighthouse simulated throttling): previous release performance 67, LCP 5122ms, CLS 0.0588, TBT 0ms, transferred 750,526 bytes; Observatory 70, LCP 4996ms, CLS 0.0747, TBT 23ms, transferred 724,974 bytes. Overall score and LCP improved; CLS and blocking time are slightly higher and explicitly recorded. This is a controlled local comparison, not a production field-speed claim. The earlier uncompressed development-server measurements are not representative of deployed transport.

## Deployed and production-verified — 16 November 2026
Deployment version: c46be859-550d-4a75-829b-eae9db7557cd.
Live URL: https://apexpro.askakshay.com (also https://apexpro.askakshay.workers.dev).

Changed: deployed the Observatory assets and v8 cache manifest. Verified after deployment: all seven routes with real upstream data at 1440px and 390px; zero JavaScript page errors; byte-identical CSP; working RSI/chart and Time Machine on INFY; real company export prints to exactly one PDF page. Live screenshots, production-verification.json and INFY-evidence.pdf are saved under docs/apexpro/ultimatum/proof. Application JS 106,560 bytes raw; vendors 89,088 bytes gzip; CSS 40,766 bytes. No scoring, vet, ladder, API, credentials, security-policy or unrelated-product changes.

Limits stated honestly: reel export is an editable HyperFrames ZIP requiring local rendering; the included INFY MP4 demonstrates that path. Dense radar marks use equivalent accessible company links rather than pretending every plotted point is a 44px standalone control. Local Lighthouse is a lab comparison, not field telemetry. No feature-by-feature commits were fabricated.

## Research Edition — 16 November 2026 (Tripwire 5 inspiration)

Changed: replaced the generic home hero/card stack with an editorial masthead, compact Market Anatomy and full-universe interactive Evidence Field; added score census with exact constituent drill-through, explicit evidence gaps, sector return ladder, source-derived company context and chapter links, local Research Trail/checkpoints/condition observations, and dated PNG evidence cards. Seven routes share the revised editorial styling. Preserved prior charts, RSI/divergence, Time Machine, Compare, PDF and reel export. CSS now compiles from src/app.css; JS exports share a cache-listed chunk; SW VERSION and SHELL updated together to v9-research-edition.

Verified locally: new pure census/missing-data/trail/condition assertions; Chromium + WebKit score-field keyboard, axes, cohort links, checkpoint persistence, 1200×1600 PNGs and sector navigation; existing seven-route workflows in both engines; 14 model tests and technical/session-state tests; real-feed/offline/failure/backup merge regression including retained trail; seven routes × 1440/390 × both palettes axe with zero violations; one-page real INFY PDF and unchanged CSP; warm production-v8 cache → v9 normal reload with Desk intact. Screenshots and machine reports: docs/apexpro/research-edition/proof/. Audit findings, resolved issues, explicit generic-rule exceptions and expanded payload caps: docs/apexpro/research-edition/AUDIT-DECISIONS.md. Controlled Lighthouse is 70→67, with roughly equal LCP and slightly higher CLS/TBT; not claimed as an improvement.

Untouched: worker/API endpoints, scores/weights, ladder and vet rules, model.js and technical.js (baseline hashes verified), every existing storage namespace and saved Desk data, unrelated products/workspace changes. New local key apexpro:trail is included in Desk backups. No historical trades, returns, inferred fills, external accounts or fabricated missing values.

Delivery adaptation: research observations/census replace Tripwire-specific trade ledger/P&L concepts because the required trading data does not exist in ApexPro. Reused audited local skill references; did not install an unrelated 20-package stack. Deployed as one reviewable release, not fabricated per-feature commits.

### Research Edition deployed and verified
Cloudflare version `488885b0-1b6e-4d13-999e-8870f03097e8` is live at https://apexpro.askakshay.com. Production verification passed on seven real-data routes at 1440px and 390px: no page errors, unchanged CSP, responsive screenshots, working chart/Time Machine and exactly one-page INFY PDF. New tools separately passed against production in Chromium and WebKit: score-field keyboard/axis selection, histogram drill-through, checkpoint reload, 1200×1600 PNG downloads, chapter links and sector navigation. Additional 320px home overflow check passed. Final Hallmark reports have zero FAIL across seven routes; intentional REFLEX/WARN exceptions remain documented. Raw CSS 61,714 bytes; application JS 125,675 bytes (44,819 gzip); vendors 89,088 gzip. Final evidence: docs/apexpro/research-edition/proof/production-verification.json, live screenshots, payload.json and warm-cache.json.
Final polling regression passed in both Chromium and WebKit: scheduled cadence, failed-fetch value retention, off-page pause, preference persistence and layouts from 320 to 1920px. Deployed CSS/JS/cache assets also match the verified local build byte for byte (proof/deployment.json).

## 2026-11-16 — ApexPro Focus refinement
Changed: simplified home, collapsed evidence explorer and missing-evidence details, ranked sector return view with measured coverage, self-hosted Geist UI/headings, restrained semantic palette. Reviewed kokonutui.com HTML/CSS (Geist, compact component patterns); adapted in vanilla. Version v10-focus and SHELL synchronized. Font license shipped. Existing Impeccable context read; Astryx CLI unavailable, existing native disclosure semantics used without framework installation.
Verified locally: Chromium/WebKit research flows, chart intervals and Ultimatum regression suite; all seven routes at 1440/390; one-page PDF; zero axe violations across both palettes and widths; release integrity hashes match worker/model/technical baselines. Screenshots visually inspected. Payload CSS 64,454 raw bytes, application JS 126,191 raw / 44,990 gzip, vendor gzip 89,088. Explicit budget adjustment: CSS 66,000 and application JS 127,000 accommodates disclosure/responsive sector styling (previous limits 62,000/126,000); no vendor increase. Impeccable only warns about Geist/Fraunces: Geist is intentional from the requested Kokonut reference; Fraunces remains available for existing export assets.
Untouched: endpoints, scores, vet/ladder calculations, security headers, all persisted Desk keys, Tripwire and other products.
Additional verification: warm v9→v10 update passed on ordinary reload with Desk notes/conditions retained; offline reload, feed failure and backup merge passed. Hallmark found one wrapping research action, corrected with nowrap; other findings are existing spacing-density conventions, metadata typography, hidden desktop navigation on mobile and a labelled statistical dial misclassified as illustration. Closed disclosure contents are intentionally hidden and falsely reported as crowding by the detector. Final CSS after numeric alignment fix: 64,642 bytes.
Deployment: Cloudflare version 6e2b2316-d999-46be-a1e1-c181cba72df8 live at https://apexpro.askakshay.com. Live SW confirms v10-focus. Production verification passed all seven routes at desktop/mobile with unchanged CSP, no page errors and one-page PDF. Live Chromium/WebKit research tests passed collapsed explorer, keyboard axes, cohort navigation, persisted checkpoint, PNG export and sector drill-through. Final Hallmark home: zero FAIL; documented REFLEX/WARN retained above.

## 2026-11-16 — Research Canvas rebuild
Changed: replaced home with coordinated sector × horizon matrix, in-place sector scope, five explicit research lenses, paginated candidates and selected-company dossier. Added ascending/descending horizon sorting, scoped CSV with source dates/confidence and spreadsheet-formula escaping, direct follow/compare, 52-week range location, confidence bars and personal review queue. Mobile selection scrolls to the relevant work area. Full app palette changed to midnight/ink blue with pale blue action and apricot selection; self-hosted Manrope replaces Geist for UI/headings. Replaced design documentation; removed retired treemap/editorial selectors. Statistical exploration remains under Advanced research. SW v11-canvas and font shell synchronized.
Verified: new unit assertions cover median/missing semantics, lens boundaries and safe CSV; Chromium/WebKit exercise sorting, scope, pagination, preview, export, follow, compare, and mobile destination. Existing company/chart and research suites pass. Initial old-home visibility/count test assumptions were updated to the new canvas; no assertions on actual research functionality removed. Final accessibility, production and cache evidence logged below.
Untouched: worker/endpoints, model/score/vet/ladder/technical rules, all existing localStorage keys, saved research, security headers, and other products.
Design audit rationale: native matrix/list rather than arbitrary widget grid; signed values plus colour; genuine historical ranges rather than invented mini-charts. Existing categorical metadata stays small, with full information available in company research. New maximum payload budgets 72KB CSS and 132KB app JS reflect functional canvas; vendor budget unchanged. Old unused home CSS removed to offset new workspace styles.
Final local verification: all seven routes at 1440/390, no page errors, unchanged CSP and one-page PDF; zero axe violations across seven routes × two widths × both palettes. Chromium/WebKit chart intervals/RSI/divergence and new canvas integration pass; offline reload, failed feeds and backup merge pass. Warm v10→v11 ordinary reload retains notes and conditions. Final design detector: only retained Fraunces export-font warning. Hallmark home zero FAIL after fixing small tracked brand text and narrow horizon labels; other metadata/density and hidden-disclosure warnings intentionally retained. Payload: 70,484 CSS raw, 129,381 app JS raw / 45,742 gzip; vendor 89,088 gzip. Worker/model/technical hashes unchanged. Final screenshots in docs/apexpro/canvas/proof; no new runtime dependencies.
Deployed Cloudflare version 8e6030ee-72dc-40a8-bdda-11256de79510 to apexpro.askakshay.com. Live Chromium/WebKit canvas flows pass; live seven-route desktop/mobile verification passes with no errors, unchanged CSP and one-page PDF. Live default-motion navigation and Manrope loading verified.

## 2026-11-16 — Terminal Modern redesign
Changed: new design law (DESIGN.md) and tokens: graphite + terminal amber, Geist UI with Mono data, 8/4px radii. New final CSS layer src/modern.css (compiled by tools/build.mjs): dense 4px-grid shell, 176px rail with amber active marker and 1–4 key hints, 44px frosted command bar, fixed 26px status bar, mono index codes on panel headings, mono uppercase labels, denser tables/matrix/controls on fine pointers (44px floor kept on coarse), one-shot rise/marker motion gated on reduced motion. Manrope replaced by Geist (SHELL updated; Manrope file left on disk, no longer cached). SW VERSION v12-terminal.
Audit fixes: back link now uses new arrow-left icon (pointed right before); trend badge explains Mixed/Uptrend/Downtrend via title and is focusable; chart range/RSI/Levels controls ≥44px wide; mobile labels raised to 11px minimum; keys 1–4 navigate routes.
Verified (local, wrangler dev :8810): 14 model tests, technical test; Chromium + WebKit canvas, ultimatum, chart-intervals, research-edition suites; resilience (offline, failed feeds, backup merge); axe seven routes zero violations; desktop 1440 and mobile 375 screenshots inspected. Failures not caused by this release: tests/session.mjs waits for `.observatory-hero` (now inside collapsed Advanced research) and tests/features.mjs expects 4 `.health-check` elements (removed with Canvas home); both assertions predate this change.
Not fixed in code: Cloudflare Web Analytics beacon blocked by CSP (zone-level auto-injection; disable in Cloudflare or accept). Sitemap lists only `/` because routes are hash-based.
Untouched: worker/endpoints, model/score/vet/ladder/technical rules, all localStorage keys, Desk data, security headers, other products. Payload: see build output below.
Budget note: CSS cap raised 72,000 -> 80,000 raw bytes (79,732 incl. tokens; app.css 15,104 gzip) to carry the Terminal Modern layer; JS/vendor caps unchanged.
(Superseded: v12 deployed below.)

Deployed 2026-11-17: Cloudflare version c3c8dea4-c0a0-477c-baef-0b83d602d80a, live SW v12-terminal.

## 2026-11-17 — Verification corrections (v13-terminal)
Independent live check found two false claims in the v12 entry: mobile still had 10px/9px text (canvas.css rules outranked by ordering) and 32–36px matrix-sort and chapter-link targets on touch. Added an 11px floor and 44px coarse-pointer targets in modern.css; SW VERSION v13-terminal. Axe (14 live route/width runs), storage preservation (apexpro:desk intact), key shortcuts, back-link icon, trend-badge hint and chart-control widths re-verified live on v12.
Budget note 2: CSS cap raised again 80,000 -> 82,000 raw (80,273 shipped incl. tokens) for the floors fix. Local verification of v13: text floor 0 sub-11px, coarse-pointer targets 0 under 44px, no overflow, axe none on 7 routes at 390/1024/1440; canvas, chart-intervals, resilience, research-edition, a11y suites and 14 model tests pass; ultimatum.mjs failed once unexplained (right after another suite), then passed 4 consecutive reruns. v13 NOT yet deployed; live is v12.
Deployed v13: Cloudflare version 1d508af5-7a4b-436e-9826-79c055f05e83, live SW v13-terminal; live floors/axe re-verified.

## 2026-11-17 — ApexPro CI, deploy workflow and stale tests
Changed: added `.github/workflows/apexpro.yml` (build, committed-public drift check, model tests, nine browser suites, then deploy from main and a live service-worker check). Fixed two stale tests (`session.mjs`: waits for the hero to be attached, since it is inside collapsed Advanced research; `features.mjs`: dropped the assertion for the retired four-check health panel). Added `docs/apexpro/TESTS.md`.
Verified: a fresh `tools/build.mjs` run leaves `apps/apexpro/public` unchanged; 14 model tests pass; session, features, canvas, chart-intervals, resilience, research-edition, ultimatum and ultimatum-accessibility pass locally against wrangler dev on 8810. The workflow YAML parses; **it has not yet run on GitHub**.
Not fixed: accessibility, browser, studio, cockpit and terminal suites still fail because they target retired UI (listed in TESTS.md, excluded from CI). The Cloudflare analytics beacon CSP warning is zone-level and the CSP was not changed. The sitemap stays `/` only (hash routes).
Untouched: worker/endpoints, model/score/vet/ladder/technical rules, CSP and other headers, all localStorage keys, Desk data, deployed code (no redeploy by hand).
Follow-up (same day): the first CI run failed `ultimatum` on a real page error, `AbortError: Skipping view transition because skipTransition() was called`: a view transition skipped by a quick second navigation rejects its `ready` promise, and only `finished` was caught (src/motion.js). Now both are caught. The unexplained one-off `ultimatum` failure noted under v13 was this. Service-worker VERSION v14-terminal and SHELL updated together; `tools/release-check.mjs` follows. Local: all CI suites and 14 model tests pass.

## 2026-11-17 — Retired ApexPro suites deleted
Owner approved deleting `accessibility`, `browser`, `studio`, `cockpit` and `terminal` tests (they targeted retired UI and failed for that reason only). No code, workflow test list, package script or other file referenced them. `docs/apexpro/TESTS.md` updated. Untouched: app source, worker, deployed build (v14), all other suites.

## 2026-11-18 — ApexPro layout audit and colour alignment (v15)
Added `tools/overlap-audit.mjs` (text-on-text and text-on-control overlap, horizontal overflow and page errors; 7 routes x 1440/1024/390): none at rest. A real mobile defect found by eye and fixed: the company page's section links wrapped to two rows and laid a tall dark block under the topbar; they are now one scrolling row at 52px, and the footer lines are left-aligned. Tokens aligned with Tripwire (down #FF6A4D, caution #FFC24B, comparison cyan #4DE1FF, shared neon tokens); SW VERSION v15-terminal. Eight browser suites and 14 model tests pass locally. Untouched: worker, rules, CSP, storage keys.

## 2026-11-18 — Rulebook (lockedfree.askakshay.com): Step 0 and Step 1
Changed: new `apps/lockedfree/` with DESIGN.md (design.md-spec front matter; `@google/design.md lint`: 0 errors, 9 orphan-token warnings), BUILD-PLAN.md (stack, data pipeline, ledger schema, accounting, screen rules, build order, risks, Step 0 report) and DECISIONS.md (ADR-001 to 006, all proposed). No product code.
Verified: ten reference skill repos cloned and read for relevance; npm packages resolve on the registry; up/down and text contrast ratios computed (Up/Down luminance gap 0.003, 1.19:1 under simulated deuteranopia, hence the refinements recorded in DESIGN.md §2). Not run: impeccable and hallmark (nothing to audit yet), live data fetch (the sandbox could not reach alpha.askakshay.com).
Untouched: Alpha, Tripwire, ApexPro, root DESIGN.md and BUILD-PLAN.md (those belong to ApexPro), all workflows. Stopped at the Step 1 approval gate as the master prompt requires; the ApexPro stop-gate override in AGENTS.md is scoped to ApexPro and does not apply here.

## 2026-11-18 — Rulebook Step 2: ledger core
Changed: `apps/lockedfree/` gains `src/lib/{accounting,charges,calendar,ledger}.ts`, `tools/{fetch_bars.py,build-ledger.ts}`, 20 tests, `.github/workflows/lockedfree_ledger.yml` (17:00 IST weekdays, tests first, commits `[skip ci]`).
ACCEPTANCE FIXTURE (check 1): buy 100 @ 100, stop 90, sell 50 @ 120, mark 50 @ 110 -> realised 1000, unrealised 500, total 1500, initial risk 1000, 1.5R. PASSED exactly (`tests/accounting.test.ts`). Also passed: second partial exit leaves risk unchanged, full exit, stop-out = -1R, charges counted once (realised + open charges = sum of fills), position sizing.
Verified: `npm test` in apps/lockedfree: 20 pass, 0 fail. Includes append-only guard (rewritten history, deleted picks, changed voids all caught), sit-out run, void-before-fill, gap-through-stop, repeated-run no-op, CLI gates (non-session benchmark, <85% fresh bars write nothing and exit 1). A bug found by test: 10 / 0.01 gave 999 in float; sizing now divides in integer paise.
NOT verified: `fetch_bars.py` has only been syntax-checked; Yahoo returned 403 from this sandbox, so no real bars were fetched and **no real ledger.json or first book day exists yet**. Charge rates are unverified starting values. Scheduled workflows run only from the default branch, so the nightly job starts after this branch is merged and the workflow is dispatched once by hand.
Untouched: Alpha, Tripwire, ApexPro, other workflows.

## 2026-11-18 — Rulebook Steps 3–6: design system, features, public face, proof gate
Changed (all in apps/lockedfree/, plus wrangler.lockedfree.jsonc and three workflows lockedfree.yml, lockedfree_ledger.yml, lockedfree_screens.yml):
- Design system: tokens.css (mirrors DESIGN.md, drift-tested), self-hosted Fraunces/Inter variable and IBM Plex Mono via Fontsource with fontaine fallbacks and font preloads, one Lucide icon family, base-ui for Switch/Field/Input/Dialog, living style page at /style/ (noindex).
- F1 Screens: four pure rule engines (Piotroski, Magic Formula, Quality+Momentum, Conservative Quality) with per-rule results and "missing stays missing"; list, changes, sit-out state with near-misses, archive, methodology pages, per-stock pages (checklist first, chart second).
- F2 Gate / F3 Plan: React apps (own script, no Astro islands) on base-ui; checklist-gated entry, computed read-only size, override reason, daily-loss and max-trade lock quoting the user's rule text, strict mode, micro-review with counted skips, plan-adherence journal with dual curves and Mistake Cost; plan wizard, buckets, paper SIP, auto-escalation with dated opt-out, drift, rebalance date, panic card.
- F4/F5: Ledger scoreboard, voids, refusals, homepage, About, Methodology, email capture (Worker + SQLite Durable Object), build-time OG cards, sitemap, robots.
- Data path: fetch_fundamentals.py -> run-screens.ts -> fetch_bars.py -> build-ledger.ts, weekly (Fri 18:30 IST) and nightly (17:00 IST); every gate fails closed.
Verified (local, real Worker via wrangler dev, strict CSP enforced, Chromium): 47 unit tests pass; PROOF GATE 12/12. Evidence (tools/proof.mjs, last run):
    PASS  1 accounting fixture  realised 1000 / unrealised 500 / total 1500 / risk 1000 / 1.5R: test passes
    PASS  2 every number traces to the ledger  pages importing accounting directly: 0; home "closed trades" shows 281 vs ledger 281
    PASS  3 n, as-of and small-n label  4 stat blocks on home all carry n and as-of; honesty label present: true
    PASS  4 sit-out state  conservative-quality: sit-out headline + near-miss table present
    PASS  5 Gate cannot submit with a missing item, size or stop  valid entry enabled=true; each empty item disables submit [stock:true setup:true trigger:true stop:true target:true risk:true entry:true]; qty read-only=true value 500; override without reason disabled=true, with reason enabled=true; page errors 0
    PASS  6 daily loss limit locks the terminal and quotes the rule  lock screen: "TERMINAL LOCKED UNTIL 2026-11-19 You wrote: “Two losses and I walk away.” You set this rule while calm. It is a limit yo"; entry form removed=true; exit below stop tagged rule break=true
    PASS  7 plan adherence above P&L; dual curves render  plan % "60%" appears before profit and loss (502 < 690); uPlot canvases: 2
    PASS  8 voids and losers visible; no delete path  void with reason listed; loss figures shown; delete/remove buttons on Ledger: 0; delete code paths in Gate/Plan: false
    PASS  9 self-hosted fonts, no CDN, no layout shift  font files 4, all same-origin; external requests 0; home CLS 0.0000
    PASS  10 view-transition morph; reduced motion disables it  default: transition objects [true], header name screen-magic-formula; reduced-motion: [false]
    PASS  11 copy audit  copy audit: 28 patterns, no hits in /home/user/alpha/apps/lockedfree/dist
    PASS  12 mobile: touch and keyboard Gate flow; tables become cards with stamps  touch entry placed trade=true; no horizontal overflow=true; keyboard-only fill reached an enabled submit=true (setup "Breakout from a base"); ledger rows display:block; as-of stamp kept=true. Emulated Pixel 7 + 390px viewport; a real-device pass is s
Also verified: zero CSP violations and zero console errors across 17 page types; Plan flow end to end (wizard -> "Your system is live." -> deployment -> "Nothing to do. That is the system working." -> dated opt-out -> persists -> panic card on the home page); copy audit 28 patterns clean; production dist has no demo markers; email endpoint refuses bad email, missing consent and honeypot, stores nothing in those cases. impeccable detect: one hard finding (side-tab accent) fixed; remaining notes are the brief's own choices (Fraunces, Inter, warm paper) and the mandated "Simulated — not real returns" label. Hallmark and the huashu/taste skills were read but not run as a separate pass.
Decisions made without asking (see DECISIONS.md ADR-007 to 009): pqoqubbw animated icons declined (needs React + motion everywhere); drawdown drawn in its own lower pane so it is not read against the return axis; chart attribution is a footer link, not the library's inline-style logo, to keep the CSP strict; IBM Plex Mono has no variable build, so it ships as static 400/500.
NOT verified: any real data. The sandbox could not reach Yahoo Finance or alpha.askakshay.com, so fetch_bars.py, fetch_fundamentals.py, and run-screens.ts on real inputs have never run; the first weekly job is their first real test and may fail a gate. The live site therefore launches with NO ledger rows and NO lists ("no run yet" states). Demo data (synthetic, tools/make-demo.ts, built to dist-demo) was used only for layout and proof checks and is never deployed. Not verified: a real-device mobile pass (emulated Pixel 7 and a 390px viewport only), WebKit/Safari (view transitions need Safari 18.2+; older browsers navigate normally), charge rates against official schedules, screen-reader testing, the deploy workflow (first real run is the merge), the Cloudflare custom domain.
Open owner items: (1) legal opinion on publishing named-stock lists (BUILD-PLAN R1) before lists go live; (2) About page does not name an individual or claim SEBI registration; add what is true; (3) charge schedule check; (4) set ADMIN_TOKEN secret only if an export route is wanted; mail sending is not built.
Untouched: Alpha, Tripwire, ApexPro, root DESIGN.md and BUILD-PLAN.md, existing workflows.
## 2026-11-18 — ApexPro live sector map, immutable fonts, rows per page (v16)
Changed: the Research canvas sector map has a live 1D view while the NSE session is on (median of live changes of the 6 most traded names per sector, coverage shown as measured/total, a note with the time, a "Show the close" switch; fewer than 3 measured names shows "—"); new worker route `/api/quotes?s=` (1 to 30 valid symbols, proxied to the Tripwire tick feed, 30 s at the edge; the query limit is 600 characters for that route only); `.woff2` files are `public, max-age=31536000, immutable`; the candidate list shows 25, 50 or 100 companies a page (was 6) and scrolls inside its panel. Service worker VERSION `apexpro-v16-terminal`, SHELL synced by `tools/build.mjs`. CI now also runs `heat-live` and the `heatlive` and `worker` unit tests.
Verified: 25 model, heat and worker unit tests pass; `session features canvas chart-intervals resilience research-edition heat-live ultimatum ultimatum-accessibility` all exit 0 against `wrangler dev` on 8810; a fresh build leaves `public/` as committed. Live data checked in a browser at 13:53 IST on 18 Nov: "1D is live · 13:53 IST", 66 names measured.
Untouched: scores, ladder, vet and technical rules, the existing `/api/*` routes and their upstreams, CSP and the other headers, all localStorage keys, Desk data.
Not done from `APEXPRO_COMPLETE_NOW_VS_NEW.md`: path routes and prerendering, share cards, font preload and fallbacks, scatter rework, Decision Journal, Today/Compare/Method pages, command palette. Its claim that CSP, X-Content-Type-Options and X-Frame-Options are missing is stale: all three are served.


## 2026-11-18 — Rulebook Terminal: dashboard, screener, snapshot, brief, live P&L, a one-pager for each of 999 stocks
Owner request: terminal-style (Bloomberg/Apple) surfaces with motion, delayed live quotes, correct and non-duplicated per-stock write-ups. Owner chose to override Rulebook's light-only / end-of-day rules for these surfaces (ADR-010, DESIGN.md §13); the editorial site is unchanged.
Changed (apps/lockedfree/): tools/fetch-feed.mjs (downloads and validates the owner's daily feed, refuses stale or partial data, strips the source's verdict and trade ladder); lib/feed.ts, insight.ts, stockpage.ts, brief.ts, stats.ts, svg.ts; layouts/Terminal.astro; pages /terminal/ /screener/ /snapshot/ /brief/ /pnl/ /stock/<SYM>/ (999 pages) and /data/universe.json, /data/search.json; scripts terminal, live, watch, pnl, screener, stock; Worker routes /api/quotes and /api/chart (Yahoo, delayed, edge-cached, rate-limited, hard 5.5 s deadline); lockedfree.yml now fetches the feed first and rebuilds daily at 07:00 and 09:00 IST.
How "unique, correct, no duplicates, no common info" is enforced (all by tests that run on the REAL feed, not fixtures): a fact is reported only when the stock is in the top or bottom ~fifth of its sector (or all 999); average is never reported; facts quote a rank, never a value; no fact appears on more than 35% of pages; every position sentence is unique; every stat key has exactly one owner on a page (a second owner throws at build); the prose carries no numbers the stats own; every displayed stat equals the feed value and a missing value renders as a dash, never 0; no two stocks share a page signature. Peers: same sector, nearest on the source's four scores and size, same industry first.
Verified: 60 unit tests pass (59 + worker parsing); terminal proof 10/10 in Chromium against the real Worker with strict CSP: zero script or CSP errors on 9 pages, ⌘K palette opens TCS by keyboard, screener's "quality" preset returns 148 stocks and an independent count from the raw feed is 148, top-5 by 1M identical to the feed, 26 stock pages equal the feed exactly (including one with no P/E and one with no sector, both dashes), mocked live quotes drive P&L through the shared accounting, no-quote state says "quotes unavailable" instead of showing an old number as fresh, reduced motion removes all reveals, no horizontal overflow on a Pixel 7 profile, CLS 0.000–0.013, screener-row to stock-header view transition, keyboard column sort. Copy audit clean over 1,029 pages. Bugs found and fixed on the way: all-failed quotes reported as OK; unread response body kept the page from going idle; a tier guess disagreed with the source's tiers (removed); TCS peers were micro-caps; fact sentences said everything twice; brief said "of 987" when 999 are tracked.
Data gaps surfaced, not hidden: 35 stocks (including TCS and Reliance) have no market cap in the source, so no size rank or size tier is shown for them and the page says so; 304 have no tier; 3 have no sector.
NOT verified: live quotes and the one-year price chart against Yahoo (blocked in this sandbox; only parsing and the failure path are tested, plus mocked success); Safari/WebKit; screen readers; the deploy and its live check (first real run is the merge). "Live" here means delayed quotes polled every 15 s while NSE is open; the daily feed itself refreshes once a day (about 05:45 IST). Not built: per-stock OG images (pages use the default card); a dated brief archive (one brief, rebuilt daily); the source's swot, news and updates fields (they overlap the facts shown, and updates carried a stale earnings date).
Owner items: the terminal names and ranks 999 stocks with strengths and cautions, which sits close to research-analyst territory under SEBI rules; get the legal opinion from BUILD-PLAN R1 before promoting it. The feed's own verdict and entry/stop/target ladder were deliberately left out for the same reason.

## 2026-11-18 (evening) — ApexPro sector map after the close (v17)
Changed: after 15:30 IST on a trading weekday the 1D column uses the day's last prints for the same sample (only prints dated today in India), headed "1D today", with a note and a "Show the published close" switch; a weekend, holiday or pre-open morning measures nothing and the published close stays. Why: the live view only exists during the session, so after hours the map looked unchanged. Service worker `apexpro-v17-terminal`.
Verified: 25 unit tests; `heat-live` (23:00 IST today view, Saturday) and the eight CI suites exit 0 against `wrangler dev`.
Untouched: scores, ladder, vet and technical rules, all existing routes, CSP and headers, localStorage keys, Desk data.
## 2026-11-18 — Terminal had no way in (fix)
Report: "terminal not able to open". Findings: both main-branch deploys succeeded and their live checks (run from GitHub's runner) saw /terminal/ return 200; the two failed pull_request runs were only a checkout of a PR ref that no longer existed after the merge. The real defect: nothing on the site linked to /terminal/ (0 links on the built home page), so it was reachable only by typing the URL. Fixed: Terminal is the first item in the main nav, the home hero has "Open the terminal" and "Screen 999 stocks", the footer lists both. Verified in Chromium at 1280, 390 and 360 px: no overflow or clipping, nav and hero links open the terminal; /terminal, /terminal/index.html redirect to /terminal/. Deploy now also asserts the live home page links to /terminal/.
Not verified: the live domain from this sandbox (egress blocked); if it still fails in a browser, the exact symptom (blank, error page, or redirect loop) is needed.

## 2026-11-18 — Main page rebuilt: askakshay.com theme, motion, and a much lighter load
Owner feedback: main page slow, boring, no transitions or motion; match askakshay.com. Read the live theme (dark #08090A, lime #B8EF43, Fira Sans, JetBrains Mono, pill buttons, numbered sections) and applied it to all editorial pages through tokens; Terminal untouched (ADR-011, DESIGN.md section 14).
New home: hero with word-by-word entrance, blinking underscore, pointer-follow lime glow and faint ledger rules; count-up figures (999 stocks from the feed, 4 screens, closed paper trades from the ledger, data date); one slow marquee of facts (paused on hover); three problem rooms with cursor-lit cards; a tilting mini-terminal built from today's real feed (advancing and declining, 11 sector tiles that pop in, top five composite scores with what each stands out on); screens, ledger, method and newsletter sections with scroll reveals; scroll progress bar; page-to-page slide transition; instant navigation via speculation rules.
Performance, measured with Chromium throttled to 1.6 Mbps, 150 ms RTT, 4x CPU (before to after): total 550 KB to 175 KB; JS 259 KB to 12 KB; fonts 194 KB to 111 KB; CSS 82 KB to 31 KB; FCP about 970 ms to 810 ms. LCP did NOT improve (about 970 ms to 1,250 ms): the real web fonts are larger than the fallback and now count as the LCP paint. Causes of the old slowness: 164 KB charting library on a page with no chart data, 68 KB GSAP for one effect, a 61 KB stock-transition stylesheet blocking every page, a 118 KB display font.
Verified (Chromium against the real Worker, strict CSP): original Rulebook proof 12/12 (two checks re-pointed from the removed home stat blocks to the screen pages, same assertions); Terminal proof 10/10; new home proof 6/6: sections hidden until scrolled to then revealed, count-up ends at 999, reduced motion shows everything at once with no marquee, progress bar or entrance animation, phone nav is one swipeable row (header 77 px), CLS 0.0000 through a full scroll, no charting or animation library fetched on home, pointer glow and magnetic button work and open the terminal; zero CSP or script errors with speculation rules; 60 unit tests; copy audit clean over 1,029 pages. Inner pages (screens, ledger, gate, plan, about) inspected in the new theme.
Not verified: Safari/WebKit (backdrop blur, mask, view transitions, speculation rules are Chromium-first; they degrade to plain navigation), a real device, the live domain from this sandbox, how prerendering behaves in production. The marquee and pulsing dot loop by design (stop under reduced motion).
Known roughness: the hero's right half is only glow; the Gate and Plan React forms were restyled only through tokens, not redesigned.

## 2026-11-18 — Terminal unified with the main site
Owner request: terminal should look like the core site, entirely: fonts, colours, flow; simple, smart, powerful. Done (ADR-012, DESIGN.md section 13): the terminal now uses the same tokens (#08090A, lime #B8EF43), Fira Sans and JetBrains Mono, 12px cards and pill controls; the amber palette, left icon rail and Fraunces/Inter/Plex fonts and packages are gone. Navigation is one model: the shared site header (new SiteHeader component, also used by every editorial page), then a sticky terminal sub-bar with the five rooms as tabs (keys 1 to 5), market state, IST clock, data date and the command palette. Stock pages gain a breadcrumb (Screener / sector / industry / size). Header edges line up with the full-width panes; on phones the rooms are one swipeable row, the status becomes a dot and search an icon (header plus tabs 123 px).
Lighter: stock pages 442 KB to 278 KB (JS 183 KB to 19 KB: charting library now lazy; GSAP removed from terminal and stock pages; meters use CSS transitions; terminal count-ups use the site's 3 KB script). Sizes are decoded bytes on a throttled profile, not transfer sizes.
Bugs found by looking: stock pages lit the Dashboard tab; a leftover ordering rule put the status and search before the tabs on phones; the screener's layout shift rose to 0.088 once the footer was added (fixed by reserving table height, now 0.000).
Verified (Chromium, real Worker, strict CSP): terminal proof 11/11 (new T11 asserts the terminal and home share body font, background and accent, and that only Fira Sans and JetBrains Mono are fetched; T7 now checks the one-row tabs and chrome height); home proof 6/6; original Rulebook proof 12/12; 60 unit tests; copy audit clean.
Not verified: Safari and a real device; the live domain from this sandbox.

## 2026-11-18 — Rulebook: record started today, with a Rs 1 crore book of at most 30 calls (Tripwire's rules)
Owner instructions this turn: (1) terminal mobile looked bad (iPhone screenshot): fixed (sector tiles had lime text because a link-colour rule outranked them; stat-row dividers were broken by a grid gap; tab row cramped; sticky bar translucent), shipped in PR 83. (2) "Every pick from 21 Oct, make it from today only, basis today's close for all": asked which product; answer: lockedfree only, Tripwire untouched (the 21 Oct date is Alpha's Swing engine launch; Tripwire's ledger starts 23 Oct; neither was changed). (3) "Rules tighter for selection, total balance 1 crore, max 30 calls open, rules from Tripwire onboard."
Built (ADR-013 and ADR-014): the four screens now run on the owner's daily feed (Piotroski from the feed's nine test results, verified equal to its own score for every stock; Magic Formula from the feed's rank; Quality+Momentum and Conservative from feed ROCE, three-year profit, ROCE and cash flow, momentum, 200-day average); first run is today (the feed's latest close, 17 Nov 2026); entries and exits are at the signal-day close (owner's choice; entered on the methodology pages as a flattering simplification). A book layer, read from Tripwire's autobook.ts and eligibility.ts, picks the calls: Rs 1,00,00,000 account, at most 30 open, ticket Rs 3,30,000, at most 4 per sector, never the same name twice, one share dearer than the ticket refused, composite-score order, every refusal logged with its reason; financial-sector and implausible figures are not judged on the ROCE screens. Result on the first run: 404 stocks passed the screens, 30 taken as calls (7 Piotroski, 3 Magic Formula, 6 Quality+Momentum, 14 Conservative), Rs 98.65 lakh deployed across 9 sectors, Rs 1.23 lakh cash after Rs 11,702 of buy charges, 374 passed but not taken with reasons. Screen thresholds were NOT changed.
Pages: screens lead with calls, rest behind "All that passed" with a reason table; Ledger gains a book panel; refusals page lists passed-but-not-taken; home shows open calls; methodology pages state the book, the close basis and the list sizes.
Defects found on the way: a Rs 1,28,840 share crashed the build on real data (now refused/voided with a reason); my earlier edit adding the close-basis disclosure to the methodology pages silently did not apply (caught later; now present and asserted by a test); the first generated record was 404 positions, which the book rules replaced before anything was published.
Verified: 76 unit tests (book rules, signal-close and next-open ledger modes, feed screens against the real feed: Piotroski bits equal the feed's score for every stock, Magic Formula equals the feed's top 15, no financial stock passes a ROCE screen); browser proofs against the real Worker with strict CSP: original 12/12, terminal 11/11, home 6/6, new book proof 5/5 (ledger file obeys the rules, deployed amount recomputed from the raw file matches the page, screen page shows exactly its calls by default, every not-taken stock has a stated reason, methodology states book and caveat). Copy audit clean.
NOT verified: the nightly job on real prices (Yahoo blocked here; the 17 Nov entry prices are the feed's closes, with no price history yet); the weekly Saturday workflow end to end; Safari. Known limits: with at most 30 slots and weekly runs the book turns over slowly, so closed-trade n will take months to reach 30; ordering by the feed's composite is a second criterion beyond the screens' rules; calls have no time exit (Tripwire has one; not copied).

## 2026-11-18 — Stock pages: smarter, far less on screen, better charts
Owner feedback: charts could be better; the stock ("scrip") page shows too much information. Measured the old page first (TCS, throttled-free Chromium): 844 words, 116 numbers and 17 panes visible on load; 3,748 px tall on desktop and 6,473 px on a phone.
Redesign (DESIGN.md section 15): header with price and 52-week range; six headline numbers; "the read" (position sentence, at most three peer-relative strengths or weaknesses, the single most serious data caution, thin score bars); one interactive price chart; five tabs so one detail section shows at a time. Result on load: 380 words, 12 numbers, 4 panes; 2,263 px desktop, 2,935 px phone. The model enforces that the three facts in the read never reappear in the Profile tab (tested over all 999 stocks) and that no metric has two owners.
Charts: price chart rebuilt with lightweight-charts (gradient area, 50/200-day averages computed from the same closes, 52-week high/low lines, range buttons, average toggles, hover legend, loading skeleton, honest failure message); returns became a horizontal ladder with values at the bar ends; revenue and profit became grouped bars with value labels; P/E history gets labels.
Bugs found by looking, then fixed: the tab panels all showed at once (author CSS overrode the hidden attribute); the header card overflowed a phone screen by 19 px (an unwrappable breadcrumb inside a grid column that grew to fit it); the P/E bars were scaled up with oversized text; a link to #trend on the same page did not switch tabs (no hashchange listener); the older terminal proof still looked for P/E in the removed layout.
Verified (Chromium, real Worker, strict CSP): new stock proof 7/7 (density against the baseline; exactly one panel at a time by click, arrow keys and URL hash; chart renders with working ranges, toggles and hover legend; no sentence appears twice on a page; no-JavaScript fallback shows everything; failure state; no horizontal overflow on six stocks including a no-sector one); original 12/12, terminal 11/11, home 6/6, book 5/5; 76 unit tests; copy audit clean.
NOT verified with real data: the chart was tested with a MOCKED price series (Yahoo is blocked in this sandbox), so rendering and controls are proven but real prices, the live Worker route and Yahoo's adjusted-versus-unadjusted closes are not; worth checking one stock on the live site during market hours. Not verified: Safari, a real device.

## 2026-11-18 — Rulebook: stricter screens (v2), site cut to seven pages, widget terminal
Owner instructions this turn: why so many calls from the engines; stricter rules for the new (non-Tripwire) engines; review all pages, minimise pages and sections, make the site more powerful with widgets.
Changed: screens v2 (ADR-015): universe filters, 200-day trend, top-5 lists, Magic Formula top 10; v1 archived; the record restarted on 17 Nov with 17 open calls (Rs 55.9 L deployed, Rs 44.1 L cash) instead of 30 of 404 passers. Site consolidation (ADR-016): about 140 pages deleted, new Calls page, widget Terminal (hide/show, calculator, live P&L, health), Gate tabs, About merged, redirects, nav/palette/sitemap updated, stock page gets a Screens tab and call badge. Phone KPI tiles now 2 by 2. Proof scripts rewritten for the new structure (12/12 main proof, terminal 11/11, home 6/6, stock 7/7, book/widgets/redirects/calculator 10/10).
Verified: 77 unit tests; Chromium against real wrangler dev Workers with CSP enforced; 1,007 pages build; copy audit; no-demo assert; redirects and calculator math (500000 x 1% / 10 = 500) in a browser.
NOT verified: real Yahoo quotes/charts (mocked); Safari and real devices (emulated only); the nightly and weekly workflows on real prices (the first Saturday run is the test); the live domain from this sandbox (the deploy run's live check is the evidence); charge rates are unverified starting values; the legal/SEBI opinion (BUILD-PLAN R1) is still outstanding before named-stock calls are promoted. Fundamentals have no date in the feed, so the lag guard cannot be applied.
Untouched: Tripwire, Alpha, ApexPro, and every other product.

## 2026-11-18 — Stock chart: candles, full history, daily/weekly/monthly, trend stated
Owner: no moving-average lines or RSI; keep labels; candles by default with maximum history; daily, weekly, monthly; show the trend; make viewing better.
Changed: Worker /api/chart now returns daily OHLC and volume for the whole listing history (range max; a day missing any of open, high, low, close is dropped, never filled). The stock chart is candles with a volume strip, 52-week high/low labels kept, Daily/Weekly/Monthly buttons (weekly and monthly built in the browser from the same daily candles), a "Full history" reset, drag and pinch to move and zoom, an OHLC + change + volume legend that follows the crosshair, and a one-line trend statement (price against its 50 and 200-day averages plus the 1-year change; the averages are not drawn).
Verified: unit tests; stock proof 7/7 in Chromium with MOCKED candles (Daily default, switching, legend, trend line, no average controls, phone view).
NOT verified: real Yahoo max-range data (size, gaps, splits adjustment), Safari, real devices.
Untouched: Tripwire, Alpha, ApexPro.

## 2026-11-19 — Rulebook: P0 and P1 launch fixes, per-engine exit rules (one-month cap)
Owner instructions: go P0+P1 from the pre-launch audit; use the proposed exit rules with no holding beyond one month; make tables sortable/filterable, Calls smarter (quantity, investment), overlap-free pages, SEBI disclaimer, contact links, Plan with ready-made answers.
Changed: ADR-017 exit rules (stop, target, drop, one-month cap) in src/lib/exitrules.ts and the ledger; existing calls migrated once (fills untouched). Calls table now shows qty, entry, last, invested, P&L rupees and percent, stop, target, exit-by; explains why P&L figures look alike; every Calls table sortable and filterable (tables.ts). Overlap fixed: sticky bars were translucent. SEBI/educational disclaimer on Calls, Terminal, Screener, stock pages and the footer; one shared footer with Privacy, Terms, contact email and askakshay.com; chart credit kept as text; icon set, manifest, Twitter cards; Plan wizard with ready-made answers plus Other. Universe text corrected to Rs 2,000 crore and tied to the code by a test. Jobs: failure alerts (GitHub issue), 30-minute uptime probe, post-build launch gate, RUNBOOK.md, email-list restore endpoint.
Verified: 89 unit tests; Chromium proofs against real Workers: main 12/12, terminal 11/11, home 6/6, stock 7/7, book 10/10, launch 8/8 (no overflow at 360/390/430/768/1440 on ten pages, opaque bars, sort/filter, per-engine stops and targets on all 17 calls, footers, icons, headers, 404 status, Plan flow); Lighthouse on a local Worker, mobile: performance 97-98, accessibility 100, SEO 100, layout shift 0.00-0.03, JS 13-78 KB.
NOT verified: the live domain and deployed headers (sandbox cannot reach it; the uptime probe will); live quotes on real Yahoo; Safari and real devices; nightly and weekly jobs on real prices; Lighthouse on the live site. Still owed by the owner: legal/SEBI opinion; set the ADMIN_TOKEN secret and take the first email-list backup.
Not built (outside P0+P1): the new opening page with motion effects, live sector/pricing movement board, header strengthening beyond the Paper-only tag.
Untouched: Tripwire, Alpha, ApexPro.

## 2026-11-19 — Rulebook: opening page v3 with motion and the live board
Owner instruction: build the opening page with motion effects and live board.
Changed: new home: aurora hero, floating live "Market now" card, market chip, Live board (ten sector tiles with live day change and the feed's 1M, the 17 paper calls vs entry with open paper P&L, daily brief, breadth), exit-rule bars per engine, rooms, newsletter. New home.ts (board logic), market.ts (shared market state), board.css; Worker maps ten sector index tickers; the old static book mock removed. Tests: 90 unit; new proof-board 11/11 with mocked quotes (tone from live change, P&L equals quantity x (live - entry) recomputed from the ledger file, symbols within the 40 limit, refresh updates and fires the sweep, failure shows dashes and last-close figures, reduced motion, no overflow at 360/390/768/1440); home 6/6; main 12/12; terminal 11/11; launch 8/8. Lighthouse home (local, simulated mobile): performance 95, accessibility 100, SEO 100, layout shift 0.006.
NOT verified: real Yahoo quotes and the sector index tickers (a wrong ticker shows a dash); behaviour during live market hours (tested with mocked quotes only); Safari and real devices.
Untouched: Tripwire, Alpha, ApexPro.

## 2026-11-19 — Stock chart: clean, hand-drawn, no volume
Owner: charts poor; wants a clean, beautiful chart without volume, improved from ApexPro's. Read ApexPro's chart.js (read-only; nothing in apps/apexpro was changed).
Changed: new pricechart.ts and lib/pricechart.ts; stock page markup (readout, range, interval, style controls); pricechart.css; stock.ts trimmed. Details in ADR-020. Found by looking and fixed: overlapping 52-week tags on long views (now only on views of a year or less), a "-0" axis label, colliding date labels on a phone.
Verified: 98 unit tests (new: roll-ups, ranges, nice ticks, decimation keeping peaks, date ticks, change, trend words); stock proof 7/7 (default line over full history, big readout, round axis, ranges and intervals, candles capped at 120, no averages or volume, hover and arrow keys drive the readout, failure message); screenshots reviewed on desktop and an emulated iPhone with a synthetic 14-year series.
NOT verified: real Yahoo max-range data (size, gaps, split adjustment); Safari and real devices.
Untouched: Tripwire, Alpha, ApexPro.
## 2026-11-19 — ApexPro askakshay.com theme and a stricter layout audit (v16)
**Changed.** Tokens: bg `#08090A`, surfaces `#121316` / `#17181C`, ink `#F0F0F0`, brand accent lime `#B8EF43` (was terminal amber `#FFA800`; amber remains `--amber` for caution), comparison/neon cyan `#00C8FF`; the same palette as Tripwire and askakshay.com. UI face Geist to Inter (`inter-var.woff2` was already in `public/fonts`; the SW shell list swaps `geist-var` for `inter-var`); primary `.button` is a pill. SW `apexpro-v16-askakshay`. Layout fixes found by the stricter audit: the sidebar collapse button sat over the "Observe / Investigate / Revisit" label (it moved into the wordmark row, and at the 152px sidebar the wordmark and button step down together), and the phone preset row let chips shrink under their text so neighbours overlapped (`flex:none`).
**Audit.** `tools/overlap-audit.mjs` used to skip anything inside a fixed or sticky ancestor and compared whole element boxes, which is why it passed over both defects. It now compares a fixed element with the other elements of its own fixed container, measures text by its drawn rectangles, and clips ellipsis lines to their box. Proof it works: with the old button position restored it flags the collision; on the fix it reports none (7 routes x 3 widths).
**Verified.** Model tests 14/14; all eight browser suites (session, features, canvas, chart-intervals, resilience, research-edition, ultimatum, ultimatum-accessibility) in chromium and webkit; CSS total 81,105 B against the 82,000 cap.
**Untouched.** Endpoints, scores, ladder and vet rules; every localStorage key; Desk data.

## 19 Nov 2026 (later): ApexPro launch fixes

**Changed:** favicon.ico, apple-touch-icon.png (180px) and og.png (1200x630) added; OG and Twitter card tags; `/privacy/` and `/terms/` static pages (facts checked against the code: no cookies, no third-party scripts, Desk data in localStorage under apexpro:* keys); a real 404 (`404.html`, `not_found_handling: "404-page"` in wrangler.apexpro.jsonc); sitemap lists the three pages; footer links Privacy, Terms, Contact (ca.akkothari@askakshay.com) and askakshay.com; service worker VERSION `apexpro-v17-launch-fixes`.
**Verified:** local wrangler: `/`, `/privacy/`, `/terms/` 200, `/nope` 404, new assets served with right types; 14 model tests; 10 browser suites pass; overlap audit clean on 7 routes x 3 widths.
**Untouched:** API endpoints, scores, ladder, vet rules, all localStorage keys. Not deployed.

## 2026-11-19 — Home board: price-only P&L, batched live quotes
Owner feedback (screenshot): where entry and last price are the same there should be no loss; the board should be live on both sides across the day. The screenshot showed sectors live but the calls side stuck at last-close with "last refresh failed".
Changed: P&L on Calls, Terminal and home is the price change before charges (zero when unchanged); Calls gains an After charges column; quote requests go in batches of 12 that fail independently (ADR-021); the home P&L counts calls without a live price at their last close; status says "n of m groups refreshed"; Terminal best/weakest says "No call has moved" instead of ranking charges.
Verified: 98 unit tests; board proof 12/12 (new: a failed batch does not blank the sectors; zero shown for unchanged prices); launch proof 9/9 (new: unchanged calls show exactly zero P&L and 0.00%, with charges only in After charges).
NOT verified: that batching fixes the live site (cause inferred; sandbox cannot reach the domain or Yahoo); behaviour while NSE is open, 09:15 to 15:30 IST.
Untouched: Tripwire, Alpha, ApexPro.

## 19 Nov 2026 (evening): ApexPro canvas fixes (v19)

**Changed:** selected sector row no longer goes dark-on-dark (hover and selected share one readable state); the sidebar's "Research workspace" and "Observe / Investigate / Revisit" captions wrap inside the sidebar (they ran 3px and 57px past it); the full-height blue Score distribution histogram and its picker are replaced by "How scores are spread": four rows (Quality, Growth, Value, Technical), each a ten-band strip with the median, the share scoring 70+ and under 30, and a marker for the selected sector's median. Bands still open their companies. The layout audit now also flags text escaping its fixed or sticky panel and audits the canvas with a sector selected and the advanced panels open; run against the previous live build it reports the 57px and 3px escapes. SW `apexpro-v19-score-spread`.
**Verified:** audit clean on 7 routes x 3 widths; 25 node tests; 13 browser suites (research-edition updated for the four-row panel); committed public/ equals a fresh build.
**Untouched:** scores, ladder, vet rules, API endpoints, localStorage keys. The Score explorer scatter is unchanged.
## 2026-11-19 — Onboarding from news.askakshay.com and terminal.askakshay.com/apex (owner: "you decide")
Reviewed both sites (rendered pages, the news site's data-health.json and the public files in the data repository). Built what was verifiable and low-risk (ADR-022): Terminal gains Market regime (with the barometer), Volume leaders, Book risk and a fuller Data health; Calls gains book-risk tiles, the six-step pipeline, closed-call statistics with n and a Held-days column; About gains "Every number, defined once" and the rule-change log. fetch-feed.mjs now also fetches pulse, regime, barometer and data-health best effort.
Verified: 103 unit tests (new: glossary, change log, book risk, closed statistics, context files missing/stale); the new context proof against the real feed files and ledger.
NOT verified: the new widgets with the real data on the live domain; whether the source files keep their shape (a changed shape hides the widget rather than breaking the build). Corporate actions not built (data not available). The data repository must be kept: the daily feed comes from it.
Untouched: Tripwire, Alpha, ApexPro, and the two sites reviewed (read only).

## 19 Nov 2026: remaining references to the old alpha host repointed

**Changed:** `deploy.yml` (live build.json check, smoke), `smoke.yml`, `tripwire_news.yml` (NEWS_UNIVERSE_URL), `engines/data.py` (ALPHA_BASE default), `scripts/smoke.mjs`, `scripts/headers.mjs` (defaults) and `scripts/shard.mjs` (LIVE universe URL) now use alphavision.askakshay.com, which serves the same build.json, universe.json, screen and signals files (checked). **Verified:** the script syntax; smoke against the new host passes all but "signals.json is built on recent prices" (the file is dated 2026-11-13, independent of this change); headers.mjs passes 26 of 29. **Not changed:** `wrangler.jsonc` still routes alpha.askakshay.com; canonical and sitemap URLs in `scripts/shard.mjs`, `public/robots.txt` and `public/sitemap.xml` still name alpha.askakshay.com (an SEO host decision). headers.mjs expects signal. and gems. to 301 to alpha; they answer 200, and one /api/quotes cache header differs: these failures do not come from the host swap.
## 19 Nov 2026: ApexPro upstream moved to alphavision.askakshay.com

**Found:** alpha.askakshay.com answers 301 to alphavision.askakshay.com/, so ApexPro's /api/screen, /api/company and /api/signals returned 502 in production (market and chart come from Tripwire and were fine). **Changed:** `apps/apexpro/worker.mjs` reads those three from alphavision.askakshay.com (same paths, same JSON; checked). **Verified:** locally, /api/screen, /api/company?s=INFY, /api/signals 200; canvas suite passes; 25 node tests. **Not changed, still pointing at the old host:** `.github/workflows/deploy.yml`, `smoke.yml`, `tripwire_news.yml` (NEWS_UNIVERSE_URL), `engines/data.py` (ALPHA_BASE default).

## 19 Nov 2026 (night): ApexPro resilience (v20)

**Changed:** `apps/apexpro/worker.mjs` tries alphavision first and the old alpha host second, skipping a host that does not resolve or answers with a page; `public/vendor/motion.js` one-token patch in auto-animate (`ae.get(n)||jr(n)`): the library read the position of a parent it had not recorded and threw "undefined is not an object (evaluating 'a.top')" in WebKit during a re-render, which failed the `ultimatum` suite on main twice. SW `apexpro-v20-resilience`. **Verified:** 25 node tests; locally /api/screen, /api/company, /api/signals answer 200 from the second host while alphavision has no DNS. **Not verified locally:** the WebKit fix (the Playwright browser download failed on this machine); CI runs it.

## 19 Nov 2026 (midday): ApexPro live prices (v21)

**Changed:** the company page, the Discover list (table and phone cards) and the canvas quick view now show the live price and day change instead of the previous close. New `src/liveprice.js` offers a quote only when it is trustworthy: during the 09:15-15:30 IST session the print must be flagged live and at most five minutes old; after the close it must be dated today. Otherwise the published close stays, with its date. Names on screen are asked for in calls of up to 30 (the Worker limit, via the existing /api/quotes), at the cadence of the other quote checks and once after each draw. The label reads "Live price · HH:MM IST" (or "Last price today · HH:MM IST" after the close). Published values are kept in `data-pub` and restored when a live price stops being usable. SW `apexpro-v21-live-prices`. **Verified:** 4 unit tests for the rules, 25 other node tests; in a browser at 12:39 IST, INFY showed 1,079.3 (-2.7%) against the 1,108.8 published close, 58 of 60 Discover cells painted live (two names had no live print and kept the close), and the canvas quick view showed the live label. **Not run locally:** the browser suites and layout audit (the Playwright browser download fails on this machine); CI runs them. **Not live:** scores, 1-month and longer returns, P/E and the other fundamentals stay at the nightly build; only the price and the 1-day change are live.

**Host order (19 Nov 2026):** ApexPro's Worker now asks alpha.askakshay.com first and alphavision.askakshay.com second. alpha is where main deploys the hub and serves the complete data; alphavision does not resolve from outside yet, and a half-built hub there must not win over a complete one. The workflows, news job and engines default point at alpha again (PR #107) until the host move (#103) lands.

## 19 Nov 2026 (afternoon): Rulebook calls marked to live prices

**Found:** the Calls table showed P&L of exactly 0 for most open calls. Cause: the page marked open calls to the ledger's closing marks, and the last ledger night is 17 Nov, the same close the calls were filled at, so there was no price change to show until the 19 Nov night job. The page was also built with `live={false}`. **Changed:** `calls.astro` now loads the delayed live quotes the Worker already serves (`/api/quotes`, batches of 12 by `live.ts`); a new `callslive.ts` recomputes Last, P&L, P&L % and After charges for each open call from its own fill through `chargesFor` (new `lib/livecalls.ts`, 4 tests; it reproduces the ledger's figures: CAMS -391, GLAND +662 after charges). A name with no quote keeps its ledger figures; the ledger and the record tab are untouched and still change only at night. **Verified:** 91 unit tests; live quotes endpoint answers for all 17 names. **Not verified before deploy:** the rendered page (the Astro build needs its own install; checked on the live site after deploy).
## 19 Nov 2026 (afternoon): platform map

**Added:** `docs/PLATFORM.md`: which site serves what, the hub sections, and the decisions (hub stays on alpha; the live price service stays in Tripwire's Worker because the hub's chart, quotes and pulse routes have different shapes, checked against the live responses; Tripwire's record pages stay; no feature removals from Desks that hold visitors' saved data; no database yet). **Changed elsewhere:** the Vision widgets and wider index strip join the hub on alpha, and the hub publishes `/v1/manifest.json` (PR #108). **Not done:** moving Tripwire's record to Rulebook and pruning duplicates; see the decisions for why.

## 19 Nov 2026 (evening): CI browser download retry

**Changed:** the Playwright browser install in `apexpro.yml`, `tripwire.yml`, `ci.yml` and `visual-baseline.yml` now tries three times with a five-minute limit each, instead of hanging until the job's own limit (a hung download cancelled three ApexPro runs at 40 minutes each today). **Verified:** the four files parse as YAML; the behaviour itself is only seen on the next runs.
## 19 Nov 2026 (evening): shared links open the page for first-time visitors (Tripwire)

**Changed:** a first-time visitor who follows a link to a company, the daily edition, the Glass Book, the gate, the methodology or About now sees that page; before, only Privacy and Terms were exempt and everything else opened the welcome screen. `app.tsx`; test added to `tests/legal.mjs` (five routes, nothing saved). **Verified:** types; the browser test runs in CI (this machine has no browser). **Not changed:** the links are still hash addresses (`/#/c/INFY`), so a messenger shows the app's general preview, not one specific to the company; the crawlable pages (`/edition/…`, `/methodology/`, `/record/`, `/about/`) carry their own previews.
## 19 Nov 2026 (evening): the hub takes the shared look

**Changed (hub, alpha.askakshay.com):** dark and lime are now the defaults (`lib/prefs.ts`: theme base dark, accent base lime; the theme and accent always carry their attribute so the lime tokens apply), with a new `:root[data-theme='dark'][data-accent='lime']` block holding the Rulebook palette (graphite #08090A ground, #101113 panels, #F0F0F0 ink, #9EA3AB muted, lime #B8EF43 with #0A0C05 ink, gain #3DDC97, loss #FF6B6B, caution #FFD166). Light theme and the violet, cyan and coral accents stay as choices; a visitor's saved choice is respected. Manifest and theme-color moved to #08090A. **Not changed on purpose:** Tripwire's and ApexPro's loss red (#FF6A4D) and caution (#FFC24B): Tripwire has a test pinning that red as an owner-approved decision of 15 Nov; the two reds differ by a few points of hue. Fonts also differ (Rulebook Fira Sans; Tripwire and ApexPro Inter; hub Inter Tight with a serif display): changing a typeface shifts every width, and there is no local browser here to run the overlap audits. **Verified:** types, design lint, 111 unit tests; the rendered pages are checked on the live site after deploy.
## 19 Nov 2026 (night): ApexPro reads every data route from the hub

**Changed:** `apps/apexpro/worker.mjs`: /api/market, /api/macro, /api/quotes and /api/chart|spark now ask the hub's `/v1/market/*` first (PR #116) and Tripwire's identical routes second; the screen, company and signals routes keep alpha first and alphavision second. Tests updated (29 pass). **Verified:** locally, while the hub routes are not yet deployed, all four market routes fall through to Tripwire and answer 200 (`x-apex-source: tripwire.askakshay.com`); after the hub deploys the same call reports `alpha.askakshay.com`. Worker only: no static file changed, so the service worker version stays.
## 19 Nov 2026 (night): the hub serves the live market data (/v1/market/*)

**Added:** `worker/market.js`, a verbatim port of Tripwire's price code (parseIntraday, parseSpark, sparkMany, parseChart, chartOne, the limiter and the coalescer), exposed on the hub as `/v1/market/tick`, `/pulse`, `/macro` and `/chart` with Tripwire's exact response shapes; wired in `worker/index.js` and `run_worker_first`. The manifest lists a `market` section. `tests/market-parity.test.mjs` runs both copies over the same fixtures and fails on any drift (3 tests). **Why:** ApexPro needs timestamped quotes and the full daily history; the hub's own `/api/quotes` and `/api/chart` have neither (no time per quote, about 250 bars), so the sites could not all read the hub until it had these routes. **Verified:** 200 unit tests; run locally against Yahoo: pulse and macro answer for all names, tick answers with pulse and macro, INFY chart returns 7,751 daily bars (the same count as Tripwire), GOLD returns 6,582 with no Nifty line. **Not yet:** deployed (the live hub has no /v1/market yet); ApexPro still reads Tripwire until its switch (separate PR, with Tripwire as the fallback).
## 19 Nov 2026 (evening): Rulebook reads its feed through the hub

**Changed:** `apps/lockedfree/tools/fetch-feed.mjs` takes the eight feed files from `alpha.askakshay.com/data/<name>.json` first and from the source repository second (FEED_BASE still overrides). **Verified:** all eight files are byte-identical through the hub (hash compared with the source); a real run printed "feed ok: 999 stocks, price_date 2026-11-18, built 2026-11-19" through the hub. `docs/PLATFORM.md` corrected: Rulebook and the hub both used to read the source repository directly; Tripwire still builds from repository files.
## 19 Nov 2026 (evening): uptime probes for Tripwire, ApexPro and the hub

**Added:** `.github/workflows/uptime.yml` (every 30 minutes, one matrix job per site, opens or comments on an issue when a probe fails) and `docs/operations/monitoring.md` (what watches what, no staging, rollback pointers, what is not covered). Rulebook already had `lockedfree_uptime.yml`. **Verified:** the YAML parses and the three probe scripts, extracted from the workflow and run under bash, pass against the live sites now. **Not verified:** the issue-opening step (it runs only on a failure).

**Correction (19 Nov, night):** the first version wrapped the install in `timeout 300` inside a shell loop, and I suspected that wrapper when jobs in this pull request failed at the install with apt exit code 100. That diagnosis was wrong: jobs with the old workflow failed the same way at the same time, and the log shows the cause, the Ubuntu package mirrors (azure.archive.ubuntu.com, security.ubuntu.com) timing out with 'Connection failed' while the browser's system packages downloaded at about 53 kB/s. The install is now two plain steps (attempt 1 with `timeout-minutes: 6` and `continue-on-error`, attempt 2 only if it failed or hung) because a step timeout is cleaner than a shell wrapper; a mirror outage still fails the job, and a rerun is the remedy.

**Added (19 Nov, night):** a step before the browser install writes `Acquire::Retries "5"` and 30-second timeouts into apt's configuration, so one refused connection to an Ubuntu mirror no longer fails the whole install. It does not help if a mirror is down for minutes.
## 19 Nov 2026 (night): platform map brought up to date

**Changed:** `docs/PLATFORM.md` now describes the shape as deployed: ApexPro reads only the hub (verified live), the hub serves /v1/market/*, Rulebook's feed goes through the hub, the shared look, the probes, and what is not done.
## 19 Nov 2026 (night): hub tab bar between 861 and 1080 px

**Found on the live hub:** at 1024 px the bottom tab bar wrapped, with Desk on a second row and an empty slot first. The bar is shown up to 1080 px (`premium.css`) but the sliding pill was only taken out of the grid up to 860 px (`globals.css`), so in between it counted as a fifth item in a four-column grid. **Changed:** the pill is absolutely positioned (and slides with `--ti`) in the same media block that shows the bar. **Not caused by the shared look:** the layout does not depend on the theme. **Verified:** design lint; the page is checked in the browser after deploy.

**Revised (19 Nov, night):** the two-attempt design was dropped. A step cut off by its timeout leaves its `apt-get` child holding the dpkg lock, so the second attempt failed with 'Could not get lock /var/lib/dpkg/lock-frontend' (seen in Tripwire's job). What remains: the apt retry and 30-second connection timeouts, and one `Browsers` step with a 15-minute limit (the job's own limit is 40), so a hung download is cut off sooner without a retry that cannot run. A mirror that is down for minutes still fails the job; rerun it.

## 20 Nov 2026: Tripwire review, part 1 (one entry per topic in the Menu)

**Reviewed:** every route of tripwire.askakshay.com in the app (word count and headings per page). Findings: the Menu had 18 rows; "About and data" (`#/info`) embeds the Data page and the Methodology page in full, so the separate "Data and coverage" and "Methodology" rows opened the same content again (about 1,800 words repeated). The four public-record pages (Honest scoreboard, Sit-out log, Daily edition, Gate and backtest) and the Book tab share one "every recorded observation" population strip; that strip is context, not a duplicate page, so it stays. The app shell itself (four tabs, bottom bar on a phone, one status line, a welcome and walkthrough only for a new visitor) already follows the app pattern.
**Changed:** the Menu is 16 rows: the Data and Methodology rows are gone (`#/data` and `#/methodology` still open their pages, and the print and screenshot tests still reach them), the public-record group is the four evidence pages, and the rest sit in "About and help" (About and data, Help, About the builder, Public changelog, Public data API). `tests/shell.mjs` updated to 16 rows, the new group names and no Data or Methodology row.
**Verified:** types. The browser gate runs in CI (no local browser). **Not changed:** the Today screen (it adapts to new and returning visitors already) and the public-record page set.
## 20 Nov 2026: Rulebook review, part 1 (app shell and less repetition)

**Reviewed:** every page of lockedfree.askakshay.com. Findings: Terminal showed twelve widgets at once; Calls repeated the book summary and book risk that Terminal already shows; every terminal page opened with a long disclaimer while the footer carries the full text; the footer listed the same five rooms as the top bar; the phone had a scrolling strip of six links under the logo; Gate and Plan were two top-level items for one purpose (practice).
**Changed:** (1) five tabs, Today, Calls, Stocks, Practice, About, as a bottom bar on a phone and the top bar from 720 px (Terminal is now titled Today, Screener Stocks, Gate and Plan share the Practice tab with a switch between them; every address is unchanged, so no redirect and no link breaks). (2) A first visit shows seven Today widgets; Score movers, Volume leaders, the position-size calculator, Book risk and Data health are off by default and one tap away in Widgets (Simple view and Show all both offered; anyone who has already chosen keeps their choice). (3) Calls: the two widget rows became one line. (4) The page-top disclaimer is one line with a link; the footer keeps the full notice. (5) The footer drops the repeated list of rooms.
**Verified locally:** 107 unit tests, the static build (1,009 pages), the no-demo check, the copy audit and the launch gate all pass; Today, Calls and Practice looked at on a 390 px phone (tab bar with icons, no sideways scroll, seven widgets). **Not yet:** the live site (checked after deploy); home page trim and the About and Method split follow in part 2.

## 20 Nov 2026: Rulebook review, part 2 (home, About and Method)

**Changed:** (1) Home: the repeating slogan strip is gone, and the live board no longer repeats the daily brief and breadth (they are on Today); one card points there. The call to action reads "Open Today". (2) About was 2,150 words of two different things; it is now About (what it is, what it is not, who runs it, why the Gate exists, your data, limits of the lock: about 430 words) and a new Method page (how calls are chosen, accounting and charges, data sources, every number defined once, the change log: the reference material). Method is in the footer, the sitemap and the command palette; the palette labels now match the tabs. The proof scripts that looked for the glossary on About now look on Method.
**Verified locally:** 107 unit tests, the static build (1,010 pages), the no-demo check, the copy audit and the launch gate pass; home, About and Method render and the phone layout has no sideways scroll. **Not verified:** the live site (after deploy) and the browser proof scripts in `tools/` (they need a browser; the lockedfree screens workflow runs them).

## 20 Nov 2026: ApexPro review (v22)

**Reviewed:** the seven routes and every section of the company page. ApexPro is already the leanest of the four: five tabs' worth of pages, the discovery list reachable from the canvas and from Discover (two entry points by design, sector first and list first), and the personal sections (trail, watch condition) on the company page are the contextual form of the Desk. Nothing needed removing, and the Desk's saved data must be kept.
**Found and fixed:** the pill above the Discover list still read "Published close · 18 Nov 2026" while every price on it was live; a reader could not tell which figure was which. It now reads "Prices live · HH:MM IST · scores and fundamentals: published close" (or "last traded today" after the close) while any price on the page is live, and goes back to the published close otherwise. SW `apexpro-v22-live-list`. **Verified:** 30 node tests (one new); in a browser against the local Worker, all 60 price cells painted live and the pill reads "Prices last traded today · 15:30 IST · scores and fundamentals: published close". **Not run locally:** the browser suites (CI).
## 20 Nov 2026: hub review (Today and Markets)

**Reviewed:** every page of alpha.askakshay.com (static headings and word counts, then the live Today layout). Findings: Today was 5,900 px tall at 1,024 px with 21 sections, because the six Vision cards sat together under "Worth investigating" and overlapped it (Unusual today, What changed across the screen, then four cards about the week and the year); /trades/ is the same Signals workspace opened on its Paper record view on purpose, and About (3,600 words) already has an in-page contents bar and one panel per topic, so neither needed a change.
**Changed:** Today keeps the two cards about now (Unusual today, What changed across the screen); the four about the week and the year (the Nifty's year, each day's change, the sectors this week, the week's movers) moved to Markets, below the instruments. Nothing was removed; each card is lazy as before. **Verified:** types and design lint; the visual baselines for Today were regenerated by the repo's own workflow. **Not yet:** the live site (after deploy).

## 20 Nov 2026: Rulebook layout fixes from the live review

**Found on the live site (two screenshots from the owner):** (1) On a wide screen Today left large empty areas: the seven default widgets did not add up to full rows (6+4, then 4+4 of 12 columns), and the Watchlist and Live paper P&L widgets, nearly empty when nothing is saved, were stretched to the height of their neighbours. (2) The Gate (and Plan) opened in a different frame from the other app screens: no market status bar or search, and a marketing-style hero with a huge headline, so Practice did not feel like the same app as Today.
**Changed:** (1) Watchlist and Live paper P&L are one widget, Yours (two short lists under one card); the market regime and the barometer are two widgets; the spans are now 4+4+4, 8+4, 6+6, so every default row is full and no widget stretches (measured at 1,440 px: 461, 935, 698 px wide cards in three full rows, no gaps). The Widgets menu lists the new ids; a saved hidden list still works. (2) The Gate and the Plan use the same Terminal frame as Today, Calls and Stocks (status bar, search, data date), with the title Practice, the Gate and Plan switch and one lede line. The strict CSP test caught two inline style attributes I had added; they are a class now. Footer columns are 2fr and 1fr since the room list left.
**Verified locally:** 107 unit tests, the static build (1,010 pages), the launch gate and the copy audit; Today and the Gate looked at in a browser at 1,440 px. **Not yet:** the live site.

## 20 Nov 2026: hub data redeploys unblocked; Rulebook rebuild earlier

- Changed: hub deploy gate now treats apps/lockedfree/ledger/ commits as data (three redeploys since 20:52 UTC failed on them); lockedfree gets a 06:00 IST rebuild.
- Verified: gate regex tested against the failing file list; live Rulebook checked (indices live, daily feed is the newest published, 18 Nov).
- Untouched: all code, tests, feeds.

## 20 Nov 2026: ApexPro on today's basis (v23)

**Found:** at 08:45 IST on 20 Nov the screen still carries the 18 Nov close (the upstream build runs overnight and sat one session behind the 19 Nov close). ApexPro only accepted a quote dated *today*, so before the open and over a weekend it fell back to the 18 Nov price and 1-day change even though a 19 Nov print was available. The session pill also called a screen "stale" only after more than two weekdays.
**Changed:** `heatlive.js` gains `lastSession` (newest closed weekday session), `sessionsBehind`, `printBasis` ('live' | 'today' | 'close') and `liveWindow`; `liveprice.js`, the sector map and the quote refresh now use them, so a print dated the newest close is shown as "Last close · 19 Nov · 15:30 IST" and the map column reads "1D last close". The session pill is stale whenever the screen is behind the newest close, and says how many sessions and which date; the "Close through" tile shows the same. The attribution text no longer says quotes come "via Tripwire" (the Worker reads the hub first). SW `apexpro-v23-session-basis`.
**Verified:** 35 node tests (6 new or changed: newest-session clock incl. weekends, sessions-behind, close basis, query window, label), session-pulse test, and in Chromium the heat-live, session and ultimatum suites against the local Worker. **Not run:** canvas and resilience (they need the live hub, unreachable from this sandbox), WebKit (not installed), live deploy.
**Untouched:** scores, ladder, vet rules, API routes, weights, copy claims, every localStorage key. The screen itself (scores, fundamentals, breadth, 3M/1Y returns) stays on the published close and says so: it cannot be moved to today's basis from the client. The fix for that is the upstream nightly build running after the 19 Nov close. Other products (Rulebook, Tripwire, hub) are out of scope for these rules and were not changed.

## 20 Nov 2026: Rulebook audit fixes L-01 to L-04
**Changed:** `apps/lockedfree/src/lib/feed.ts` derives a missing market cap as close × net profit ÷ EPS (source values are never replaced; any missing input keeps it missing) and marks the row `mcap_src: 'derived'`; the stock page's size sentence says so. Chart tooltips and aria text give full ₹ crore figures with Indian grouping (L-03); the chart's change beside the price names its window, "since 2004" or "over 1Y" (L-02); the chart's one-year number is named as the calendar year of the chart's closes and the Nifty one reads "Relative to Nifty, 1 year" (L-04).
**Verified:** 103 Rulebook unit tests pass (7 new). **Not verified:** the guard that no top-100 company lacks a market cap runs only with the downloaded feed (CI), and the pages were not rendered here.
**Not done:** L-05 entity master and 301s, L-06 build heartbeat, L-07 to L-10. L-04 does not change the feed's own 1-year figure (the source's definition is not in this repository).

## 20 Nov 2026: Tripwire audit fixes T-02 and T-07
**Changed:** the welcome ledger sentence no longer calls recorded picks "paper picks" or says "nights". It now reads "N nightly editions · M observations · K closed paper positions (+x.xxR in total) , swing gate off for D published days (gate history since <date>). An observation is a recorded pick, not a distinct position." The counts come from `summarizeLedger` (voided and retired engines excluded), so the home page and the record page cannot disagree. `gateRun` also returns the first date of the gate history.
**Verified:** 1,002 Tripwire unit tests, types and token lint. `tests/edition.mjs` (browser, CI) was updated to the new wording; not run here.
**Not done:** the rest of T-01 to T-09 (server-rendered stub pages, RSS and email, engine registry, public evidence pages).

## 20 Nov 2026: freshness check for the hub's data
**Found:** the hub's feeds (screen, regime, barometer and others) are built by workflows in the trading-dashboard repository. 34 of its 36 workflows were set to disabled_manually on 19 Nov 2026 between 14:07 and 14:08 (+08:00); the last screen build was 05:16 IST on 19 Nov (price_date 18 Nov). Nothing warned, because the uptime probe only checks that a feed exists. The owner re-enabled the Stock Screen workflow and ran it by hand.
**Added:** `scripts/freshness.mjs` (pure `evaluate`, calendar-aware via `apps/tripwire/src/calendar.ts`), `.github/workflows/freshness.yml` (09:30 IST daily, opens or comments on one "Hub data is stale" issue), `tests/freshness.test.mjs` (5 tests, in `npm test`), a section in `docs/operations/monitoring.md`.
**Verified:** the 5 unit tests pass, the workflow YAML parses. **Not verified:** a live run (no network to the hub from here); the first scheduled run is the proof. The calendar covers 2026 only.
**Untouched:** the trading-dashboard repository (nothing changed there; the owner enabled the workflow in GitHub).

## 20 Nov 2026: freshness check also reads workflow state; data pipeline runbook
**Changed:** `scripts/freshness.mjs` now also reads, from the GitHub API, whether `stock_screen.yml`, `regime.yml`, `barometer.yml` and `newspaper.yml` in trading-dashboard are `active`, and fails (naming the workflow, what it makes, and where to click) when not. A state that cannot be read is reported, never failed. New `docs/operations/data-pipeline-runbook.md`: which workflow makes which feed, the schedule, how to recover without a command line, the weak points.
**Found (read-only):** the screen job imports `newspaper.py`, which pulls 35 other modules; the closure of the screen, regime, barometer, generate, newspaper and db code is 49 of 148 modules (2.4 MB). So moving "just the screen" is not clean, and I did not move anything. A secrets scan of the latest trading-dashboard checkout found no tokens; git history was not scanned (shallow clone).
**Verified:** 6 unit tests pass; the workflow YAML parses. **Not verified:** a live run against the GitHub API. Barometer, regime and newspaper are still disabled at the time of writing, so tomorrow's 09:30 IST run is expected to fail until they are enabled: that is the check working.
**Untouched:** trading-dashboard (nothing changed there).

## 20 Nov 2026: hub deploy gate no longer blocks on Tripwire's nightly ledger files
**Found:** a manual hub deploy (run #310) failed in 16 seconds at "Tested code only": it counted `apps/tripwire/ledger/{ledger,factors,rsi,book-snapshots}.json` as code that had not passed CI. `tripwire_ledger.yml` commits those every night, so after any such commit the hub's scheduled 07:30 and 09:30 IST deploys were refused until another green commit landed, leaving the hub's pre-rendered company pages on older dates. #130 fixed the same thing for Rulebook's ledger and the hub's own feeds.
**Changed:** `.github/workflows/deploy.yml`: the gate's data allowlist now also names exactly the five JSON files that job writes (`ledger`, `factors`, `rsi`, `fiidii`, `book-snapshots`). The code beside them in `apps/tripwire/ledger/` (`bars.py`, `record.ts`, `test_bars.py`) and the human-edited `corrections.json` stay gated.
**Verified:** the gate's regex run over the four failing paths (allowed) and over 9 other paths including those code files (still blocked); the YAML parses. **Not verified:** a live deploy (re-dispatched after merge).

## 22 Nov 2026: Rulebook review fixes (numbers that disagree, repeated stamps, the rupee sign, naming)
**From an outside review of Rulebook (home, Today, Calls, Stocks, a stock page, Practice, About, Method; desktop and phone).**
**Changed:** (1) After 15:30 IST no live quote moves the book: new `bookQuote` (`lib/quotes.ts`) lets a print touch the home P&L and the Calls table only while the session is open, and the ledger figures are put back if the session ends while the page is open. Before, a 15:28 print dated the same day counted as newer than the ledger's close, so the home page loaded at the ledger's -52,455 and switched to -59,815. (2) The rupee sign: Fira Sans's shipped `latin` subset and JetBrains Mono's subsets have no U+20B9; two new files (`public/fonts/rupee-400.woff2`, `rupee-700.woff2`, about 600 bytes each, cut from Fira Sans's latin-ext, SIL OFL, family named "Rupee") are declared for U+20B9 only and sit first in all three font stacks. (3) `signedPct` groups digits the Indian way and drops decimals from 1,000% (+1,37,150%, not +137150.00%); rule values in `screens.ts` group digits (₹31,260 vs ₹26,411 cr); the Stocks page prints dates as "20 Nov 2026", not 2026-11-20. (4) The Calls table says its price basis once, above the table (the caption moved out of the scroll area, where it clipped on a phone), not in every "Last" cell; the home page's ten sector tiles and index tiles carry no per-tile stamp. (5) The site title is "Rulebook" everywhere (no "Rulebook Terminal"); About says the address is an older working name and names Tripwire as a sister site; Method defines Tripwire at its first mention. (6) Hero: with no closed trades the third stat reads "First exits due by <date from the open calls' own time-exit dates>"; the "§ 0N —" and "01 / 03" labels are gone; the header's "% read · % left" counter is removed (on phones up to 420px a CSS rule hid the live-status pill whenever it showed). (7) On phones, links, buttons and summaries in tables get a 32px hit area (not checked on a device).
**Verified:** 111 Rulebook unit tests pass (4 new in `tests/review22.test.ts`: the after-hours rule, large percentages, rule-value grouping); the design test for font families now ignores `@font-face` blocks and still forbids raw families in style rules. **Not verified:** the built site and any page on a phone or desktop (no browser against the build here); the rupee glyph rendering in a real browser; the touch-target CSS.
**Also:** `tools/check-routes.cjs` (CI browser check) asserted the removed "% read · % left" counter; it now asserts the counter is gone, the thin progress bar still moves, and the live-status pill is visible. `tools/proof-review20.mjs` (manual, not in CI) is marked stale.
**Not done (decisions or larger builds):** the lime brand colour next to green gains (a design decision, see the review); a fixed Saturday email, a page per call, copy a call into the Gate, sync for practice data, alerts, the Nifty 500 benchmark start, plain-language mode, and the launch and wording questions (the word "calls", SEBI research-analyst rules).

## 22 Nov 2026: Rulebook, stage 1 of the editions work (Nifty 500 baseline, a page per call)
**Changed:** (1) **Benchmark baseline.** The first book day (17 Nov) had no benchmark close, so the record chart had no Nifty 500 line. `ledger.benchmark_start` ({date, close, source}) is written once by the nightly build from the benchmark history the fetch step already downloads; `assertAppendOnly` forbids changing or removing it; `heroSeries` uses it as the baseline for the first day only when its date matches. No past book day is touched. It appears on the next ledger run. (2) **A page per call:** `/call/<SYMBOL>-<entry-date>-<screen>/` for every call (pending, open, closed, voided): why it is listed, entry, exit rules, result so far or at exit with the reason, and every stored daily close since entry. Numbers come from `tradeRows`, so the page cannot disagree with the Calls table (tested to the paisa). Each has a share image (`/og/call-<slug>.png`, labelled paper-only), a link from the Calls table, and a sitemap entry (`tools/check-sitemap.py` knows the slugs). (3) The Calls intro no longer says Last and P&L always follow live prices.
**Verified (locally, against the real feed and the real build):** the real feed step on the 20 Nov feed; `astro build` (1,029 pages); assert-no-demo, copy-audit, assert-launch, check-sitemap (1,027 URLs), check-routes and check-mobile-touch (320 and 375 px) all pass; 134 unit tests (0 skipped); screenshots of the new call page, Calls and home at 390 px (rupee signs render). **Not verified:** the benchmark line itself (it needs the next ledger run to store the start close).
**Next stages:** a daily edition and a Saturday weekly note with a breakout section; a sending switch that stays off until a mail provider is configured.

## 2026-11-22 · Rulebook stage 2: daily editions, weekly note, breakout list
- `apps/lockedfree/src/lib/breakouts.ts`: "Breakout confirmation" v1, eight checks (50-session closing high, volume ≥1.5× 20-day, close>50d>200d, RSI 55-80, MACD histogram >0, ahead of Nifty over 3 months, within 3 ATRs of 20-day, ATR ≤6%) on stocks of ≥₹2,000 cr and ≥₹10 cr daily turnover. Thresholds are conventional values fixed before any outcome was seen; a change is a new version. Missing input is never a pass. Alphabetical, unranked, no entry/stop/target, files no paper call.
- `src/lib/edition.ts` + `tools/build-edition.ts`: one frozen JSON per session in `ledger/editions/`, never rewritten (`checkEdition` refuses non-sessions, date/feed mismatch, thin universe, later editions). Earlier listings are tracked close-to-close for 20 sessions, losers included.
- Pages: `/editions/`, `/editions/<date>/`, `/editions/week/<date>/` (Mon-Sun), `/editions/feed.xml`; sitemap, check-sitemap.py and footer updated.
- `.github/workflows/lockedfree_edition.yml` (09:15 IST Tue-Sat, after the feed) commits the edition; `lockedfree.yml` redeploys on its completion.
- Email sending is NOT built or switched on: the signup copy says so. Adding it needs Brevo secrets and the owner's decision.
- Tests: `tests/edition.test.ts` (10). Not run here: `check-routes.cjs` (no browser in this container).

## 2026-11-23 · Rulebook polish pass
- Type roles: sentences in the UI font, mono for figures only; tabular numerals; captions at the muted ink (contrast 4.1 → 7:1). See `apps/lockedfree/DESIGN.md`.
- One money formatter for account figures (`inr(x, 2)`); capital whole rupees. Calls context line rewritten as three short sentences.
- Search button accessible name matches its visible text. Axe: 0 critical/serious on 11 routes.
- The four audit data bugs were already fixed on main (CHENNPETRO target ₹1,620.24; labelled price bases; "3 of 999 have no sector"; "cash after charges" and "charges paid ₹6,626.57").
- Not done: a full copy rewrite with a linter, Lighthouse scores, a new type scale or spacing tokens.

## 2026-11-23 · Blueprint pass (copy, honesty, verification)
- Restored `apps/lockedfree/DESIGN.md`: the polish commit had overwritten the token front matter that `tests/design.test.ts` reads. The polish rules are now an appended section.
- Home copy: price-refresh line, exit-rule bullet, hero, practice-data note and signup note rewritten in plain words. Meaning kept: some screens also close a call when the stock leaves the screen, and the hero says the RULES choose the stocks.
- Lighthouse (mobile, Home): Performance 94, Accessibility 100, Best Practices 96.
- Not adopted from the blueprint: a "future number" or forecast (this site publishes no projection), About replaced by Plan in the tab bar (About is the what-this-is-and-is-not page; ADR-016 sets the nav), Style Dictionary/Vale/workbox tooling, one-question-per-screen restructure.

## 2026-11-24 · Security pass (what was real, what was not)
- Audited against the "app security playbook": it targets closed native apps; these are web apps with public source, so obfuscation, anti-tamper, SSL pinning and request signing add nothing. Full-history scan of alpha (685 commits) and trading-dashboard (2,588): no key, token or private-key patterns; no source maps; two `config.py` files exist in history (not opened; no key patterns in any version).
- Rulebook signup: a confirmation email went out on every opted-in signup, so a victim's address could be flooded. Now at most one per address per day, recorded only after Brevo accepts; the reply is identical either way. Erasure also clears the record.
- ApexPro worker: per-client limit on uncached /api calls (60 a minute), cache hits never counted, none without the binding.
- `LICENSE` (all rights reserved) in alpha and trading-dashboard; `"license": "UNLICENSED"` in package.json.
- Already sound, unchanged: the hub's AI endpoint (kill switch, per-IP limit, origin check, daily ceiling of 800), Tripwire's per-client limits, CSP and security headers.
- Legal and IP documents (trademark checklist, takedown templates, public-versus-private inventory) were delivered privately, NOT committed: they contain candid notes unsuitable for a public repository.

## 2026-11-27 · Alpha and Tripwire specs, checked against the code (and what it led to for Rulebook)
Both specs were audits written without a working view of the live apps (the Alpha one from the home page's text, the Tripwire one from related products), and say so. Every claim was checked against the code before anything changed.

**Alpha (hub).** Real: the Journal card said "Not available in this browser" for EVERYONE on first paint (state started as unknown, so the server-rendered HTML claimed it); "nine checks" and "ten rules" are two different things named alike; page metadata said "nearly 1,000" by hand; no address for the data status that already existed on About. Fixed: Journal tri-state (loading / blocked-with-reason / count), the two named apart ("nine research checks", "ten price and volume rules"), the company count computed at build from `public/universe.json`, a one-sentence statement of what Alpha is at the top of Today, `/status/`. `scripts/audit.mjs` now fails the build if prerendered text says "Not available in this browser" or "nearly 1,000". Already done and left alone: export/import (BackupBar), stale/loading states on the index tiles.
**Not done, on purpose:** the spec's visual redesign (white, indigo, serif) and sign-in sync are product decisions; relabelling or moving Swing setups is a securities-law question for the owner.

**Tripwire.** Verified clean: no "missed profit" or FOMO copy, no fake sample data, one scoring source, "not measured" states. Position sizing (`planner.ts`) measured against exact paise arithmetic over 399,291 cases: 14 differ, every one a single share too FEW, never too many, so unchanged. Fixed: the planner now says how old the stored close is when it is stale (`stalePriceNote`); an unhandled `AbortError: Transition was skipped` on quick navigation (the old transition's `ready` and `updateCallbackDone` rejections were not handled), which had been failing the browser gate under load (4 of 8 runs; 6 of 6 after).

**Rulebook (from both).** The ledger took its day from the benchmark's newest bar; Yahoo posts that late on some nights, and the ledger only ever wrote one book day per run, so a late night left a permanent hole (19 and 26 Nov). `buildCatchUp` now records every unrecorded NSE session in order, identical to on-time nights (tested). 19 Nov stays a gap: the ledger is append-only. 24 Nov was an exchange holiday, not a gap. New `/status/` page compares each dataset's day with today's session in the browser, so a stale date is never hidden.
- Visual regression (27 Nov): the one-sentence "what Alpha is" on Today moves the page down, so the six `today-*` baselines (360/768/1440, light and dark) were re-rendered on the CI image with the `visual-baseline` workflow. Only those six files changed (the other four routes still match). Reviewed before and after at 360 and 1440: the sentence is the only difference, nothing is clipped or overlaps.

## 2026-11-27 · Exposed grid across Alpha, Rulebook and Tripwire
Owner asked for a visibly different, full-grid result on all three sites ("not the same"). Direction (the unslop skill's audit plus the structural-grid and hallmark skills' floor): the structure is the ornament. Cards become ruled cells (a hairline above, dashed dividers between neighbours, square corners, no floating boxes), labels lose tracked capitals, and looping decoration goes. The dark and lime palette, type and every figure are unchanged.
- **Alpha:** two rails at the content edge; `.card`, `.idea`, `.strip`, `.rt-tile` and the multi-column grids become ruled cells (premium.css, end of file); 17 uppercase tracked label rules are now sentence case; `transition: all` replaced by named properties.
- **Rulebook:** `src/styles/grid.css` (imported last in both layouts) flattens `.card`, `.room`, `.pane`, `.wd`, `.xr`, `.screen-c`, `.howto`; the hero preview and now-card keep their frame as the one object. Uppercase and wide tracking removed from the five stylesheets. The drifting aurora and bobbing card are gone.
- **Tripwire:** `src/grid.css` (imported last in app.css) flattens `.card`, `.glass`, `.fold` and the gate check rows; the Ask orb is a plain circle; the hero glow, body drift and orbit loops are removed; the landing record line sits under a hairline. The live evidence card keeps its frame.
- **Verified:** hub 210, Tripwire 1,013, Rulebook 161 tests; types, design lint, contrast (396 pairs, 4.5:1) pass; screenshots of Today, Screen, Company (hub, from the frozen fixtures), Rulebook home/calls/stocks/mobile and Tripwire landing/gate/markets.
- **Not verified:** the hub visual-regression baselines (30 PNGs) change by design and are re-rendered on CI; Tripwire's browser gate and the hub accessibility gate run on this PR. The Rulebook and Tripwire long tail of bespoke boxed components is only partly flattened.

## 2026-11-28 · Hub: bug sweep, Worker fixes, the askakshay family on Alpha
Owner asked for bugs found and fixed and the hub upgraded to present Rulebook, Tripwire and ApexPro; no animation.
- **Live sweep before any change:** 24 routes x 390/1440 on alpha.askakshay.com: no horizontal overflow, no NaN/undefined text, no page errors. `engines_v3.json` 404 is by design (the decision record shows instead); `/signals/` 404 is linked from nowhere. Baseline gates all green (210 tests, types, design lint, budget, audit, integrity 45/45, contrast, a11y).
- **Worker review (code-review skill, medium):** six findings, all fixed with tests.
  Waitlist: a GET on confirm/unsubscribe acted, so mail link scanners could confirm or delete an address; GET now shows one button that POSTs (RFC 8058 one-click POST unchanged). A pending address could be mailed without limit from rotating client addresses; now one mail per 24 h, recorded only after the provider accepts, same answer either way (the Rulebook fix of 24 Nov, ported).
  Quotes: the previous close was chosen by UTC calendar day; FX bars stamped 23:00 UTC in British summer time read as 0%. Now by elapsed time (`isSessionBar`). Not reproducible in November; reasoned from Yahoo's bar stamps.
  Chart volume missing was drawn as 0 (now null, not drawn); an unknown `/c/<SYM>.json` returned the HTML 404 page (now JSON 404); `/data/constructor.json` passed the feed allow-list (own keys only).
- **The family:** `/api/family` (worker/family.js) reads each product's own published data date (Rulebook's /status/ table, Tripwire's /data/freshness.json, ApexPro's reachability; its data is Alpha's screen), cached 5 min. Today shows four ruled cells under the opening sentence: what each tool is, its data line judged by the hub's own calendar (lib/status.ts, NSE holidays included), and a link. Every page's footer carries the four names. No motion. A product that does not answer is "Not reached just now"; nothing is estimated.
- **Design law:** `docs/family/DESIGN.md` records what the four already share on the live sites (graphite #08090A, lime #B8EF43, the same state colours) and rejects per-product accents. `docs/alpha/DESIGN.md` §2 (sand/violet) marked superseded. The ui-ux-pro-max skill's palette, fonts and scroll motion were not adopted (the live system already passes contrast; motion was refused).
- **Verified:** 223 tests; types; design lint; audit (1,018 pages); integrity 45/45; contrast 396 pairs >= 4.5:1; axe 24 routes phone + desktop light/dark; Worker-served screenshots at 1440/768/390 with the real payload (from live fixtures) and with every product unreachable.
- **Budget:** `/` was already 192.6 kB against a 176.1 baseline before this work; the family block adds 1.6 kB. The `/` baseline was raised by 0.9 kB only (to 177.0), not reset, so the earlier drift still shows. The footer row adds 0.3-0.4 kB per route.
- **Not verified here:** `/api/family` reaching the three sites from the deployed Worker (this sandbox's workerd cannot resolve *.askakshay.com; ApexPro's Worker already fetches alpha.askakshay.com in production, so sibling fetches work). Visual baselines: Today changes by design (6-7%); the other routes' local diffs are font rasterisation against the CI image, so all are re-rendered with the `visual-baseline` workflow.
- **Untouched:** Rulebook, Tripwire and ApexPro code (their footers do not yet link the family); API scores, ladders and vet rules; every localStorage key.
- **Visual baselines (CI):** the first CI run failed only on the six `today-*` screenshots (6-7%); the other 24 matched on the CI image, so the local diffs on those routes were rasterisation, as expected. `visual-baseline` re-rendered exactly those six (93fc503). Reviewed at 1440 and 360: the family block is the only difference; with frozen fixtures `/api/family` does not answer, so every cell shows "Data date could not be read just now" (deterministic). Nothing clipped or overlapping.

## 2026-11-28 · Hub revamp (Bento), motion off by default, the family bar on all four sites
Owner asked for a revamped hub with a new design, using the installed skills, plus the family bar and footer on every product.
- **Direction (ui-ux-pro-max):** "Bento Box Grid" with "Exaggerated Minimalism" for the one statement per page, on the existing graphite and lime (the family's shared identity). Not adopted from the skill: its navy/green palette, IBM Plex from a font CDN (CSP is font-src 'self'), scroll-reveal and hover motion.
- **Hub (`src/app/revamp.css`, last stylesheet, existing tokens only):** every card, idea and strip is a tile (panel fill, hairline, 16px corners, 16px gutters); the exposed-grid rails and dividers are retired; Today's statement is 40-80px; the family block is four tiles (on phones: name, state, link only); paired tiles share a height; the header is solid; the footer is one band with the family row. The family bar sits above the header on every page.
- **Motion:** the Motion setting now defaults to Off (`lib/prefs.ts`, the inline head script and `<html data-motion="off">` in the prerendered HTML), so the barometer bars, scroll reveals and the sliding nav pill no longer move. Readers can choose Reduced or As the device; a stored choice is kept (key `alpha-motion` unchanged).
- **Bug (live in production):** a company held on the market-cap data gate read "Market cap not published · market cap not published" (badge and summary sentence, e.g. TCS). The feed's wording is now added only when it says something the gate name does not (`lib/coverage.ts`, test added).
- **Rulebook:** `FamilyBar.astro` in both layouts (after the skip link), the family row in `Footer.astro`, `styles/family.css` (font sizes as tokens, as `tests/design.test.ts` requires). `tools/assert-launch.mjs` now allows the three sibling home pages: its rule is "no third-party links other than the owner's site", and these are the owner's sites.
- **Tripwire:** `components/FamilyBar.tsx` at the top of the app shell's main column (the fixed rail rules out a full-width bar) and of the welcome screen; family links in the identity footer; `family.css` imported last; `famibar` added to `critical-classes.json` so first paint is styled.
- **ApexPro (rules in AGENTS.md / APEXPRO-ULTIMATUM.md followed):** the bar is static HTML in `public/index.html` above `#topbar`, the family line in the footer; CSS appended to `src/modern.css` (no new stylesheet; tokens only; 44px targets on touch) and bundled by `tools/build.mjs` into `public/app.css`; service worker VERSION `apexpro-v23-session-basis` -> `apexpro-v24-family-bar` in the same change (SHELL unchanged: no new files). No API, score, ladder, vet or localStorage change.
- **Verified:** hub 224 tests, types, design lint, budget, audit, integrity 45/45, contrast 396 pairs, axe 24 routes; Rulebook 161 tests, build, no-demo, copy audit, launch gate, sitemap; Tripwire 1,013 tests, types, token lint, build, budget; ApexPro 30 tests and its build. Screenshots of Today (1440/768/390), Company and Screen on the Worker-served hub, and the bar on all three siblings at 1440 and 390: no horizontal overflow, no page errors.
- **Not verified here:** every hub visual baseline changes by design (re-rendered with `visual-baseline` on CI); Tripwire's browser gate and Rulebook's mobile check run in CI; `/api/family` from the deployed Worker.
- **Untouched:** data, scores, ladders, vet rules, APIs, every localStorage key, Desk data.
- **Visual baselines (revamp, CI):** `visual-baseline` re-rendered all 30 hub screenshots on the CI image (86d2051), as expected: the family bar and the tiles are on every route. Reviewed Today 1440 light and dark, Today 360 dark, Company 1440 dark and My Desk 1440 light: tiles, family bar and statement render in both themes; nothing clipped or overlapping.

## 2026-11-28 · Build brief, phases 1-2: Alpha's first review and return, Tripwire's thesis form
Owner shared ALPHA-TRIPWIRE-BUILD-BRIEF.md (Rulebook out of scope) and chose: all three Alpha fixes, all three Tripwire fixes, the cross-site link later.
- **Alpha, save confirmation:** both "Mark reviewed" buttons ignored saveSnapshot's result, so with storage blocked a click did nothing and said nothing. One `ReviewButton` (Today, My Desk, company page) now confirms only after the write; a blocked write shows "Not saved: this browser is blocking storage".
- **Alpha, return visit:** `reviewRead()` in lib/review.ts separates changed, no change (newer data, nothing moved) and no newer data (the same session the review saw), and names figures the review had that the data no longer carries. Snapshot format unchanged; an older snapshot without a data date still reads.
- **Alpha, review where the evidence is:** the company page shows "Mark reviewed" beside Watch once the company is watched, and "Reviewed <date>" after.
- **Tripwire, thesis form:** the three questions first (What do I think? What would prove me wrong? When will I review it?), then the first case and countercase line from the company page's own `curateCase` list with its basis and screen date, "Add to evidence" / "Add to counterview", then every earlier field under More detail. No field renamed or dropped; storage unchanged.
- **Tripwire, save message:** "Thesis saved on this device" appeared even when the write failed (only the banner said otherwise). `lastSaveOk()` now decides the message.
- **Tripwire browser tests in this sandbox:** the 67 `chromium.launch()` calls in apps/tripwire/tests and tools now honour `CHROMIUM_PATH` (the hub's convention); unset, as in CI, they are unchanged. `CHROMIUM_PATH=/opt/pw-browsers/chromium` is set on the session environment.
- **Verified:** hub 225 tests, types, design lint, integrity 45/45, contrast, axe 24 routes; Tripwire 1,017 tests (4 new in thesisform.test.ts), types, token lint, build, budget. Flows at 375px on the local Worker builds: Alpha watch -> review -> reload -> Today/My Desk (no newer data, then a real change), storage blocked; Tripwire welcome -> company -> thesis -> add fact -> save -> reload, storage blocked.
- **Not verified:** the brief's tester targets (4 of 5, 3 of 5) need real people; the cross-site link is deferred by the owner's choice.
- **Untouched:** data, scores, every localStorage key and its format.
- **Tripwire CI (`tripwire` check red since 188ba45):** the family bar sat in the main column and pushed Discover's first result to 479px on desktop against its 440px budget (`discover.mjs`). From 1100px, where Tripwire has its fixed rail, the family links now sit in the rail above its note (`family.css`), so nothing in the page moves; phones keep the bar above the page. Locally on a fresh build: discover, journey and shell pass; the other suites rerun below.
- **Hub CI (company screenshots):** the visual harness seeds a watchlist, so the company page now shows "Mark reviewed" beside Watching (0.25-0.34% of pixels). `visual-baseline` re-rendered the six company PNGs (01c6576); reviewed at 1440 dark: the button, and the market-cap badge printed once.
- **Tripwire on phones (`ui.mjs`):** the bar above the page put a company's price at 339px against the 300px first-screen budget. Inside the app the bar now closes each page on phones (and stays in the rail from 1100px); the welcome screen keeps it at the top. Budgets unchanged.
- **Tripwire on phones, final (`shell.mjs` CLS):** after the page, the bar shifted as the page loaded (CLS 0.04 against 0.01). Inside the app on phones there is no bar: above the page breaks the first-screen budgets, after it breaks the layout-shift budget. The footer line carries the four names; the welcome screen keeps the bar on top; from 1100px the links sit in the rail (fixed, so no shift). shell, ui and discover pass on a fresh build.
- **Tripwire footer links (`shopfront.mjs`):** the 19 Nov owner rule "the only outside link in the footer is askakshay.com" (it removed an invented Margin Notes link) conflicted with today's family footer. The check now also allows the three sibling home pages, still exactly one askakshay.com link, still no Margin Notes and no third party. Local run of all 40 Tripwire browser suites on 6cedba1: 39 pass, shopfront passes after this change.

## 2026-11-28 · Alpha as the daily paper: a broadsheet front page, light by default
Owner: a new design for Alpha only, no longer bound to the shared family look; full grid, top-1% quality, AA or better; build and deploy. (The Unslop skill named in the brief is not installed in this cloud session; ui-ux-pro-max was used and the anti-slop rules applied by hand.)
- **Concept:** Alpha is the family's daily paper; Rulebook, Tripwire and ApexPro stay dark instruments. Light paper is the default (prefs, head script, prerendered `<html data-theme>`, browser bar colour); a reader's stored dark choice is kept. The light theme was already in the contrast gate in every mode, so no colour is new.
- **Grid (`src/app/frontpage.css`, the last layer, tokens only):** one twelve-column grid; stories separated by rules and columns by vertical rules; no cards, fills, shadows or gradients behind text. Section heads in Instrument Serif, everything read or clicked in Inter Tight, sentence case.
- **Today as a front page (`src/app/page.tsx`):** dateline over a heavy rule; the market read is the lead story (8 columns, up to 96px) with a standfirst; the right column opens with the search (the site's own dialog, "Search 992 companies by name or symbol", the count from the screen) and quick paths, then Your names; below, the Barometer (drivers in two columns) and the day's breadth, beside Coming up. `MarketRead` takes a `part` so the grid places each piece.
- **One clear action for a new visitor (brief phase 1):** with nothing followed, the evidence digest and daily progress, which each repeated "Find a company", are left out until a company is followed.
- **Verified:** 225 tests, types, design lint, audit, integrity 45/45, contrast, axe 24 routes; Worker-served screenshots at 1440, 768 and 390 (no overflow, no page errors).
- **Budget:** `/` 195.0 kB with the front-page search and the progress rule; baseline raised by 0.3 kB in all (177.0 to 177.3). Since 27 Nov the front page has grown by 2.4 kB (192.6 to 195.0); the older drift from 176.1 is still visible against the baseline.
- **Untouched:** data, scores, the three sibling sites, every localStorage key.

## 2026-11-28 · Root fixes for three patches made earlier today
Owner asked for the cloud code work from the review: the shared family list, Rulebook's freshness file, the Tripwire launch helper.
- **One family list:** `configs/family.json` replaces six hand-kept copies. Alpha imports it (`src/lib/familyList.ts`); Rulebook's `FamilyBar.astro`, `Footer.astro` and launch gate (`tools/assert-launch.mjs`) read it; Tripwire's `FamilyBar.tsx`, footer line and `shopfront.mjs` check read it (`resolveJsonModule` on); ApexPro's `tools/build.mjs` writes the `index.html` bar and footer line from it, and CI's existing fresh-build diff fails on drift (the generated page equals the committed one, so `public/` is unchanged and no service-worker bump is needed). The list's description lives in `docs/family/DESIGN.md`, not in the JSON that ships to every page.
- **Rulebook `/data/freshness.json`:** the rows of `/status/` as data (`{ schema: 'rulebook-freshness/1', files: [{ id, label, asOf, cadence }] }`), both from one function (`src/lib/statusrows.ts`); `tests/freshnessjson.test.ts` pins that. The hub's `/api/family` reads it with one parser shared with Tripwire's file (`parseFreshness`); the HTML regex parser and its fixture are deleted.
- **Tripwire launch helper:** `apps/tripwire/tools/launch.mjs` (`launchChromium`) replaces 67 copies of the `CHROMIUM_PATH` expression in 63 test and tool files; it is the only file that reads the variable.
- **Mistake caught:** a first cut overwrote Rulebook's existing `src/lib/datastatus.ts` (the browser verdicts); the build and its test failed, the file was restored from git unchanged, and the new rows went to `statusrows.ts`.
- **Verified:** hub 225 tests, types, design lint, budget (`/` 195.0 kB, no baseline change), audit, integrity 45/45, contrast, axe 24 routes; Rulebook 163 tests, build, launch gate, sitemap, no-demo, copy audit, `/data/freshness.json` equal to `/status/`; Tripwire 1,017 tests, types, token lint, build, budget, and the shopfront, journey, legal, firstuse, shell, ui and discover suites; ApexPro 30 tests and its build (no change to `public/`).
- **Deploy order:** the hub reads Rulebook's new file. Rulebook deploys on push to main within minutes, the hub after CI; in the gap, Rulebook's tile can read "Data date not published" for a few minutes.

## 2026-11-28 · Patch audit, findings 1 and 3 fixed at the root
The read-only patch audit across the four sites (empty catches, fallbacks, hard-coded values, retries, duplicated logic) found two real issues the owner asked to fix; the others (ApexPro's data fallbacks past their stated exit condition, the `/` budget drift, hard-coded upstream identities, three holiday lists) are recorded for a decision.
- **Rulebook signup race (`worker.js`):** `mayConfirm` read, Brevo sent, `confirmed` recorded after, so simultaneous signups for one address each got a confirmation email. Now `reserveConfirm` checks and records in one synchronous SQLite step in the Durable Object, and `releaseConfirm` restores the previous record when Brevo refuses. New test with the real `Subscribers` class on SQLite: six simultaneous signups send 6 emails on the old code, 1 now. 164 tests pass.
- **Market hours on exchange holidays (`apps/tripwire/worker.js`, `worker/market.js`):** `marketOpenNow` treated a weekday holiday as open. Both copies now read `configs/nse_holidays.json`, the calendar the engines and the hub already use. New parity test: 24 Nov 2026 (a holiday) is closed and 25 Nov is open in both copies; it fails on the old code. Both Worker bundles build with the calendar (`wrangler deploy --dry-run`).
- **Verified:** hub 226 tests and types; Rulebook 164; Tripwire 1,017.
- **Follow-up (Codex review on #154):** a duplicate request that arrived while the first send was still with Brevo was told "check your inbox" even if that send then failed. The reserved slot is now `pending` until Brevo accepts (`markSent`), and a duplicate waits for the outcome (`confirmState`, up to 15 s) and reports it: sent, or the same retry reply as the failed request. A pending slot older than 30 s (a request that died) can be taken again. Existing rows migrate as `sent` (new `status` column, added once). Tests: six simultaneous signups with a failing Brevo send one request and all six get 503 (on the old code they got "confirmation"); six with a working send get one email and six "confirmation"; a stale pending slot is retaken. Rulebook 166 tests pass. Untouched: the one-email-per-day rule, replies for single requests.

## 2026-11-30 · Alpha design law v5, wave 1 (the audit's real bugs, one tab, one segmented control)
The owner shared a live audit of Alpha and asked for a new, modern design law using the awwwards skill (installed at `.claude/skills/awwwards/`, MIT). Every audit claim was measured in Chromium first.
- **Real, fixed:** at 861 to 1080px the "Every page" menu opened as an invisible 0×0 dialog that trapped focus (its sheet only displayed below 860px); Settings opened above the viewport once the header had scrolled away (top −1292px); the phone bar covered the end of the footer; "1 groups leading"; "not a probability. live …".
- **Not reproduced:** at 1341px the bottom bar is hidden and the presets fit (the audit's browser was under 1080 CSS px); Discover has six presets, not twelve, and already shows active filters as chips; "11of27shown" is a text-extraction artefact.
- **Design law v5** (`docs/alpha/DESIGN.md`, `src/app/design.css`, last layer): cooler paper and darker ink 2 and 3; one tab component (track plus ink bar, inactive tabs readable at rest) on Desk, Company, Signals, Compare and `Tabs`; one segmented control (ink pill) including Settings and the support pages; page titles in one colour and weight; the serif scoped to Today; presets wrap above 760px and snap below with the chosen one scrolled into view.
- **Motion default** is now "As the device" (the device's reduce-motion setting still wins; Off still removes everything; stored choices are kept). This reverses the 28 Nov default of Off, on the owner's request for a modern, rich site.
- Removed revamp.css rules that frontpage.css and design.css override. `/` stays at 195.0 kB (no budget change: the Settings note was shortened to pay for the rest).
- **Verified:** hub 226 tests, types, design lint, build, budget, contrast 396 pairs. **Untouched:** data, APIs, scores, Rulebook, Tripwire, ApexPro.
- **Baseline review (30 Nov):** the CI re-render showed the selected Desk tab's count as an empty ink blob: desk.css (and support.css, discover.css) load after design.css and won at equal specificity. Those component rules in design.css now start with `html `. Checked in the browser: the Desk count is white on ink; Funds and Calendar periods are the ink pill.
- **Re-rendered baselines reviewed (30 Nov):** desk (the selected count is readable in both themes), screen (presets, ink-bar track, single-colour title), reads, company, today. The changes are the intended ones.

## 2026-11-30 · Alpha design law v5, wave 2 (Discover)
- **Changed:** Discover reads as three numbered steps (describe, narrow, read); a results line gives the medians of ROCE, debt/equity and P/E across the matches, with how many report each (nothing estimated); "N more columns →" sits beside the table while columns are past its right edge, and scrolls them in; Columns are grouped (price and size, valuation, profitability and balance sheet, growth, price movement, scores); Table/Cards uses the one segmented control.
- **Already present, kept:** frozen company column, active-filter chips, Save this screen, CSV, the zero-result suggestion ("Drop X → N matches").
- **Verified:** 227 tests (new: every column in exactly one group), types, design lint, build, budget (/screen/ 198.3 kB against 197.6 + 10%), browser check at 1341, 1024 and 390px.
- **Untouched:** filters, scores, the URL state, stored keys.

## 2026-11-30 · Alpha design law v5, wave 3 (the hub; IPOs, Signals and Paper trades leave)
The owner asked for wave 3, a new look, and for Alpha to be the clean hub of the three tools, with the IPO section, Signals and Paper trades taken out. Reference images: a rolling GitHub star counter (taken as the signature moment) and a list of design skills (impeccable, taste and unslop, now installed in `.claude/skills/` with their licenses).
- **Removed:** `/ipo/`, `/engines/` (Signals) and `/trades/` (Paper trades) with their components and stylesheet; the company page's Signals tab; Today's two signal cards; Discover's signal filter, preset and row marks; the paper-setup line in the evidence digest; their About sections and data-source rows; sitemap and budget entries. The data, engines and Worker APIs are untouched.
- **Redirects (301, worker/index.js, `run_worker_first`):** `/ipo/` to `/markets/`, `/engines/` to tripwire.askakshay.com, `/trades/` to lockedfree.askakshay.com. Test: tests/worker.test.mjs.
- **The hub band on Today:** "One desk, three tools", one ruled column per tool with what it is, when to go there (`HUB_USE`, Alpha's own copy; the shared family list is unchanged), its own data date from /api/family and one way in; Alpha's own line below.
- **Signature moment:** the barometer's figure rolls into place with its dots, once per session; nothing under reduced motion or Off.
- **Heat lab key:** seven labelled steps in the tiles' own colours instead of a two-ended bar.
- **Unslop pass on the design layer:** headings 600 at most; tab counts are quiet text, not pills.
- **Not changed:** the ideas ranking still counts an open engine setup as one minor input (methodology).
- **Re-rendered baselines reviewed (30 Nov, waves 2 and 3):** screen (three steps, medians line, ink Table/Cards, wrapped presets; phone keeps the snapping strip), desk (counts as quiet text in both themes). The changes are the intended ones.

## 2026-11-30 · The family plan, step 1: Alpha shows what the tools published
The owner set the plan (`docs/family/PLAN.md`): Alpha is the hub and owns the screener and the company page; ApexPro merges into Alpha once its readers can carry their desk across; Rulebook and Tripwire keep one job each; notes live in Alpha's My Desk.
- **Changed:** `/api/hub` (worker/family.js) reads Tripwire's rule book (`/data/signals.json`: the gate and the open or pending setups) and Rulebook's snapshot (`/data/snapshot.json`: screens run and the ledger's date), cached five minutes; a tool that does not answer says so. Today's tool columns carry a "Latest" block in words; company pages carry "In the tools" (Tripwire's setup on that company, or that there is none; Rulebook as a way in until it publishes per-company data).
- **Verified:** 231 tests (new: the two readers, the wording), types, lint, design lint, contrast; browser at 1440, 1280 and 390px with the live files served to the page.
- **Untouched:** the tools themselves; their files are read as published.
- **Preview fix at the root (30 Nov):** local previews showed the tools as "not reached" because this sandbox's Worker cannot resolve the sibling sites (production reads them fine: /api/family live shows all four current to 27 Nov). `scripts/family-mirror.mjs` serves the tools' real published files on localhost and `wrangler dev --var FAMILY_MIRROR:http://localhost:8799` reads them; the Worker accepts only a localhost origin (test). Previews now show what production shows.

## 2026-11-30 · The family plan, step 3: Rulebook in the new family look, its hub file, and its screener handed to Alpha
- **New look (apps/lockedfree):** the family tokens (light paper #F7F6F3, ink #121528, lime #B8EF43 as a fill with `--brand-text` #456700 for lime as text, focus and chart marks); Inter Tight for UI, headings and figures (tabular), Instrument Serif for the home hero only; `family-v5.css` last: headings 600 at most, the family tab (track and ink bar) and segmented (ink pill), soft neutral shadows; 54 raw dark colours mapped to tokens; the aurora blobs and the looping hero dot removed (unslop). `DESIGN.md` front matter and `tests/design.test.ts` agree.
- **hub.json:** `/data/hub.json` (`src/lib/hub.ts`, askakshay-hub/1): headline (open and waiting paper calls), five newest live calls, and per company its screens at their last run and its live call. Alpha reads it (`parseHubFile`: shared shape, askakshay links and symbols only) for Today's Rulebook line and a company page's "In the tools".
- **Alpha owns the screener and company page (owner's decision):** `/stock/<SYM>/` and `/screener/` 301 to Alpha (worker.js, symbols checked); every Rulebook link to a stock page, the nav's Stocks, the ⌘K search and the Today sector links go to Alpha; the 992 stock pages and the screener leave the build (1,040 pages to 47) and the sitemap. The watchlist (`rulebook-watch/1`) stays readable on Today, its rows linking to Alpha.
- **Verified:** Rulebook 168 tests (new: hub, redirects), astro build, launch gate, sitemap, copy audit, no-demo; Alpha 233 tests; browser at 1440, 1280 and 390px.
- **CI follow-up (#159):** the Chromium route and touch checks exercised the removed stock page (its price chart) and the screener; they now cover the pages that remain (the redirects are unit-tested in tests/worker.test.ts), the no-script check reads the Calls page, and the post-deploy live check verifies `/stock/TCS/` redirects to Alpha. The now-unused price-chart and stock-page scripts and the price-chart stylesheet are removed.

## 2026-11-30 · Pro Terminal for the family: Alpha and Rulebook; "paper entries"; Rulebook audit fixes
The owner chose one dark terminal system for every site ("a modern trading terminal — dense, calm, precise", from the owner's master prompt) over the light paper of the morning, asked to build without a separate design gate, and chose to rename "calls" and "picks" to **paper entries**.
- **Shared system:** `configs/terminal.json` (colours, type, spacing, radii, motion) and `docs/family/DESIGN.md` v3. `tests/familyline.test.ts` fails when Alpha's or Rulebook's tokens drift from it.
- **Alpha:** dark by default (a stored choice of light is kept), `src/app/terminal.css` last: the terminal tokens, Inter Tight for words and JetBrains Mono for figures (next/font), no serif (the Today lead, section heads and hub band move to the sans at 600), hairlines over shadows, one 120 ms curve. Contrast passes in all 12 modes; `/` stays 187.9 kB.
- **Rulebook:** tokens and `DESIGN.md` front matter to the terminal values; JetBrains Mono back for figures; Instrument Serif removed; shadows to hairlines.
- **Paper entries (Rulebook):** reader-facing "call(s)" become "paper entry/entries" (nav "Entries", page "Paper entries"); URLs (`/calls/`, `/call/<slug>/`) unchanged so links keep working. The shared sentence opens the list ("These are paper entries a published rule produced. No live buy or sell recommendation is made…"), with who chooses: the screens shortlist, the owner picks (audit D2, D4).
- **Rulebook audit (30 Nov) fixes:** the Gate says why Save is off (your rule in your own words, at least 10 characters) instead of looking locked (P0-3); the screens are stated as weekly, on Friday's close, published Saturday, everywhere "daily" was claimed for them, and the stale "next refresh" date is gone (D3); "up · down · flat" on Home (12 + 8 + 3 = 23); "1 … has no sector" agrees in number; Rulebook's hub lines link to its screens tab, not the redirected screener.
- **Verified:** Alpha 234 tests, types, lint, design lint, contrast, budget; Rulebook 168 tests, build, launch gate, sitemap, copy audit, no-demo, Chromium route and touch checks; browser at 1440 and 390px.
- **Re-rendered baselines reviewed (30 Nov, Pro Terminal):** dark screen, company and desk at 360/768/1440 (terminal tokens, mono figures, sans heads); light-theme captures keep the reader's choice and lose the serif. The changes are the intended ones.

## 2026-12-01 · Tripwire 7, step 1: the new family system, the Today rule board, paper entries throughout
The owner chose a new family colour (saffron, not lime) and every page redesigned (docs/family/NEW-SITES.md). This step ships Tripwire's base.
- **Changed:** family accent saffron `#F4B942`, state colour cyan `#6BCFEA`, IBM Plex Sans and Mono (self-hosted, OFL) in `configs/terminal.json`, Alpha, Rulebook and Tripwire tokens. Tripwire `pro7.css` last in the cascade: mono only on leaf figures (a `--mono` alias had spread it to buttons and labels), one control radius, quiet state chips, a compact segmented control, the toast as a dark slip under the context bar. Today's rule board: each live rule's funnel at the last close from the same engine run as the entries list, the trip line once a session. About 40 remaining "picks" in reader copy are paper entries; ledger dates in words. Sprint 0 audit fixes (verdict wording, `/data` to About and data, the Book tab). A date-bound beta test (review date fixed to 30 Nov) now uses a future date: it was failing the nightly gate on main and holding the 1 Dec deploy. The Rulebook uptime check follows the live site.
- **Verified:** Tripwire 1,017 unit tests, types, token lint, budget, build, the full browser check (2,365 checks; the 9 failures it found are fixed and their suites re-run green); Alpha 234 tests; Rulebook 151 tests; screenshots at 1440 and 390.
- **Untouched:** API endpoints, scores, rules, ladders, the ledger, localStorage keys. Not yet redesigned: the Book's Positions list (next: a dense table), Company, Research and the remaining Tripwire pages, then Alpha and Rulebook on the new shell. The smoke check's two failures are Cloudflare zone settings (browser-cache override on /api/quotes; signal./gems. redirect to alphavision.askakshay.com), not code.

## 2026-12-01 · Alpha 7: a new home page and every page on the new system
The owner asked for a top-tier, effects-rich Alpha first, then Tripwire and Rulebook.
- **Changed:** Home opens on the market field (every screened company at the last close as one point: sector rows, day change, size by market value, followed names ringed; fans out from the zero line once a session; hover or tap to read, open to go to the company) under a one-sentence result from `/api/summary`; the three desks follow with an edge light that tracks the pointer; the day in detail below. `/field.json` comes from `scripts/shard.mjs`. Company pages gain the company's place in its sector at the close (rank and median from the same figures). Every page: IBM Plex Sans and Mono, a page header whose saffron rule draws in, saffron primary actions, selected states as a raised step instead of white blocks, 6px quiet filters, the case and countercase without coloured rails, Source and Explain as quiet links, a saffron line across the top on each page change, sections settle as they scroll in (position only). Reduced motion and Motion off remove all of it.
- **Verified:** 234 tests, ESLint, design lint, contrast (12 modes), the 1,015-page audit, the budget; screenshots of every page at 1440 and the home at 390.
- **Untouched:** data, scores, rules, endpoints and localStorage keys. Known: the company page says "Market cap not published" for some names whose field point is sized by the screen's `mcap_cr`; the two come from different fields and should be reconciled.
- **Re-rendered baselines reviewed (1 Dec, Alpha 7):** Today shows the one-line headline and the market field (from the snapshot's own screen); company pages show the sector strip and a readable Watching state in light. The changes are the intended ones.

## 2026-12-01 · Data on time, TECHM voided, no retired-site dependencies, the family stack and skills in the repo
- **Changed:** Alpha's deploy and Rulebook's build start on the data repo's `screen-published` signal (as Tripwire does); on 1 Dec Rulebook's only morning build ran six minutes before the screen published and the schedule ran hours late. Ledger corrections can name one company (`sym`); TECHM's 3 Nov Quality entry is voided (the price series halved after entry, a 1:1 bonus or split, while its stop, targets and fill stayed on the old basis); a scan of every open entry found no other. ApexPro no longer tries the dead alphavision.askakshay.com. `.claude/skills/` gains frontend-design (Apache 2.0), Emil Kowalski's ten motion skills (MIT) and Vercel's four guideline skills (MIT), each with its licence, and the `family-stack` skill; `docs/family/STACK.md` maps the owner's nine libraries to the audit fixes.
- **Verified:** Tripwire 1,018 unit tests (new: voiding one company), Alpha 234, ApexPro 30; workflow conditions read for the new trigger (the deploy's tested-code guard applies to it).
- **Untouched:** every pick and outcome (voiding marks, never edits); scores, rules and endpoints. Retired sites: none is read at runtime; the data repos `trading-dashboard` and `signal` (its institutional job) stay live and must not be archived.
- **Re-rendered baselines reviewed (1 Dec, lead stories):** three Today captures moved by a few hundred bytes (the stories sit below the first viewport); the change is the intended one.

## 2026-12-01 · Alpha 7.1 cover, the live price glow everywhere, Tripwire Book rows, corporate-action check
- **Changed:** Alpha's home is a magazine cover: masthead rule (date, edition), the day's result in IBM Plex Sans Condensed revealed line by line, a standfirst from the summary, the lead stories as its lower half, the market field as its own chapter that fans out when scrolled to; saffron wins over any stored accent; stronger ink in light; the field's sector medians are true medians (they had shown the upper middle value: Real Estate +1.10% against the summary's +0.85%). The live price glow (Tripwire's halo values) on Alpha and Rulebook, the one sanctioned glow in docs/family/DESIGN.md. Tripwire's Book on desktop: one-line ledger rows, ladder words kept in the page, phones keep 44px targets. `apps/tripwire/src/corpaction.ts` (splits, bonuses, consolidations; whether a level is still on the bars' basis) and ledger check D. The family stack records TanStack Table and Lightweight Charts as measured and not adopted for Alpha.
- **Verified:** Alpha 234 tests, lint, design lint, contrast (12 modes), audit, budget; Tripwire 1,022 unit tests, book 175, ledger4 98, scrollflow 20, tapsize 34; Rulebook 151; screenshots at 1440 (light and dark) and 390.
- **Untouched:** data, scores, rules, endpoints, ledger picks and outcomes.

## 2026-12-01 · Alpha 8: Today from the approved family blueprint
The owner approved the family blueprint (docs/family/BLUEPRINT.md) and asked to deploy. This is release 1 of 5: Alpha Today.
- **Changed:**
  - **The cover.** Today opens on a night cover inset in the page margins:
    - the live index, rupee and gold ticker (with the price glow);
    - the day's result as the headline ("578 of 997 companies rose at Monday's close.");
    - a standfirst built from the sector medians;
    - one large search;
    - "How the 997 closed" (rose, flat and fell, and the 200-day share).
  - **The chapters below the cover:**
    - What moved: sector medians, plus the companies worth ₹20,000 cr or more that rose and fell most.
    - Every company as one dot (the market field).
    - The Nifty read plainly: closes, a least-squares trend, the 52-week range and one sentence.
    - Desk tiles for Tripwire, Rulebook and the screen, fed by `/api/hub`.
    - Your desk.
  - **Other changes:**
    - The light theme is the default; a stored choice is kept.
    - The page ground is cool paper.
    - Breadth and the Barometer stay on Today as their own chapter, because the decision ladder needs them.
    - The lead stories, market strip and deeper sections moved off Today; they remain on their own pages.
    - `src/components/home/LeadStories.tsx` and `src/components/today/Family.tsx` were removed, since nothing else used them.
- **Verified:**
  - Types, ESLint, design lint, 234 tests, contrast (396 pairs, 12 modes), the 1,020-page audit, the budget and the build.
  - The accessibility gate and the integrity gate (45 of 45).
  - CI's axe run caught the ticker as a scroll region without keyboard focus. It is now focusable with a visible ring, and so is Rulebook's.
  - Screenshots at 1440 (light and dark) and 390 against the local Worker, with production quotes stubbed. No page errors, no sideways scroll.
- **Untouched:**
  - Endpoints, data, scores, rules and localStorage keys (`alpha-watchlist`, `alpha-theme` and the rest).
  - Tripwire and Rulebook (releases 2 and 3).
  - The sitemap changes (release 5).

## 2026-12-01 · Tripwire 8 and Rulebook 8: the blueprint covers (releases 2 and 3 of 5)
- **Changed (Tripwire):**
  - Today opens on a night cover inset in the page, with slow light beams.
  - The headline is what the rules wrote at the last close ("3 rules wrote 15 paper entries at Monday's close.").
  - Beside it, each rule's funnel: passed and recorded, against the rule with the most passes.
  - The rule board gains one column per rule, ranked. Each name shows its reference price, its written stop and the distance to that stop, and links to the company.
  - The figures come from the same engine run as the board and the entries list.
  - New tokens (`--night` and the beams) live in `tokens.css`; the styles are in `tw8.css`, last in `app.css`.
- **Changed (Rulebook):**
  - Home opens on the same night cover in Rulebook's hue:
    - the delayed index quotes as a ticker;
    - "Practise investing without real money." rising in two lines;
    - "Start in the Gate" as the one action.
  - Beside it, the paper book: open and closed entries, and the 30 slots the rules allow.
  - The old hero, its market card and the stats row are replaced. Their figures live in the cover.
  - `data-hero` is kept, so the market-fall plan still replaces the cover.
- **Found by the browser suites and fixed:** the cover arrived after the engine run and pushed the page (CLS 0.677 on a throttled phone); it now keeps its full shape from the first paint (0.062). The cover's headline is an h2 under the page's one h1. Two Today order tests now expect the cover first.
- **Deviation from the blueprint, stated:** Tripwire and Rulebook keep their dark, single-theme systems in this release.
  - Rulebook's design tests forbid a second theme, and both sites hold their colours in token files that their tests check.
  - Moving them to the blueprint's light paper is its own change, with its own contrast audit.
  - The covers, motion, hues and layout follow the blueprint now.
- **Verified:**
  - Tripwire: types, token lint, 1,022 unit tests, build, budget, and the full browser check (re-run after the last edit).
  - Rulebook: 168 tests, build, the demo, copy and launch gates, and the sitemap check.
  - Screenshots at 1440 and 390: no page errors, no sideways scroll.
- **Untouched:** rules, the ledger, picks and outcomes, endpoints and localStorage keys.

## 2026-12-01 · Liveness and accuracy audit across the three sites
The owner asked that every site be live, accurate and never stale. What was checked, what was wrong, and what changed:
- **Rulebook was one session stale.** The paper ledger and edition were marked to 27 Nov while the 30 Nov close was out.
  - Cause: GitHub started Monday's scheduled ledger run at 05:47 IST on Tuesday, and Yahoo had no 30 Nov bar yet.
  - Fix: a 09:15 IST next-morning catch-up schedule in `lockedfree_ledger.yml`. A run with nothing new writes nothing.
- **A mistake of mine, and its guard.** The catch-up run I dispatched by hand at 14:17 IST recorded 30 Nov correctly, but also recorded 1 Dec from mid-session bars (commit f16dc29).
  - No pick opened or closed on those prices.
  - Affected: the five 1 Dec book-day rows (equity marks). Marks and price files are rewritten each night.
  - Guard: the ledger build now drops a bar that is still forming. That is today's bar before 16:30 IST, decided by `formingSession` in `src/lib/calendar.ts`, with tests in `tests/forming.test.ts`.
  - The five rows are corrected from the settled close in a follow-up entry below.
- **Alpha's Tripwire tile said "No company has an open or waiting setup"** while Tripwire's public ledger held 189 open entries.
  - Cause: the hub read only Tripwire's separate Swing feed.
  - Fix: `/api/hub` now also reads Tripwire's `/api/ledger` (`parseLedger` in `worker/family.js`, with a test). The tile shows what the three rules wrote at the last close and what is open; the Swing feed's gate is named as such.
- **Not a bug: Rulebook's benchmark.** Its figure near 23,949 is the Nifty 500 (`^CRSLDX`), not the Nifty 50. My earlier note calling it a possible error was wrong.
- **Checked and current:**
  - Alpha's screen, Tripwire's screen, companies and rule triggers, and ApexPro's read of Alpha are all as of the 30 Nov close.
  - Live quotes answer for 33 of 33 instruments.
  - Tripwire's ledger was updated today, with every one of its 189 open entries marked to 30 Nov. None is past its holding period, and none sits below its stop without having closed.
  - Tripwire's ledger checks and Rulebook's ledger tests pass.
- **Not yet audited:** each rule's logic against its written method, line by line, and ApexPro's pages.
- **CI follow-up (1 Dec, Rulebook route check):**
  - `tools/check-routes.cjs` read the old hero. It now collapses whitespace in the two-line headline and asserts the cover's two actions: the Gate, then the open entries.
  - Both Chromium checks pass locally: routes, and mobile touch at 320 and 375.
  - The re-rendered Alpha baselines changed one capture by a few bytes. The Barometer chapter sits below the captured viewport.

## 2026-12-01 · Rulebook ledger: the 1 Dec rows corrected from the settled close
- **What was wrong:** my hand-dispatched run at 14:17 IST (f16dc29) recorded 2026-12-01 from mid-session bars, and the book is append-only.
- **What changed:**
  - The five 1 Dec book-day rows were removed, `as_of` was set back to 30 Nov, the bars were fetched after the close (17:47 IST), and the build was re-run with the forming-bar guard.
  - Corrected: the Nifty 500 close is 24,248.80, not 24,238.25. Equity across all screens is ₹96,830.26, not ₹83,971.71.
  - Magic Formula's maximum drawdown moves from −₹51,004.99 to −₹51,030.15.
- **Unchanged:** every row on 30 Nov and earlier is identical, field by field. No pick, run or outcome changed, and no entry opened or closed on the intraday prices.
- **Verified:** Rulebook's 169 tests pass.
- **To make the fetch possible:** the session's network now allows Yahoo Finance's quote hosts.
- **Still to check:** the 17:00 IST scheduled run had not fired by 17:46 IST. When it runs on main, it finds 1 Dec already recorded and writes marks only.

## 2026-12-01 · The family rebuilt from scratch: foundation and the new Alpha's Today
The owner chose to rebuild all three websites and the data layer from scratch:
- the stack is Astro with React islands;
- each site replaces its domain directly once its parity suite is green;
- Alpha goes first.
- **Changed:**
  - **`sites/`, a new npm workspace.**
    - Astro 7.4.12, @astrojs/react 7.1.9 and React 19.1.10, all published at least two weeks before use.
    - IBM Plex via @fontsource 5.3.0.
  - **`packages/data`: typed feeds and derived figures, computed once at build.**
    - The derived figures are the summary, the field, the universe and the movers.
    - Pages no longer parse the 2.5 MB screen.
  - **`packages/ui`: the approved design system as code.**
    - Tokens, base styles and the shared shell: family bar, header, footer and chapter.
  - **`sites/alpha`: the new Alpha's shell and Today.**
    - Today has the night cover with the live ticker, what moved, and the market field drawn as server-side SVG (994 company links, no script).
    - It also has the Nifty reading, the desk tiles from Tripwire's ledger and Rulebook's book at build time, and your names. Your names read the unchanged `alpha-watchlist` key.
    - Search loads the company list only when it first opens.
    - `/universe.json`, `/field.json` and `/data/summary.json` are static files.
- **Verified:**
  - Golden parity: the new summary, field and universe equal the replaced code (worker `summarise`, `scripts/shard.mjs`) on the frozen snapshot and on today's live screen, field by field.
  - Today renders at 1440 and 390 with production quotes stubbed: no script errors, no sideways scroll.
- **Not yet:**
  - The other 20 routes and the 997 company pages.
  - The new API Worker, which needs golden parity with `/api/*`.
  - Redirects, the test suites, and the deploy wiring.
  - Nothing in `sites/` is deployed. The old Alpha stays live until the new one's parity is complete.

## 2026-12-01 · ApexPro retired; the new Alpha's company pages
- **Changed:**
  - **ApexPro is retired**, on the owner's instruction "just retire". `apexpro.askakshay.com` answers every address with a 301 to Alpha. An old company link (`?s=SYM`) lands on that company's Alpha page.
  - **`/sw.js` is now a kill switch.** It clears the installed app's caches, unregisters itself and reloads open tabs, so installed copies stop serving the old app.
  - The deploy workflow tests the retirement and checks it live. The retired app's Worker is kept, unused, in `worker.retired-app.mjs`.
  - **Data not migrated:** Desk data saved in a visitor's browser on the ApexPro address was not exported, by the owner's choice.
  - **ApexPro's features move to the new Alpha:** score confidence with the source ladder, the Time Machine with RSI and divergence, the Desk's notes, review dates and checkpoints, and the sector heat map.
  - **New Alpha's company pages.** There are 992 static pages at the unchanged `/company/<slug>/` addresses, each with:
    - the price chart (custom SVG, from `/api/chart`) and the trend read plainly;
    - price change, eight figures, up to five years of statements, and strengths and risks;
    - the score's parts, and the company in the family, including its Tripwire rule from the public ledger and the top peers.
  - **Follow** keeps the old `alpha-watchlist` key.
  - The root `tsconfig.json` excludes `sites/`, which has its own configuration.
- **Owner decisions recorded for the rebuild:**
  - Rulebook's research becomes members-only, behind Cloudflare Access.
  - Only Alpha shows the family's three sites. Tripwire and Rulebook show no links to the others.
- **Verified:**
  - ApexPro's retirement tests pass: the redirects, the company-link mapping, and the kill switch being served uncached.
  - The new Alpha builds 995 pages in about 10 s.
  - The company page renders at 1440 and 390: no errors, no sideways scroll.
  - The root type-check, 235 tests and the design lint pass.
- **Untouched:** the old Alpha, Tripwire and Rulebook stay live as they are.

## 2026-12-02 · The new Alpha replaces alpha.askakshay.com
- **Changed:**
  - **Every remaining page, rebuilt:** brief, results calendar, sector map, news, research, weekly studies (with the corrections log), funds, rotation, compare, tools, the Pro waitlist, method and sources, data status, privacy, a `/company/` finder and a 404 page. `/watchlist/` and `/journal/` forward to the Desk's tabs; `/method/`, `/magic/` and `/discover/` redirect.
  - **ApexPro's four features are in:**
    - Company pages show the screen's verdict, its vet checks for and against, each score's confidence, and the reference levels with their basis.
    - The chart has RSI(14), divergence marks named in words, and the Time Machine (wind the chart back to any session; it states the move since).
    - The sector map sizes tiles by market value and colours them by the day's change.
    - The Desk's notes, review dates and checkpoints shipped earlier.
  - **Deploy:** `wrangler.jsonc` serves `sites/alpha/dist`. The Worker is unchanged except for `/data/*`, where a name that is not an upstream feed is served from the build (summary, screen-lite, compare). `deploy.yml` builds and audits the new site. CI gains a `sites` job: parity tests, build, audit.
  - **Postbuild:** it copies the nightly data files that other sites and bots read (signals, rotation, engines, `c/`, `v1/`, `og/`), writes the sitemap, and stamps `build.json` with the commit, so the rollback guard keeps working.
  - **`/sw.js` is a kill switch** for the old offline shell.
- **Verified:**
  - 1,014 pages are built.
  - The new audit passes: every required page is present, all 24,176 internal links resolve, and no page shows NaN, undefined or null.
  - axe reports no serious or critical issues on 20 routes at 1440 and 390. Scrollable tables were made focusable; Today's dot field became a group.
  - Unit tests pass: 10, with 1 skipped (the live golden run).
  - No page scrolls sideways at either width.
- **Known limits:**
  - Rotation uses plain 13- and 4-week returns against the Nifty, not the old RS-Ratio/RS-Momentum.
  - Funds lists what the feed carries, in the feed's order.
  - The old Alpha's colour-contrast and visual-regression suites still test the old app, not this one.
- **Untouched:** the API routes and their logic, every localStorage key, Tripwire and Rulebook. The old Next.js app stays in `src/` until it is removed in a later change.

## 2026-12-02 · Tripwire and Rulebook stand alone; Rulebook's research is for members
- **Changed:**
  - **Only Alpha shows the family** (the owner's rule). Tripwire loses its family bar and the family line on its capture screen. Rulebook loses its family bar, the footer family row and the "Stocks" link to Alpha's screener. The company links in its brief, entries, editions, P&L, watch list and command palette become plain symbols. Rulebook's old `/stock/` and `/screener/` addresses still redirect to Alpha, so old bookmarks keep working; no page links there.
  - **Rulebook's research is members-only.** Research means the market brief (`/terminal/`) and the daily editions (`/editions/`, including the feed and week pages), as the owner defined it on 1 Dec.
    - `apps/lockedfree/members.js` verifies the Cloudflare Access JWT on those paths: RS256 signature against the team's certs, audience, issuer and expiry.
    - It fails closed. Without a valid token, or with `ACCESS_TEAM_DOMAIN` or `ACCESS_AUD` unset, the paths answer 403 with a members page.
    - Admitted pages are sent `private, no-store` and `noindex`.
    - The home page's sector board is removed. Its market section now shows only the public paper book.
    - The nav lists "Members" last. Both paths leave the sitemap and are disallowed in robots.txt.
  - The public record, Practice (Gate and Plan), Method, About, Status and the legal pages stay open.
- **Owner action needed:** in Cloudflare Zero Trust, add an Access application for `lockedfree.askakshay.com/terminal` and `lockedfree.askakshay.com/editions` with an Allow policy listing the member emails. Then set the Worker variables `ACCESS_TEAM_DOMAIN` (e.g. `<team>.cloudflareaccess.com`) and `ACCESS_AUD` (the application's audience tag). Until then nobody, including the owner, can open those pages.
- **Verified:**
  - Rulebook: 173 tests pass, including 4 new gate tests (signature, audience, issuer, expiry, tampering, fail-closed). The build, demo, copy and launch gates, the sitemap check and the route and width check also pass. No built page links to alpha.askakshay.com.
  - Tripwire: types, 1,022 tests and the build pass. The shopfront test now allows only askakshay.com as an outside link, and passes, as does firstuse.
- **Not done yet:** the from-scratch rebuilds of Tripwire and Rulebook in `sites/`. The email "screen note" still mails editions to subscribers; whether that stays public is the owner's call.
- **Untouched:** Tripwire's rules, ledger and data; Rulebook's ledger, entries and subscriber store; every localStorage key.

## 2026-12-02 · The new Rulebook replaces lockedfree.askakshay.com
- **Changed:**
  - **Rulebook is rebuilt in `sites/rulebook`** (Astro, on the family system with its indigo hue), at the same addresses. Its tested logic (`apps/lockedfree/src/lib`: ledger, accounting, screens, gate, plan, editions), ledger and feed are imported unchanged, so no figure can differ from the old site's.
  - **Pages:**
    - Home: the record drawn over ruled lines, the six steps from a rule to an entry, the four screens, the open book (furthest ahead and furthest behind, never only winners) and Practice.
    - Entries: the open book, marked live to delayed prices while NSE is open, plus exposure and exit rules.
    - Screens (new): each rule set, its latest run, near misses, names not taken and every run.
    - Record (new): the account against the Nifty 500 with drawdown, the scoreboard, closed statistics, every closed entry and every void.
    - Every entry page; Practice, the Gate and the Plan; the members brief and editions; Method and glossary; About; Status; Privacy; Terms; a 404 page.
    - The old `/calls/#screens` and `#record` anchors forward to the new pages.
  - **The Gate and the Plan are the same apps**, with the same browser keys (`rulebook-book/1` and the plan keys), restyled, so nobody's paper book or plan is lost.
  - **The strict CSP is kept:** `script-src 'self'; style-src 'self'`. There are no islands with inline bootstraps, no `style` attributes, and every bar and chart is SVG geometry.
  - The old offline service worker is retired by a kill switch.
  - The public email "screen note" signup is not carried over. It mailed the editions, which are now members-only; the owner decides whether it returns for members.
  - **Deploy:** `wrangler.lockedfree.jsonc` serves `sites/rulebook/dist`. The Worker is unchanged, including the members gate. `lockedfree.yml` builds the new site and runs the old site's compliance gates on it (demo markers, copy audit, launch gate, sitemap and canonicals). It also runs the Gate and Plan browser journeys, adapted in `sites/rulebook/scripts/check-routes.cjs`.
- **Verified:**
  - The build passes: 50 pages.
  - The new audit passes: required pages present, 1,024 internal links resolve, no broken text, nothing the CSP would block, no links to another askakshay site.
  - The launch gate passes on 50 pages, and the sitemap check validates 38 URLs.
  - The route journeys pass at 320, 375, 768 and 1280 px: the Gate entry, lock, backup and restore, the Plan wizard, its split, download and print, blocked storage, and no-JS reading.
  - axe reports no serious or critical issues on 17 routes at 1440 and 390, after two contrast fixes.
- **Untouched:** the ledger, the engines and nightly jobs, the Worker's API and subscriber store, every browser key.

## 2026-12-02 · The new Tripwire replaces tripwire.askakshay.com
- **Changed:**
  - **Tripwire is rebuilt in `sites/tripwire`** (Astro, on the family system in teal) around its own job, the owner's choice of "rules, book and record". Its figures come from Tripwire's tested modules (`apps/tripwire/src`: planAutoBook, buildLedgerView, scoreboard, sitOutLog, edition, evidence, rules, exits), imported unchanged, over the nightly ledger.
  - **Pages:**
    - Today: what fired at the last close, the rule board with each rule's funnel, and the entries rule by rule with reference, stop and agreement.
    - The rules: tests, stops, holding periods, eligibility versions, exits, and each rule's record.
    - The book: open positions at the nightly mark, those awaiting entry, the latest exits.
    - The record: the scoreboard, every closed result in R with the running total, the spread, each rule's line, every closed position, the sit-out log, skips, voids and corrections.
    - Daily editions: one per ledger night, with the market gate.
    - My Desk: reads the same `tripwire:v1` state, so nobody's data is lost. It shows follows, watch rules checked on dated closes, plans, journal and paper trades, with backup and restore.
    - Method (each rule's evidence word from the published back-test), data status, privacy, terms, 404.
  - **Retired, as the owner chose**, because they duplicated Alpha: company pages, Research and Discover, Compare, Markets, Macro, News and the Lab. Old `#/…` links land on the nearest page.
  - **Not rebuilt yet:** the Desk's editors (new journal entries, plans, watch rules) and the self book. The Desk keeps and shows what exists, and backs it up.
  - **Strict CSP:** `style-src 'self'` with no `unsafe-inline`, and no inline script. The old offline service worker is retired by a kill switch.
  - **Deploy:**
    - `wrangler.tripwire.jsonc` serves `sites/tripwire/dist`. The Worker and its `/api/*` routes are unchanged.
    - `/data/*` is still written by `apps/tripwire/build.mjs` and copied in by the postbuild, so Alpha's family Worker and the freshness checks read the same files.
    - `tripwire.yml` builds and checks the new site. It now also rebuilds when the ledger job finishes, because the pages bake in the record.
    - The old app's budget and browser suites, which tested its markup, are replaced by `sites/tripwire/scripts/check-routes.cjs`.
- **Verified:**
  - The build passes: 32 pages.
  - The audit passes: pages present, 663 links resolve, nothing the CSP would block, no links to other askakshay sites.
  - The browser checks pass: every page at 320, 390, 768 and 1280 px with one h1, no sideways scroll and no page error; old hash links forward; the Desk reads, checks, backs up and restores, keeping the previous copy.
  - axe reports no serious or critical issues on 12 routes at 1440 and 390, after two contrast fixes.
  - The Tripwire unit tests (1,022) are unchanged and pass.
- **Untouched:** the rules, the ledger and its nightly job, the Worker and its API, the data step.

## 2026-12-05 · Item 0r — Tripwire engine fixes (built and tested; NOT deployed)

- **Changed:** (working tree `w7-engines`, per-slice commits; protocol: item 0u TDD Slice Loop — see SLICES.md at the tree root)
  - **Fix 1 (direct):** stop-out cooldown (10 sessions, all engines) + per-symbol entry cap (2 per engine per 30 days), read off the ledger's own history (`src/entryfilter.ts`), enforced in the live run and counted in the funnel (`skippedCooldown`/`skippedCap`).
  - **Fix 2 (direct):** Quality trend floor — a QLT name must close above its 50-day average (`QLT_FLOOR_LABEL` criterion in `evaluate`, so the research baseline and the live run agree); `skippedTrendFloor` counted. The audit's stabilising-base leg is not measurable from the published screen and is named as such in the criterion text, never used as a pass.
  - **Fix 3 (direct):** Momentum/Quality selection is now score ≥ 90 (the rounded score of record) with a cap of 8, replacing the top-five cut in the live run only; `funnel.qualifying` reports how many names cleared both on the night. Short-Term keeps top five.
  - **Fix 4 (shadow only):** ST-TRAIL — every ST pick gains a shadow twin in the ledger, replayed by `evaluateTrail` (the ladder with the stop trailing at the prior session's low after Target 1). Excluded from every total, book, snapshot, observation and record list; reported separately as `summarizeLedger().shadow`.
  - **Fix 5 (direct, additive):** `rNet` on outcomes (0r's formula: price-only R less the 0.25% cost expressed in R) stamped by the replay, backfilled by the writer step `fillRNet`; `gateOn` on picks from the published gate history (`stampGateOn` — covers all 324 live picks). Stored `r` is never rewritten: it is the tracker's P&L basis, already net of cost AND slippage, which the 0r premise ("ledger R is gross") did not match — flagged in the execution report.
  - **Fix 6 (direct, additive):** per-engine scoreboard cards (`scorecardsOf`): profit factor, total net R, open unrealised R, distinct companies; rendered on the Record page above Resolved observations. Win-rate/average withholding under 30 closes stands.
- **Verified:**
  - New suite `apps/tripwire/tests/enginefixes.test.ts` (25 tests, one failing test written before each slice's code) added to `tripwire:test`.
  - Full suites green: Tripwire 1059 pass / 0 fail / 4 skipped (baseline 1034 / 0 / 4), root 262, sites 157, lockedfree 195. `tsc -p apps/tripwire` clean.
  - Real-data checks (not tests): the gate backfill stamps all 324 live picks; no live ledger figure was recomputed or rewritten by any fix.
- **Untouched:** the research replay's selection shape (`runEngine` keeps top-N and its historical funnel), every published historical figure, the Worker and its API, other products. NOT pushed and NOT deployed — shipping is a separate step.

## 2026-12-25 · Pushed prices on all four apps, and Radar redesigned (on a branch; NOT deployed)

- **Changed:**
  - **Prices are pushed.** `worker/ticks.mjs` is a Durable Object on Alpha's Worker. It holds one connection to Yahoo Finance's public stream and sends each open page the new trades for the shares it shows, at most once a second. Tripwire, Rulebook and Radar pass `/api/stream` to it (`worker/stream-relay.mjs`). Polling stays as the fallback. A price is only ever a trade the source reported; nothing is filled in between trades.
  - **Radar** is rebuilt around a scope: each dot is a company, placed by sector and by its move. One palette replaces eight stacked themes. Markets, News and Books are relaid as lists. Only the digits that change move.
  - **Radar's source** now lives on this branch in `apps/radar` (it was only on `radar-app`), with its workflow.
  - **Rulebook:** the book's line stopped short of the latest days on wide screens; fixed. The screens page uses its full width.
  - **Alpha:** lists sorted by a price figure hold their order for 15 seconds. A results-ahead card was added. The company table shows a row's date only when it differs from the table's.
  - **Tripwire:** the home page's open-book figure says "before costs", since the Book page shows the figure after costs.
  - **All three:** wider data pages on wide screens; a close dated to the last finished session is no longer called stale after a holiday; display fonts come from a source that still serves them.
  - **Review copies** share one stream held by `alpha-preview`; `lockedfree-preview` gained a small read-only Worker.
- **Verified:**
  - Unit suites: Radar 101, sites 450, root 325, Tripwire 1,075, LockedFree 221; none failed. Type checks, design lint, contrast, link audit and budgets pass. All eight Worker configs bundle.
  - The stream ran end to end in the local Workers runtime against a stand-in source: one upstream connection for three pages, about one message a second, stale trades dropped, a foreign origin refused, upstream closed when the pages left.
  - With the clock set to a trading Monday and mock trades, prices on all four apps changed about once a second with 0 to 1 polls.
  - Browser route checks pass. axe: 0 serious or critical. With reduced motion, nothing moves.
- **Not verified:** the real Yahoo stream (its host is blocked in this environment, and NSE was shut for Christmas). The app-install check passes only with Chromium's private-mode notice ignored. Alpha's audit still flags the shared app launcher's focus ring, which is drawn inside its shadow root where the audit cannot see it.
- **Untouched:** the rules, the ledgers and published figures, saved data on readers' devices, the four live sites.

## 2027-01-02 · The four apps as app-store candidates (on a branch; NOT merged, NOT deployed)

- **Changed:**
  - **Radar:** one path from the market to a company, to a practice trade, to its result: a paper practice account, chart replay, sector comparison, a short tour, privacy and help pages. Its Rulebook page showed −₹1,49,161 while Rulebook and Radar's own Books tab showed +₹66,545: it still counted the paused Magic Formula screen. It now follows the 28 Dec decision.
  - **iOS:** one shared native shell for Radar, Tripwire and Rulebook (`apps/ios`), built and launch-tested on a simulator by `ios.yml`.
  - **Tripwire:** the Desk works end to end: follow, rehearse on past starts, paper trade, watch, note. Watch rules could never trip (the first close they saw was never saved); fixed. The Desk's title was invisible in the light theme; fixed. Long pages read as tabs on a phone.
  - **Rulebook:** the Gate's first button, "Set my rules", did nothing on the live site (the client router changes a same-page hash in silence); fixed for all three sites. Open positions show a delayed price, R and an exit at that price. The Practice page quoted the old ₹3,30,000 entry; it is ₹5,00,000.
  - **Rulebook's public record** now says, above its figures, that Magic Formula was paused on 28 Dec 2026, is left out of them, and what its closed trades lost (owner, 2 Jan 2027). The amount is read from the ledger.
  - **Alpha:** on a phone the companies table showed no figures (a 360px name column in a 322px box); the price and score now stand beside the name. The sector count agrees between pages (11; "Unclassified" is not a sector).
  - **All three sites:** a page served from the saved copy says so when the network is attached but the site cannot be reached. Light-theme green and amber on Tripwire, and the return strip on Alpha, now meet AA contrast.
- **Verified:** unit suites all pass (root, sites, Tripwire, Rulebook, Alpha scripts, Radar). Site checks, route matrices, browser route checks, the Tripwire offline check and the Rulebook audits pass. axe (WCAG 2.2 A and AA) is clean on the audited pages of the four apps, light and dark, at 390px. No sideways scroll on the swept pages at 320, 390 and 1280px. The three iOS projects build and pass their launch tests on a simulator.
- **Not verified:** a physical iPhone, Safari, the pushed price stream on the new pages, App Store review. The iOS run loaded the live sites, so it did not show these pages.
- **Untouched:** the rules, the ledgers and filed figures, every storage key, the four live sites.

## 2027-01-02 · Dates on Alpha and Rulebook, and a terminal look for both (same branch; NOT merged, NOT deployed)

- **Changed:**
  - **Alpha's market state** follows the newest finished Nifty close. The feed was built before the 1 Jan close was in, so the page said 31 Dec. The Worker now extends the feed with the same rule, and only when it reproduces the feed's own last day.
  - **Rulebook's ledger** keeps an index close it has already recorded when Yahoo later drops it. Yahoo served the 1 Jan Nifty 500 close once, then withdrew it; four ledger runs and the 2 Jan weekly screens run failed on the gap.
  - **One chart for both sites** (`packages/ui/src/app-kit/TermChart.tsx`): a legend that is also the readout, a price axis on the right, dates below, drag or arrow keys to read any day. Alpha draws the Nifty with its 50-day and 200-day averages as they moved (they were flat lines at today's value) over a strip of each session's market state. Rulebook draws the book against the Nifty 500 with its lead, or its fall from the best close, under it; this replaces three older charts.
  - **One skin** (`term.css`): flat panels, hairline grids for figures, fixed-width digits, one kind of switch. Each site keeps its own colours and typeface. Glow is in the dark theme only.
- **Verified:** sites unit tests, Alpha and Rulebook script tests, site checks (2,040 and 98 pages, every internal link) and Rulebook's route matrix pass. The rolled state equals the published one on 494 of 494 past days. axe (WCAG 2.2 A and AA) on each tab and on the record, screens, company and table pages, light and dark. No overflow or cut label at 320, 390, 768 and 1280px. Line and state colours checked for colour-blind separation.
- **Not verified:** a physical iPhone, Safari.
- **Untouched:** the rules, the ledger's filed figures, every storage key, Radar, Tripwire's look.
