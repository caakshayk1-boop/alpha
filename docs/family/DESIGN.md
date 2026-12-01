# The askakshay family: Pro Terminal, one design law (v3, 30 Nov 2026)

**Direction: a modern trading terminal — dense, calm, precise.** Decided by the owner on 30 Nov 2026 for all four sites
(Alpha, Rulebook, Tripwire; ApexPro merges into Alpha, `docs/family/PLAN.md`), from the owner's master prompt (Linear's keyboard
and restraint, Koyfin and TradingView's data density, Vercel Geist's token discipline, Mercury and Stripe's calm ledgers). It
replaces the light "daily paper" look of the same day. Values live once, in `configs/terminal.json`; each site maps them onto its
own tokens and `tests/familyline.test.ts` fails when a site drifts.

Banned on every site (the generic-AI tells): hue gradients, glass, glows and blobs (one exception, below: the live price glow); grids of identical soft-shadow cards and cards
inside cards; emoji as icons and icon tiles above headings; grey text on colour; centred hero templates; bounce or elastic easing
and motion over 250ms or for decoration; off-scale spacing; placeholder English.

## Tokens (`configs/terminal.json`)

| Role | Value | Rule |
|---|---|---|
| Background | `#0A0B0D` | the page |
| Surface 1 / 2 | `#111317` / `#171A1F` | panels, table headers, inputs, hover |
| Line 1 / 2 | `#23272D` / `#30353C` | hairlines; borders over shadows, always |
| Ink 1 | `#E8EAED` | primary text, figures, the selected tab (16:1) |
| Ink 2 | `#AEB4BD` | secondary text, unselected tabs (9:1) |
| Ink 3 | `#8A919B` | captions and stamps only, nothing lighter (6:1) |
| Accent | `#F4B942` saffron, with `#1A1205` on it (lime retired 30 Nov 2026, the owner) | brand, focus, selection and the primary action; never gain, rank or quality |
| Up / down / state | `#3DDC97` / `#FF7A7A` / `#6BCFEA` cyan | data direction and data state only, always with a sign, an arrow or a word |

Spacing on a 4pt grid: 4, 8, 12, 16, 24, 32, 48. Radii 6 (controls) and 8 (panels), nothing rounder except pills for status.
Shadows almost never: depth comes from surface steps and hairlines.

## Type

- **IBM Plex Sans** for everything you read or click and **IBM Plex Mono** for figures, dates, stamps and column labels: one
  family drawn for engineering documents, with a mono that matches the sans in metrics, self-hosted (OFL). Tripwire is on Plex;
  Alpha and Rulebook keep Inter Tight and JetBrains Mono until each is rebuilt (`docs/family/NEW-SITES.md`).
- Every number uses `font-variant-numeric: tabular-nums`. Scale: 11, 12, 13, 14, 16, 20, 24, 32. Data text 12 to 13px; body 14 to
  16px; page titles 24 to 32px at weight 600. Weights 400 to 600, never heavier. Sentence case, no tracked capitals.
- No serif. The broadsheet serif of the light paper is retired.

## Layout

App shell: navigation (Alpha's top bar with grouped menus; a left rail is the next step for the tools), a context line (title,
market status, as-of, actions), the content. Tables: sticky headers, right-aligned tabular numbers, a frozen first column where
the table scrolls, rows 32 to 36px, hairline dividers, no zebra. No horizontal page scroll at 360 to 1920px. Phones: the bottom
tab bar on app surfaces, always with room reserved for it.

## Components (one of each, everywhere)

Buttons (primary saffron, secondary hairline, ghost); tabs (a track with an ink bar on the selected tab; unselected tabs readable at
rest); segmented control (the selected option an ink-on-surface pill with a hairline); badges (quiet text or a status dot, not
pills of colour); stat blocks; panels; empty states (one line and one action); error states (what happened and what to do);
skeletons that match the final layout; the ⌘K command palette; dialogs fixed to the viewport with the close always visible.

## Motion

120ms for hover and state, 180ms for panels and dialogs, `cubic-bezier(0.25, 1, 0.5, 1)`, transform and opacity only. Nothing loops
unless it is live. The device's reduce-motion setting and each site's Off setting remove it all.

**The live price glow (1 Dec 2026, the owner).** The one sanctioned glow, on all three sites: when a live price changes, a halo in the
move's colour (26% tint, 10px blur) rises behind the figure and fades in 600 ms. Same values everywhere (Tripwire `--halo-*` tokens,
Alpha `.flash`, Rulebook `.flash-up`/`.flash-dn` on `[data-q-px]`). Never on first paint, never on anything that is not a live price, off
with reduced motion and each site's Motion setting.

## Words

The sites publish **paper entries**: simulations a published rule produced, never recommendations. "Call" and "pick" are retired
from reader-facing copy (30 Nov 2026, the owner). One sentence carries the meaning everywhere it is needed: "These are paper
entries a published rule produced. No live buy or sell recommendation is made, and no real money follows them."

## Where it lives

- Shared values: `configs/terminal.json`. The four products and their order: `configs/family.json`.
- Alpha: dark default (`src/lib/prefs.ts`), terminal tokens in `src/app/design.css`. Rulebook: `apps/lockedfree/src/styles/tokens.css`
  (mirrored in its `DESIGN.md` front matter) and `family-v5.css`. Tripwire: its token layer. ApexPro: until the merge, as is.
- The hub contract (`/data/hub.json`, `/api/hub`), the family bar and the family dates: `docs/family/PLAN.md`, `worker/family.js`.
- Local previews: `node scripts/family-mirror.mjs` then `npx wrangler dev --local --var FAMILY_MIRROR:http://localhost:8799`.

Earlier versions of this file (28 Nov graphite, 30 Nov light paper) are in git history.
