# Go / No-Go — Phase 4 launch-readiness dashboard

One table per site. Status key: **ready** · **blocked-on-owner** (AK's action) ·
**blocked-external** (a third party's deliverable) · **parked-by-decision** (deliberately
not now, by AK's own call). Detail and exact unblocking actions: `alpha.md`, `tripwire.md`,
`rulebook.md` in this folder. **Verdict today: NO-GO for all three** — every site is under
AK's 25 Nov 2026 launch hold, and that hold is a decision, not a defect. Nothing in this
pack changes a launch flag, a public gate, or `assert-launch` behaviour.

## Alpha — alpha.askakshay.com

| Criterion | Status |
|---|---|
| Site live, building and deploying green | ready |
| Metadata / OG / social complete (home + inner, Phase 4E audit) | ready |
| Browser suites pass against the current build | ready |
| a11y 0 serious/critical in the checks that run it | ready |
| Launch hold lifted | blocked-on-owner |
| Pro payments KYC (charging only; free site unaffected) | blocked-on-owner |
| a11y audit running in the deploy job (patch in `patches/`) | blocked-on-owner |
| Visibility layer (uptime / errors / analytics / Search Console) | parked-by-decision |
| Desk sync / sign-in decision (D5; park recommended) | parked-by-decision |

## Tripwire — tripwire.askakshay.com

| Criterion | Status |
|---|---|
| Site live, building and deploying green | ready |
| Education-only model confirmed; no advice surfaces | ready |
| Metadata / OG / social complete (home + inner, Phase 4E audit) | ready |
| Browser suites pass against the current build | ready |
| a11y audit runs in full in its own pipeline | ready |
| SEBI consultant's **written** opinion on file | blocked-external |
| Launch hold lifted | blocked-on-owner |
| Visibility layer (uptime / errors / analytics / Search Console) | parked-by-decision |

## Rulebook (LockedFree) — lockedfree.askakshay.com

| Criterion | Status |
|---|---|
| Site live, building and deploying green; LockedFree gate tools pass | ready |
| Metadata / OG / social complete (home + inner, Phase 4E audit) | ready |
| Browser suites pass against the current build | ready |
| Freedom Planner prototype built and labelled | ready |
| SEBI consultant's **written** opinion on file | blocked-external |
| Interview gate: 5 prototype interviews run, ≥3-of-5 positive signal | blocked-on-owner |
| Real Freedom Planner build (starts only after the interview gate) | blocked-on-owner |
| Launch hold lifted | blocked-on-owner |
| a11y audit running inside the lockedfree build step (patch in `patches/`) | blocked-on-owner |
| Visibility layer (uptime / errors / analytics / Search Console) | parked-by-decision |

## The one-minute read

- **Engineering is not the blocker anywhere.** All three sites are live, green and
  metadata-complete; the Phase 4E re-scoped suites pass.
- **The gates are human:** AK's hold (all three), the SEBI written opinion (Tripwire +
  Rulebook, external), the LockedFree interviews (Rulebook), Pro KYC (Alpha, charging
  only), two one-line workflow patches AK applies, and the parked visibility sign-ups.
- When AK wants a launch, the order is: SEBI opinion → interviews (Rulebook) → lift the
  hold → apply the patches → un-park and wire the visibility layer.
