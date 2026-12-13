# Item 0r — Tripwire Engine Fixes · TDD Slice Loop log (protocol: item 0u)

AK's pick (5 Dec 2026, 02:05 MYT): "you decide whatever is good & impactful, do it all" — the Step-1
PLAN gate is written here as slice 0 and proceeded past without waiting, per the executing brief.
Paper-only throughout. No historical figure changes: schema changes are additive fields only;
where a field is filled onto an old outcome (rNet), the stored `r` is never touched.

## Slice 0 — PLAN (the 0r Step-1 gate, in writing)

**Design (one shared design, settled before code).** The live selection path is
`record.ts (record mode)` → `runSignalEngines` → `record()` → `ledger.json`; outcomes are replayed by
`evaluateLedger` over `evaluatePaper`. `runEngine`/`runAll` in quant.ts are the research-replay
baseline and stay untouched (0r's selection fixes land on the live path only). All fixes are
additive or eligibility-layer; MOM scoring/ranking inputs, live ST/QLT scoring, stops, targets and
horizons are not changed.

**Agreed public seams (one line each: what it catches / what it misses).**
- S1 Engine run — `runSignalEngines` runs + funnel: catches selection behaviour (blocks, floor,
  threshold, qualifying counts) / misses ledger persistence.
- S2 Ledger — `record` / `evaluateLedger` / `summarizeLedger` / new pure helpers over fixture
  ledgers: catches schema enrichment (rNet, gateOn), shadow mirroring + exclusion / misses rendering.
- S3 Trail replay — `evaluateTrail(paper, bars, cost)` returning a tracker `View`: catches
  trailing-stop arithmetic on worked bar examples / misses ledger wiring (S2 integration covers it).
- S4 Entry filter — `entryBlocks(ledger, asOf)` pure: catches cooldown/cap derivation from history,
  incl. the ECLERX/APLPOLLO replay pattern / misses run wiring (S1 integration covers it).
- S5 Record figures — `scorecardsOf(ledger)` in recordview.ts (pure, the house pattern): catches
  every card figure against a fixture ledger with known numbers / the React card is a thin render.

**Per-fix classification (0r's own text + the executing brief).**
- Fix 1 cooldown + caps — DIRECT correctness fix (the QLT re-entry failure is a bug). Live.
- Fix 5 rNet + gateOn — DIRECT, additive schema. rNet stamped when an outcome is (re)written, and
  filled additively onto already-final outcomes by the same formula (their `r` never changes).
  FINDING (slice 3): the stored `r` is NOT gross at this seam — it is the tracker's P&L basis, already
  net of the 0.25% cost AND slippage (proof: clean stop-outs in the live ledger match tracker-net to
  the paisa, e.g. ECLERX stored −1.03 = net −1.03 vs price-only −1.00). 0r's "gross" premise matches
  the price-only R its audit recomputed from entry/exit. So `rNet` is stamped with 0r's formula
  verbatim — price-only R less 0.25/stop-width-% — a distinct, formula-checkable figure; `r` untouched.
  gateOn backfilled: the gate history IS recoverable (public/signals.json gate_history, 136 entries
  2026-05-18 → 2026-12-02, covering all 324 ledger picks) — exact-date matches only, never guessed.
- Fix 2 QLT trend floor — DIRECT eligibility fix, live from deploy date forward. The screen row
  carries `sma50` but no 20-day-low recency, so leg (b) is not measurable from published data; per
  house doctrine (missing is never a pass) the floor is leg (a) and the criterion says so in words.
- Fix 3 score ≥90 / cap 8 (MOM, QLT) — DIRECT, live path only; ST unchanged; research baseline kept.
- Fix 4 ST-TRAIL — SHADOW ONLY, by 0r's design: mirrored picks under engine `ST-TRAIL`, excluded
  from every headline total (summarize, autobook, book snapshots, observations, closed items).
- Fix 6 scoreboard cards — DIRECT, additive: EngineRecord gains profit factor, net R, open
  unrealised R, unique symbols; cards render `scorecardsOf`. Win rate / PF keep the house
  MIN_TRADES (30) withholding.

**Files touched (planned).** src/entryfilter.ts (new), src/trail.ts (new), src/signalengine.ts,
src/quant.ts (QLT criterion + funnel type), src/ledger.ts (fields, mirror, gate stamp, summarize),
src/exits.ts (no — untouched), ledger/record.ts (wiring), src/autobook.ts, src/booksnap.ts,
src/observations.ts, src/recordview.ts (exclusion + scorecardsOf), src/screens/Record.tsx (cards),
tests/enginefixes.test.ts (new), BUILD-LOG.md (entry; deploy proof is the parent's step).

## Slice log

| slice | seam | tests | status | note |
|---|---|---|---|---|
| 00 | — | — | green | plan written (this file); baselines: tripwire 1034 pass / 0 fail / 4 skipped |
| 01 | S4 entry filter | 5 new (enginefixes) | green | `entryBlocks` pure over ledger history; sessions are the calendar's own count; voided picks count for nothing. Taught: the cap and the cooldown are different instruments — the cap stops same-week pile-ups before any stop has printed, the cooldown only starts at the exit. |
| 02 | S1 run + S2 night | 3 new | green | blocks wired into `runSignalEngines` (optional param; no-block runs keep their exact old funnel shape), counts flow run → `record()` → Day.engines → edition. First red was a fixture fault, not code: a one-row universe gives every percentile 50, so MOM's top-fifth criterion can never pass — the fixture grew nine weak names so X's ranks are real. |
| 03 | S2 ledger | 3 new | green | `rNetOf` + stamp in `evaluateLedger` + `fillRNet` writer step. Two lessons: the stamp must sit after exit/mark are assigned, and the migration fill cannot live inside the replay — a standing test holds "no bars ⇒ outcomes untouched", so the fill is the writer's own step (`fillRNet`, called in record.ts evaluate mode). Premise finding on `r` vs price-only R is in the plan above. |
| 04 | S2 ledger | 2 new | green | `gateOn` on LedgerPick + `stampGateOn` backfill, wired in record.ts from the same signals feed the cost comes from. Verified against the real files: the published gate history stamps all 324 live picks, no date unstamped. |
| 05 | S1 run | 2 new | green | QLT trend floor as an `evaluate('QLT')` criterion (`QLT_FLOOR_LABEL`, leg (a) only, leg (b) named as unpublished in the criterion text) + `skippedTrendFloor` counted in the live run. Fixture lesson: percentile scores are relative, so separating Momentum from Quality needed a criterion Quality never reads (`rs3m`), not weaker returns. Applies to `runEngine` too — it is an eligibility rule of the engine, so the research baseline and the live run cannot disagree about what Quality is. |
| 06 | S1 run | 3 new | green | Score threshold (`SCORE_THRESHOLD = 90` on the rounded score of record) + `PICK_CAP = 8` for MOM/QLT in `runSignalEngines` only — `runEngine`'s replay keeps its historical shape, ST keeps top 5; `funnel.qualifying` counts pass+threshold before trims. Two standing contracts shaped the work: `quant.test` pins `how.length === 3`, so the method sentence folds into the existing third line; and the threshold honestly ate two older fixtures whose tied quality percentiles score ~50 — `suniverse` now gives its weak rows genuinely poor accounts so X clears 90 on real ranks. |
| 07 | S3 trail | 4 new | green | `evaluateTrail` in src/trail.ts: the tracker's ladder bar-for-bar (entry, gaps, cautious ordering, costs) with the single difference — after Target 1, each session's stop is max(fill, prior session's low). Worked-example tests incl. the A/B against the live replay on identical bars (trail closes +0.52R where the live ladder is still open) and pre-Target-1 identity with `evaluatePaper`. |
| 08 | S2 ledger | 2 new | green | `mirrorShadowPicks` + `SHADOW_ENGINES`: ST picks gain ST-TRAIL twins at record time (before the entry-proof payload, so the seal covers them); `evaluateLedger` replays twins via `evaluateTrail` through the same `preservePosition` guards (new optional evaluator parameter, default unchanged); `summarizeLedger` excludes shadow everywhere and reports it as `summary.shadow`; autobook/booksnap/observations/recordview exclusions added. ledgerchecks deliberately still covers shadow picks — its bar-vs-exit check is trail-compatible. Full listed tripwire suite re-run green after this slice. |
| 09 | S5 record | 1 new | green | `EngineRecord` gains profitFactor / totalRNet / openUnrealisedR / uniqueSymbols; `scorecardsOf` in recordview.ts (book, MOM/ST/QLT, shadow labelled); Record.tsx renders the cards above Resolved observations. One arithmetic correction during the slice: the fixture's picks carry stop 95, so the derived rNet is −1.05, not the −0.66 first written from a stop the fixture does not have — the code was right, the expectation was not. |
| 10 | close-out | — | green | `enginefixes.test.ts` added to the root `tripwire:test` list. All suites green: Tripwire **1059 pass / 0 fail / 4 skipped** (baseline 1034 / 0 / 4; +25 new tests), root 262, sites 157 (+1 skipped), lockedfree 195. `tsc -p apps/tripwire` clean (9 errors found, all in the two new files, all fixed — none by weakening an assertion). BUILD-LOG entry appended, marked NOT deployed. Nothing pushed. |

## Open seams / follow-ups for the parent

- **Deploy is the parent's step.** Nothing in this tree has been pushed; the nightly job picks the changes up only when the tree ships. First live night will show: funnel counts on Day.engines, gateOn stamps, shadow twins in ledger.json (excluded from every reader surface).
- **The rNet premise discrepancy** (slice 3): 0r assumed stored `r` is gross; it is the tracker's net P&L basis. `rNet` therefore sits BESIDE `r` as the formula-checkable figure. If AK wants the headline basis changed to the 0r formula, that is a separate, history-restating decision — not taken here.
- **Fix 2 leg (b)** (stabilising base) remains unmeasurable until the screen publishes a 20-day-low-recency field; the criterion text says so on its face.
- **ST-TRAIL promotion** is a future evidence call: the shadow book needs a season of forward trades before its trailing-stop comparison means anything (the scoreboard card withholds judgement under 30 closes, as everywhere).

---

# SitOut, the one app (Alpha family Phase B) · slice log

Branch `app/sitout-shell`. Paper only. The three live sites run unchanged until gate 3. Gate-1 decisions (AK, 13 Dec 2026): private Worker
preview behind Cloudflare Access (AK switches Access on); built in this repo with no pricing copy; onboarding sets only the user's own
limits and routine; the user ledger stays on the device with an export file, old saved data copied in read-only.

| slice | seam | tests | status | note |
|---|---|---|---|---|
| 1 · decision ledger | `src/lib/ledger/schema.ts`, `store.ts`: rulebook from 3 answers, guardrail check, hash-chained lock, outcomes, discipline score, device load/save/export/import, one-time read of the old apps' keys | 16 (`ledger.test.ts` 11, `store.test.ts` 5) written first | green | Score withheld under 5 outcomes; streak counts NSE sessions (holiday list covers 2026 only, see GATES.md G7). |
| 2 · system figures | `src/lib/adapters/see.ts`, `books.ts`, `copy-guard.ts`: market gate, engines, review board and the two paper books from the live sites' own modules | 11 (`adapters.test.ts`), incl. real-ledger checks that our figures equal the live sites' | green | Two test-side corrections before the code was judged, both logged: the market fixture had check C `ok:false` while `passed` was 3 (self-contradictory, fixed to `ok:true` before the first run); the short-figure test compared a string still holding `%` (now compares numbers). The guard gained a cost-phrase strip ("buy and sell charges" is a cost, not advice) with its own test; no assertion was weakened. |
| 3 · shell and screens | `AppShell.astro`, `Screen.astro` (loading, empty, stale, error on every screen), 17 routes + 404, islands for onboarding, lock, ledger, discipline, review; PWA files; preview Worker | 3 (`worker.test.ts`: closed without Access settings, without/foreign/expired/forged token; open with a valid one) + `scripts/check.mjs` on the build + `scripts/shots.mjs` (every screen and state, phone and desktop, and an onboarding → tripped rules → locked sit-out → ledger pass) | green, approved at gate 2 | The Worker test was written after the Worker, not before; recorded as a deviation from test-first. Screens are judged by AK at gate 2 from the screenshots, not by the tests. |
| 4 · beta hardening (B2) | `src/lib/telemetry.ts` + Worker `/api/t` (private counts), `shell.ts` beacon and error reports, `sw.js` v2, `/method/` "how scores work", legal notice, `scripts/quality.mjs` | 6 (`telemetry.test.ts`: route names, event shapes, message cleaning, DNT/GPC/flag, strict parsing) and 1 Worker test (`/api/t` closed without a token, logs only the event) written first and seen failing; `scripts/quality.mjs` in CI (axe, focus, throttled-phone budget, offline with the server stopped) | green (run 49098595998) | Invite-only by the Access policy (GATES.md G12); no payments, no signup, nothing public. Play testers, the counts notice and the invite list are new gates G10–G12. The first quality run reported 56 problems but passed, because `tee` hid the exit code; fixed with pipefail (the deploy step had the same gap), then the logo label and the jump when the device ledger loads were fixed. |
| 5 · launch prep (A2) | `src/lib/launch.ts` (price ladder, `pricingBuilt`, `canCharge`), `/pricing/` built only by flag or the CI draft build (`dist-pricing`, never deployed), `/welcome/` landing, `store/LISTINGS.md`, `LAUNCH.md` (switches S1–S10, decisions D1–D6) | 6 (`launch.test.ts`: yearly arithmetic, ladder from config, when the page is built, charging needs all switches, launch switches off, new screens counted) written first and seen failing; `check.mjs` asserts the deployed build has no /pricing/ and checks the listings; `pricing-shots.mjs` (axe, overflow, the draft's must-say lines) | green (run 49100553128) | No switch flipped. Prices ₹249 / ₹1,999 are as recorded on 13 Oct; the monthly/yearly reading, tax, Pro list and domain are AK's decisions (LAUNCH.md D1–D6). |
