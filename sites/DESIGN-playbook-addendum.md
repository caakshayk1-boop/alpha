# DESIGN-playbook-addendum.md — DRAFT for AK's Phase 1 gate sign-off

*Draft, 5 Dec 2026. This addendum maps the adopted blueprint — PRODUCT_DESIGN___AI_IMPLE.txt §5
(shared visual system) and §6 (motion) — onto the settled law in DESIGN.md, section by section.
It changes no rule by itself. Where the playbook and the settled system conflict, both values are
stated and the decision is AK's at the Phase 1 gate; until then the settled system stands and
every live page renders exactly as before (proven this step: 0 differing pixels, identical
computed styles and identical visible numbers on home + 2 pages per site, before/after).*

## What this step actually shipped

- `packages/ui/src/playbook.css` — the playbook's token layer, imported first by the family
  `tokens.css`: the §5 spacing scale, type scale, radius scale and grid tokens; the §6 motion
  tokens and easings; the §5 light palette under `--pb-*` names; the §5 dark palette as a
  complete `[data-theme="dark"]` layer (dormant — no page sets it); a colour-blind-safe
  categorical set (`--viz-1..6`, Okabe–Ito) for the §5 data-viz rules.
- Aliases in the family `tokens.css`, only where values were already identical: `--s1..--s16`
  → `--sp-*`, `--r-s/--r-m/--r-l` → `--radius-*`, `--ease-out` → `--ease-enter`,
  `--t-body` → `--text-body`, `--t-small` → `--text-compact`. One source per value; no computed
  value changed anywhere.
- Tests: `packages/ui/test/playbook-tokens.test.mjs` pins the scales verbatim, the alias
  resolutions, and WCAG AA contrast for both palettes (dark pairs: weakest 6.14:1; light pairs:
  weakest 4.68:1 — all pass, see C6 for the headroom note).

## Section-by-section mapping

### Playbook §5 — design personality
"Calm, analytical, premium without ornament; dense when invited; dates and limitations visible."
**Aligned.** This is the settled system's own description of itself (DESIGN.md preamble, the
broadsheet/statement/ledger personalities in §12). No action.

### Playbook §5 — typography (scale and line heights)
Playbook: fixed scale 12 metadata · 14 compact · 16 body · 20 card title · 28 section · 40 hero ·
56 display; line heights 1.25 display / 1.45 UI / 1.6 reading; tabular lining numerals.
Settled: fluid role scale (`--t-*` family roles, per-site `--fs-*` clamps — Alpha's h1 alone runs
2.5rem→4.5rem), role classes carrying sizes/weights/tracking (DESIGN.md §2), tabular figures
already law. **The scale values now exist as `--text-*`/`--leading-*` tokens; no component reads
them yet.** → Conflict C3 (and C2 for the faces).

### Playbook §5 — grid
Playbook: 12 col, max content 1440px, gutters 24 desktop / 20 tablet / 16 mobile; card gaps
16 compact / 24 standard.
Settled: `--max` 1280px wrap (§3.1 cover contract centres at 1280), `--gutter`
clamp(16px, 3vw, 32px); Alpha runs a 12/8/4 column grid at the same breakpoints. The grid tokens
(`--grid-*`, `--card-gap*`) are defined; nothing consumes them. → Conflict C4. (Housekeeping:
DESIGN.md §3's prose says "the wrap caps at 1440px" while the tokens say 1280px — the doc and
the tokens already disagreed before the playbook arrived; the gate should settle which is true.)

### Playbook §5 — spacing
Playbook: 2, 4, 8, 12, 16, 24, 32, 48, 64, 96; card padding 16/24; section separation 32/48.
Settled: family `--s1..--s16` = 4, 8, 12, 16, 24, 32, 48, 64 — a strict subset. **Adopted as
foundation:** the full playbook scale is now `--sp-*`; the family stops alias to it; the two
missing stops (2px, 96px) and the padding/section tokens exist. No page changes (pages still read
`--s*`). No conflict.

### Playbook §5 — corner and elevation
Playbook: radius 8 controls / 12 cards / 16 modal-drawer / 24 marketing only; cards are
border + surface contrast, elevation only on overlay/drag/sticky.
Settled: family radii are exactly 8/12/16 (now aliased to `--radius-control/-card/-modal`);
`--radius-marketing` 24px is defined and unused. Cards already sit on a hairline with `--elev-1`
at rest; Alpha and Rulebook reserve the soft shadow for popovers. → Aligned at the family layer;
conflict C10 at the site layer (Rulebook's 6/10/10 ledger radii, Alpha's 6/10 spec radii);
elevation noted in C11.

