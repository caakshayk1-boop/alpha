# Rulebook (LockedFree) — launch readiness

Site: `sites/rulebook` · Domain: lockedfree.askakshay.com (rulebook.askakshay.com does not
resolve) · Deploys via `.github/workflows/lockedfree.yml`. The product's job is confirmed
(AK, 6 Dec 2026): **Concept A — the Freedom Planner**, prototype-first.

## Current state

- **Live and serving, public launch HELD by AK (25 Nov 2026).** Building, testing and
  improving continue privately.
- The Freedom Planner exists as a labelled prototype (`/prototype/`), built in Phase 2. The
  **real build has not started** and is gated on interviews (R2 below) — that gate is a
  product gate, separate from the launch hold.
- Members-only surfaces (e.g. `/terminal/`, editions) stay behind the existing members gate;
  `assert-launch` and the other LockedFree gate tools run in the deploy workflow and are
  untouched by this pack.
- Metadata/OG/social: complete (Phase 4E audit, 6 Dec 2026 — all audited fields present on
  home + inner pages; OG default image is a real 1200×630 asset, declared dimensions match;
  per-call OG images are generated in-repo).

## Standing between today and a public launch

| # | Item | Owner | Exact unblocking action |
|---|------|-------|-------------------------|
| R1 | **Launch hold itself** | AK | AK lifts the 25 Nov 2026 hold for Rulebook/LockedFree specifically. Nothing in this pack lifts it. |
| R2 | **SEBI consultant's written opinion** | External (consultant, engaged via AK) | AK engages the SEBI consultant and obtains the **written** opinion covering LockedFree's education-only, paper-only model. Same gate as Tripwire's (one engagement can cover both products — AK to confirm scope with the consultant). No public launch before the written opinion is on file. |
| R3 | **Freedom Planner interview gate (3-of-5)** | AK (participants + go/no-go call); XoXo runs the sessions | Run the 5 prototype interviews against the `/prototype/` Freedom Planner. **Build the real LockedFree only on a 3-of-5 positive signal.** Interviews have not yet been run. Until they are, there is no full product to launch — this gate stands in front of R1 in practice: even with the hold lifted, launching waits on a built product. |
| R4 | **Visibility layer sign-ups** | AK | **PARKED by AK (5 Dec 2026) until product development completes — readiness lists it; nobody does it now.** When AK un-parks it: follow `~/workspace/your_files/visibility-layer-setup-2026-12-05.md` — UptimeRobot account, Sentry account + DSN, Cloudflare Web Analytics enabled for lockedfree.askakshay.com (+ beacon token to XoXo), Search Console domain property for askakshay.com and submission of Rulebook's sitemap. XoXo then adds the `https://lockedfree.askakshay.com/health.json` monitor and wires the rest, verifying each live. |
| R5 | **a11y audit does not run inside the Rulebook build step** | AK | Apply `patches/lockedfree-yml-a11y.patch` from this pack (one move: `git apply` at the repo root, then commit/push — only AK can push workflow files). The Build step's `npm run check -w rulebook` ends in the family a11y audit, but the workflow's Chromium install currently sits in a later step, so the audit skips loudly in this job. The patch adds the install step immediately before the Build step. Verified: `git apply --check` clean; applying it to a pristine copy reproduces the intended file exactly. |

## Resolved in-repo during Phase 4E (no longer gaps)

- The stale market-ticker browser suite asserted the pre-redesign full board against
  Rulebook. Rulebook now ships its LedgerTicker tape (server-rendered last published
  snapshot + browser refresh from the same feed and the same formatting module); the
  suite's Rulebook section was re-scoped to that contract (seven instruments in order under
  the snapshot's own IST stamp; refresh repaints identically; a failed refresh keeps the
  server paint — never blanks, never placeholders). It passes against the current build.
- Family-wide: the mobile tab bar covered the back-to-top control and stole its taps;
  fixed via the dock reserve in `packages/ui/src/base.css` (see `alpha.md`). Rulebook's
  LockedFree gate tools were re-run on the rebuilt dist after this change.

## Non-blocking notes

- `theme-color` is a single light value (`#FBF6EC`), matching the manifest. Correct today;
  revisit only if a dark theme ships.
- Rulebook's 404 page carries social tags despite `noindex` (it opts back in via the shared
  head's `showNoindexSocial`), where Alpha/Tripwire omit them on noindex pages. Both are
  deliberate per-site choices in the shared component, not a defect; AK may unify them at
  the launch gate if he wants one family behaviour.
- rulebook.askakshay.com does not resolve; the canonical domain is
  lockedfree.askakshay.com. Any launch comms must use the lockedfree domain (or AK adds the
  rulebook hostname in Cloudflare — an AK dashboard action, not an in-repo one).
