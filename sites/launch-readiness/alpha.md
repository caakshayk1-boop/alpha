# Alpha — launch readiness

Site: `sites/alpha` · Domain: alpha.askakshay.com · Deploys via `.github/workflows/deploy.yml` (Cloudflare Worker + static assets).

## Current state

- **Live and serving, public launch HELD by AK (25 Nov 2026).** The site builds, deploys and
  serves the current build; the hold is on publicising/launching, not on serving. Building,
  testing and improving continue privately.
- Product state: Evidence Desk IA (Today / Explore / Workspace / Review / Method / Pro) is live;
  `/pro/` is a "coming soon + waitlist" surface — **no charging exists** and nothing on the page
  takes payment.
- Metadata/OG/social: complete (Phase 4E audit, 6 Dec 2026 — title, description, canonical,
  og:title/description/image/type, twitter card, theme-color present on home + inner pages;
  OG image is a real 1200×630 asset whose declared dimensions match the file).

## Standing between today and a public launch

| # | Item | Owner | Exact unblocking action |
|---|------|-------|-------------------------|
| A1 | **Launch hold itself** | AK | AK lifts the 25 Nov 2026 hold for Alpha specifically. Nothing in this pack lifts it. |
| A2 | **Alpha Pro payments KYC** | AK | Complete the payment provider's KYC (the Phase 1 auth/Razorpay step AK kept as his own). Until then Pro stays waitlist-only: no prices charged, no payment plumbing merged. Unblocks: turning on Pro charging (a separate, later decision — KYC alone does not launch Pro). |
| A3 | **Visibility layer sign-ups** | AK | **PARKED by AK (5 Dec 2026) until product development completes — readiness lists it; nobody does it now.** When AK un-parks it: follow `~/workspace/your_files/visibility-layer-setup-2026-12-05.md` — create the UptimeRobot account, create the Sentry account + one Browser/JavaScript project and hand XoXo the DSN, enable Cloudflare Web Analytics for alpha.askakshay.com and hand XoXo the beacon token, add the Google Search Console domain property for askakshay.com (DNS TXT via Cloudflare). XoXo then wires monitors/beacon/DSN and verifies each live. |
| A4 | **a11y audit does not run in the deploy job** | AK | Apply `patches/deploy-yml-a11y.patch` from this pack (one move: `git apply` at the repo root, then commit/push — only AK can push workflow files). It adds the one Chromium-install step before the "Audit the artifact" step, whose `npm run check -w alpha` ends in the family a11y audit; today that audit skips loudly in this job for want of a browser. The patch is verified (`git apply --check` clean; applying it to a pristine copy reproduces the intended file exactly). |
| A5 | Desk sync / sign-in decision (playbook §22, item D5) | AK | Decide: park (recommended in the Phase 2 gate notes) or build magic-link Desk sync. Not a launch blocker for the free site; it is a blocker only for any future Pro-with-sync offer. Local-first (no accounts/sync) is the confirmed default until AK decides otherwise. |

## Resolved in-repo during Phase 4E (no longer gaps)

- **React #418 hydration errors on `/desk/`** — two server/client disagreements fixed at the
  root (no published figure changed; no storage key renamed): the Search palette's
  page-dependent verb was admitted during first render (`src/islands/Search.tsx` — now
  admitted by an effect, the family's established pattern), and the Desk's storage probe ran
  during first render (`src/islands/DeskApp.tsx` — now probed in the effect; the server no
  longer renders a false "storage is blocked" alert).
- The three stale browser suites were re-scoped to the current DOM (see the suites' own
  headers); all pass against the current build.
- **Back-to-top control was untappable on mobile (family-wide)** — the fixed tab bar
  (z 60, 65px) sat over the scroll-progress control (z 30, bottom 12px) and its last link
  took the control's taps. Fixed in `packages/ui/src/base.css`: the mobile tab-bar media
  query now takes the dock reserve the control's own stylesheet offers
  (`--scroll-progress-dock`), lifting the control clear of the bar on all three sites. No
  published figure changed; a11y checks re-run green.

## Non-blocking notes

- `theme-color` is a single light value (`#FFFFFF`). Correct today: the dark palette is
  dormant, not user-reachable. When dark ships, add a media-scoped pair in
  `src/layouts/Shell.astro` — a template change, not an asset or account need.
- No SEBI gate applies to Alpha's free research surfaces as filed; Pro charging additionally
  waits on A2 (and, for any signals product, the SEBI RA position — not part of this pack).