### Playbook §5 — light palette
Playbook: canvas `#F7F8FA`, surface `#FFFFFF`, surface-raised `#FCFCFD`, text `#111827`,
muted `#667085`, border `#E4E7EC`, accent `#315EFB`, accent-soft `#EEF2FF`, positive `#16794B`,
caution `#B54708`, negative `#B42318`, info `#175CD3`.
Settled: three per-site palettes (DESIGN.md §12) on shared token names — the page ground *is*
the surface (Alpha/Tripwire paper `#FFFFFF`, Rulebook ivory `#FBF6EC`); there is no separate
canvas tone. The playbook set is defined verbatim as `--pb-*`, contrast-verified, and adopted by
nothing. → Conflicts C1 (accent), C5 (canvas), C6 (semantic stops).

### Playbook §5 — dark palette
Playbook: canvas `#0B0F14`, surface `#111827`, surface-raised `#182230`, text `#F5F7FA`,
muted `#98A2B3`, border `#344054`, accent `#7B9CFF`, positive `#47CD89`, caution `#FDB022`,
negative `#F97066`, info `#84ADFF`.
Settled: light-only sites — Alpha's token file retires the old dark theme "rather than half-kept";
dark work is done by cover bands (Tripwire's desk navy, Rulebook's endpaper ivory) and Tripwire's
opt-in terminal theme (DESIGN.md §10.6). **The playbook dark set is implemented in full as the
`[data-theme="dark"]` `--pb-*` layer, every text pair ≥ 4.5:1 (weakest: accent on surface-raised,
6.14:1), and switched on nowhere.** → Conflict C7.

### Playbook §5 — data visualisation palette
Playbook: colour-blind-safe categorical, max 6 simultaneous; sequential = one hue; diverging =
clear zero midpoint; colour always paired with sign/label/position; never a rainbow for ordered
values.
Settled: per-site chart liveries on shared semantics (§12 chart tokens; candles are the direction
stops everywhere; colour never the only carrier — DESIGN.md §1). **Adopted as foundation:** the
Okabe–Ito set is defined as `--viz-1..6`; chart code still reads `--chart-*`. The rules stand as
audit criteria for later chart work — the Alpha heat map's ordered scale is the first surface a
one-hue review should visit. No conflict of values; adoption per chart is later, gated work.

### Playbook §6 — motion
Playbook: micro 110ms · fast 170ms · standard 240ms · deliberate 340ms; easings enter
`cubic-bezier(0.16, 1, 0.3, 1)`, exit `(0.4, 0, 1, 1)`, move `(0.2, 0, 0, 1)`; seven patterns;
reduced motion respected.
Settled: three meanings only, **nothing over 300ms** (build command; DESIGN.md §5) — durations
`--d-fast` 120 · `--d-micro` 160 · `--d-panel` 180 · `--d-page` 200 · `--d-enter` 300; entrances
ease out; transform/opacity only; reduced motion stills everything, kill switch tested.
**Adopted as foundation:** all §6 tokens/easings defined verbatim (`--motion-*`, `--ease-enter`
— identical to the settled `--ease-out`, now aliased — `--ease-exit`, `--ease-move`). No
component reads them yet. → Conflict C8 (durations and the 300ms cap), C9 (easing extensions).
The playbook's blanket `transition-duration: 1ms !important` reduced-motion CSS is **not**
copied: the family's own kill switch is broader in the ways that matter here (it stills view
transitions too) and is tested; swapping the mechanism is a decision, not a default.

### Playbook parts beyond §5–§6 (for orientation, not this step)
§4's twelve design rules are largely the settled system's own (§1–§8 of DESIGN.md); §7's widget
catalogue, §12's data/state model and §13's components are Phase 1 part 2 and later (FreshnessBadge,
EvidenceDrawer, StateBoundary); §14's P0 route items and §18's Phase 0 closed on 5 Dec (route
matrix + health endpoints, storage truthfulness). This addendum governs only the visual/motion
foundation.

## Conflict register — AK decides at the Phase 1 gate

