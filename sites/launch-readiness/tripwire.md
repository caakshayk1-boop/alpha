# Tripwire — launch readiness

Site: `sites/tripwire` · Domain: tripwire.askakshay.com · Deploys via `.github/workflows/tripwire.yml`.

## Current state

- **Live and serving, public launch HELD by AK (25 Nov 2026).** Building, testing and
  improving continue privately; the intent of the hold is learn & grow, not launching.
- **Education-only is confirmed (AK, 6 Dec 2026):** education/software only, no advice. The
  paper book is an evidence surface; nothing on the site is a recommendation.
- Metadata/OG/social: complete (Phase 4E audit, 6 Dec 2026 — all audited fields present on
  home + inner pages; OG image is a real 1200×630 asset, declared dimensions match).
- The family a11y audit already runs in full in the Tripwire pipeline (its workflow installs
  Chromium before the checks) — no workflow patch is needed for this site.

## Standing between today and a public launch

| # | Item | Owner | Exact unblocking action |
|---|------|-------|-------------------------|
| T1 | **Launch hold itself** | AK | AK lifts the 25 Nov 2026 hold for Tripwire specifically. Nothing in this pack lifts it. |
| T2 | **SEBI consultant's written opinion** | External (consultant, engaged via AK) | AK engages the SEBI consultant and obtains the **written** opinion covering Tripwire's education-only, paper-only model. This is the launch gate: even the free model is a grey zone without it. No public launch, in any form, before the written opinion is on file. XoXo's part: hand the consultant the current product description and keep the opinion with the launch records once AK receives it. |
| T3 | **Visibility layer sign-ups** | AK | **PARKED by AK (5 Dec 2026) until product development completes — readiness lists it; nobody does it now.** When AK un-parks it: follow `~/workspace/your_files/visibility-layer-setup-2026-12-05.md` — UptimeRobot account, Sentry account + DSN, Cloudflare Web Analytics enabled for tripwire.askakshay.com (+ beacon token to XoXo), Search Console domain property for askakshay.com. XoXo then adds the `https://tripwire.askakshay.com/health.json` monitor and wires the rest, verifying each live. |

## Resolved in-repo during Phase 4E (no longer gaps)

- The stale market-ticker browser suite asserted the pre-redesign full board against
  Tripwire. Tripwire now ships its own slim TickerStrip (4 Dec 2026); the suite's Tripwire
  section was re-scoped to that strip's real contract (feed symbols in order, change computed
  from price vs prevClose, an omitted symbol stays absent — never a placeholder, a failed
  feed paints nothing and claims nothing, the minute refresh repaints in place). It passes
  against the current build with that regression intent intact.
- Family-wide: the mobile tab bar covered the back-to-top control and stole its taps;
  fixed via the dock reserve in `packages/ui/src/base.css` (see `alpha.md`).

## Non-blocking notes

- Tripwire's launch-under-Silky plan (site references / app-store seller) is part of the same
  hold; it does not unblock independently of T1 + T2.
- No payments, no accounts: local-first is confirmed, so there is no KYC or auth item for
  Tripwire.