**C1 — One suite accent vs three site accents.**
Playbook: accent `#315EFB` (dark `#7B9CFF`) for the whole suite.
Settled (§12, owner's direction 5 Dec): Alpha `#2B3FBF`, Tripwire `#1F5FC4`, Rulebook gold
`#8A4B00` — chosen so the sites are tellable apart with logos covered.
Affected: every interactive element on all three sites. Adopting the playbook value repeals the
§12 direction; keeping §12 means the playbook accent lives only in the dormant `--pb-*` layer.

**C2 — Typefaces.**
Playbook: UI in Inter, Geist, or system sans; editorial serif = Source Serif 4, long-form only.
Settled: Newsreader (Variable) is the display serif on all three sites (Source Serif 4 already
sits in its fallback stack); Inter is the UI face; IBM Plex Mono / JetBrains Mono carry stamps
and tickers. Geist is loaded nowhere.
Affected: all pages. Adopting literally demotes Newsreader and adds a font to load (Geist) or
drops to system sans.

**C3 — Fixed type scale vs fluid role scale.**
Playbook: 12/14/16/20/28/40/56 fixed, three line heights.
Settled: fluid clamps per role (covers and heroes scale with viewport), role classes in §2.
Affected: every heading and figure. The `--text-*` tokens now coexist; components use `--t-*`.
(Housekeeping: DESIGN.md §2 documents `--t-body` as 0.9375rem; the family token is 1rem and
Alpha maps it to 1rem — doc drift to settle at the gate regardless of C3's outcome.)

**C4 — Content measure: 1440 vs 1280.**
Playbook: max content 1440px, fixed gutters 24/20/16.
Settled: `--max` 1280px (§3.1's cover contract is built on it), fluid `--gutter` clamp.
Affected: every wrapped page, widest on Alpha's covers and boards. (And §3's prose already says
1440 — see the mapping note above.)

**C5 — A separate canvas tone vs paper-as-ground.**
Playbook: pages sit on `#F7F8FA` canvas; cards are white surfaces on it.
Settled: the page ground is the surface — white broadsheet (Alpha/Tripwire) or ivory (Rulebook);
recessed areas take `--paper-2`. Adopting the canvas re-grounds every page and re-opens the §12
palette verification pair by pair.

**C6 — Semantic stop values.**
Playbook: positive `#16794B` · caution `#B54708` · negative `#B42318` · info `#175CD3`.
Settled print stops: pass `#0B6B43` · caution `#8A4B00` · block `#A3221B`; info is the site
accent/state (Rulebook teal `#0F5E52`). Cousins, not twins — and on Rulebook the playbook's
caution-as-colour collides with the club rule that gold never carries a warning (warnings take
words). Also noted: the playbook light palette's weakest verified pairs (muted on canvas 4.68:1,
accent on canvas 4.79:1) pass AA with less headroom than the settled per-site pairs.

**C7 — Dark mode: a suite theme vs bands and one opt-in.**
Playbook: a complete dark palette (now implemented, dormant).
Settled: no dark theme; Tripwire's terminal theme is a reader's local opt-in (§10.6); covers
carry the dark notes. Decision needed: does `[data-theme="dark"]` ever switch on — suite-wide,
per site, or never (in which case the layer stays as tested insurance)?

**C8 — Motion durations vs the 300ms cap.**
Playbook: 110/170/240/340ms; route-level transitions at 300–360ms.
Settled: the build command caps all motion under 300ms with three meanings; shipped durations
are 120/160/180/200/300ms and the page turn is 120 out / 180 in. Adopting the playbook's
deliberate stop (340ms) and its route band breaches the cap — this is the one place the playbook
asks for *more* motion than the owner's own command allows.

**C9 — Easing extensions (no conflict).**
Playbook's enter curve is the settled `--ease-out` (aliased). Its exit `(0.4, 0, 1, 1)` and move
`(0.2, 0, 0, 1)` curves are new named tokens (`--ease-exit`, `--ease-move`) — an extension of
the vocabulary, recorded so §10.3's note (the emil pack's `0.23, 1, 0.32, 1` standing aside)
isn't mistaken for the playbook position.

**C10 — Site radii below the playbook stops.**
Playbook: 8 control / 12 card. Settled family: the same. But Rulebook's ledger radii are
6/10/10 (§3, a declared personality token) and Alpha's spec radii are 6 control / 10 panel.
Adopting the playbook stops at the site layer squares off the ledger's corners and Alpha's
controls; the family layer needs no change either way.

**C11 — Elevation at rest.**
Playbook: elevation only on overlay, drag, or sticky states. Settled: `--elev-1` (a hairline and
a whisper of drop) at rest, the fuller `--elev-2` reserved — except Tripwire's pair is deeper
than the other two sites'. Aligned in principle; if AK wants the strict reading, Tripwire's
resting elevation is the surface to flatten.

**C12 — Chart palette adoption.**
The `--viz-*` Okabe–Ito set vs the §12 per-site chart liveries. The liveries were directed
5 Dec; the playbook's rules (≤6 categories, one-hue sequential, no rainbow ordering, colour
never alone) can be adopted as audit criteria without touching the liveries. Per-chart adoption
of `--viz-*` is separate, gated work.

## Playbook gaps noted while implementing
- The dark palette specifies no accent-soft; the dormant layer therefore defines none.
- The playbook names values, not token names; `--sp-*`, `--text-*`, `--radius-*`, `--grid-*`,
  `--pb-*` are this implementation's names, chosen to collide with nothing live.
- The playbook's light palette is a *suggested* set in its own text (§5: "Suggested light
  palette") — the gate may treat C1/C5/C6 as one palette decision rather than three.

## Recommended adoption sequence (for the gate)
1. Keep the foundation as shipped (scales + dormant palettes) — it costs nothing and every
   later step can build on it.
2. Decide C8 first: it is the only conflict where the playbook contradicts the build command
   itself, and every Phase 1 component will need the answer.
3. Decide C1 + C5 + C6 as one palette question, and C7 with it.
4. Components (Phase 1 part 2) then adopt `--sp-*`/`--text-*`/`--motion-*` surface by surface
   behind the rendered-diff gate, whichever way C2–C4 fall.
