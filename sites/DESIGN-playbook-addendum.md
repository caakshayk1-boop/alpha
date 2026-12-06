# DESIGN-playbook-addendum.md — the playbook conflict register (C1–C12)

*Drafted 5 Dec 2026. This addendum maps the adopted blueprint — PRODUCT_DESIGN___AI_IMPLE.txt §5
(shared visual system) and §6 (motion) — onto the settled law in DESIGN.md, section by section.*

***Decided and migrated, 6 Dec 2026.** AK ruled at the Phase 1 gate: for C1–C12 the playbook's
design language wins ("new"), except C8, which was settled separately (340ms allowed only for
rare deliberate moments; the 300ms cap otherwise). The migration was executed the same day in
the token files, the font loading and DESIGN.md; the register below records each conflict's
outcome. One conflict is STOPPED for AK's one-word ruling: C5. The full evidence — before/after
screenshots, rendered-number diffs, CLS and the contrast table — is in
`~/workspace/your_files/design-migration-report-2026-12-06.md`.*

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
them yet.** → Conflict C3 (and C2 for the faces). **Outcome 6 Dec 2026: the roles now read the
fixed scale — see C2/C3 in the register.**

### Playbook §5 — grid
Playbook: 12 col, max content 1440px, gutters 24 desktop / 20 tablet / 16 mobile; card gaps
16 compact / 24 standard.
Settled: `--max` 1280px wrap (§3.1 cover contract centres at 1280), `--gutter`
clamp(16px, 3vw, 32px); Alpha runs a 12/8/4 column grid at the same breakpoints. The grid tokens
(`--grid-*`, `--card-gap*`) are defined; nothing consumes them. → Conflict C4. (Housekeeping:
DESIGN.md §3's prose says "the wrap caps at 1440px" while the tokens say 1280px — the doc and
the tokens already disagreed before the playbook arrived; the gate should settle which is true.)
**Outcome 6 Dec 2026: 1440px and the fixed gutters adopted — see C4; the housekeeping
disagreement is settled with it.**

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
nothing. → Conflicts C1 (accent), C5 (canvas), C6 (semantic stops). **Outcome 6 Dec 2026: the
accent, wash, caution and info stops are adopted (C1/C6); the canvas tone is the stopped
conflict (C5).**

### Playbook §5 — dark palette
Playbook: canvas `#0B0F14`, surface `#111827`, surface-raised `#182230`, text `#F5F7FA`,
muted `#98A2B3`, border `#344054`, accent `#7B9CFF`, positive `#47CD89`, caution `#FDB022`,
negative `#F97066`, info `#84ADFF`.
Settled: light-only sites — Alpha's token file retires the old dark theme "rather than half-kept";
dark work is done by cover bands (Tripwire's desk navy, Rulebook's endpaper ivory) and Tripwire's
opt-in terminal theme (DESIGN.md §10.6). **The playbook dark set is implemented in full as the
`[data-theme="dark"]` `--pb-*` layer, every text pair ≥ 4.5:1 (weakest: accent on surface-raised,
6.14:1), and switched on nowhere.** → Conflict C7. **Outcome 6 Dec 2026: the dark palette is
the family's dark palette and its accent now works the night stops; no page theme switches on —
see C7.**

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

## Conflict register — outcomes (AK's ruling, 6 Dec 2026: the playbook wins)

**C1 — One suite accent vs three site accents. RESOLVED 6 Dec 2026 — playbook adopted.**
Playbook: accent `#315EFB` (dark `#7B9CFF`) for the whole suite.
Settled (§12, owner's direction 5 Dec): Alpha `#2B3FBF`, Tripwire `#1F5FC4`, Rulebook gold
`#8A4B00` — chosen so the sites are tellable apart with logos covered.
Outcome: the suite accent `#315EFB` (wash `#EEF2FF`, dark stop `#7B9CFF`) is now the accent
system on all three sites — `--accent`/`--hue`/`--accent-soft`/`--on-accent`, the family
`--hue-*` names, the chart price line (which follows the accent, as it did before) and
Rulebook's OG image template. The §12 per-site accent direction is repealed; the sites are told
apart by ground, ink and livery (white/charcoal/desk-navy vs ivory/warm-ink/gold ruling colour).
Rulebook's gold survives only as `--rb-rule`, the ruling colour — it no longer carries links,
actions or selection. One consequential adjustment: Rulebook's endpaper tint lightened one step
(`#F4ECDA` → `#FAF3E1`) because accent text on the old tint measured 4.33:1 (axe, /practice/);
on the new tint the pair is 4.60:1 and the a11y audit is clean. Contrast note for the record:
the suite accent passes AA on every ground (weakest pair 4.52:1) but with less headroom than the
old per-site accents (which ran 5.0–8.2:1); the full before/after table is in the migration
report. AK can restore headroom with one word ("darker") at the cost of the playbook's exact
value.

**C2 — Typefaces. RESOLVED 6 Dec 2026 — playbook adopted.**
Playbook: UI in Inter, Geist, or system sans; editorial serif = Source Serif 4, long-form only.
Settled: Newsreader (Variable) is the display serif on all three sites (Source Serif 4 already
sits in its fallback stack); Inter is the UI face; IBM Plex Mono / JetBrains Mono carry stamps
and tickers. Geist is loaded nowhere.
Outcome: `--font-display` is the Inter stack on all three sites and at the family layer;
`--font-editorial` (Source Serif 4 Variable) is the editorial voice, long-form only — Alpha's
`--font-serif` (Journal/weekly reads) points at it. Source Serif 4 is loaded the family's way:
self-hosted @fontsource-variable package, faces hand-redeclared in each site's `fonts.css` with
`font-display: optional`, latin + latin-ext only (₹ rides the latin-ext subset), never
preloaded. Newsreader is fully retired: its faces, its Shell preloads, Tripwire's @fontsource
CSS imports and the package dependency are all removed. Role leadings now read the playbook's
(1.25 headings / 1.45 UI) in the family role classes.

**C3 — Fixed type scale vs fluid role scale. RESOLVED 6 Dec 2026 — playbook adopted.**
Playbook: 12/14/16/20/28/40/56 fixed, three line heights.
Settled: fluid clamps per role (covers and heroes scale with viewport), role classes in §2.
Outcome: the `--t-*` role tokens read the fixed `--text-*` stops at the family layer and in
Alpha's re-base (cover = 56, page/figure = 40, section = 28, standfirst/heading = 20,
label/micro = 12); Alpha's `--fs-*` clamp scale is retired (no component read it — verified).
Component-local size literals (e.g. Rulebook's `.tile-figure` clamp) are adoption-later work,
surface by surface, as the foundation plan always intended. The §2 doc drift (`--t-body`
documented 0.9375rem vs the token's 1rem) is settled by the new §2 text: body is 16px.

**C4 — Content measure: 1440 vs 1280. RESOLVED 6 Dec 2026 — playbook adopted.**
Playbook: max content 1440px, fixed gutters 24/20/16.
Settled: `--max` 1280px (§3.1's cover contract is built on it), fluid `--gutter` clamp.
Outcome: `--max` is `--grid-max` (1440px) at the family layer and in Alpha's re-base (Tripwire
and Rulebook inherit the family value); `--gutter` takes the fixed stops 24/20/16 via the
family's breakpoint blocks and Alpha's own grid media queries. §3.1's cover contract now reads
1440px, which also settles the pre-existing §3 prose/tokens disagreement — in the playbook's
favour.

**C5 — A separate canvas tone vs paper-as-ground. STOPPED 6 Dec 2026 — flagged for AK's
one-word ruling; nothing changed.**
Playbook: pages sit on `#F7F8FA` canvas; cards are white surfaces on it.
Settled: the page ground is the surface — white broadsheet (Alpha/Tripwire) or ivory (Rulebook);
recessed areas take `--paper-2`. Adopting the canvas re-grounds every page and re-opens the §12
palette verification pair by pair.
Why stopped: unlike C1, whose register text stated outright that adoption repeals the §12
direction, C5's adoption would repeal Rulebook's ivory ground itself — the core of the 5 Dec
"CRED × 1% Club, deliberately different" direction — and the register framed the cost only as
re-verification. On Alpha/Tripwire the change is near-invisible (white → #F7F8FA); on Rulebook
it ends the Ivory Ledger. Ruling asked: **"canvas"** (adopt #F7F8FA grounds suite-wide) or
**"paper"** (grounds stay per site). Until then the grounds are untouched.

**C6 — Semantic stop values. RESOLVED 6 Dec 2026 — playbook adopted for caution and info;
gain/loss untouched by the brief's own rule.**
Playbook: positive `#16794B` · caution `#B54708` · negative `#B42318` · info `#175CD3`.
Settled print stops: pass `#0B6B43` · caution `#8A4B00` · block `#A3221B`; info is the site
accent/state (Rulebook teal `#0F5E52`).
Outcome: `--caution`/`--warn` is the playbook's `#B54708` on all three sites and `--state` is
the playbook's info stop `#175CD3` on all three (Rulebook's ledger teal survives only as its
chart RSI stop). On Rulebook this also dissolves the old collision: gold no longer doubles as
the warning colour, so "gold never carries a warning" is now true in the code, not just in
words. Positive/negative were left at the settled print stops per the migration brief ("keep
semantic gain/loss colours untouched — they are data, not brand"); the playbook's positive
`#16794B` and negative `#B42318` remain available in the `--pb-*` layer if AK wants them later.

**C7 — Dark mode: a suite theme vs bands and one opt-in. RESOLVED 6 Dec 2026 — the playbook
dark palette is the family's dark palette; activation stays per-surface.**
Playbook: a complete dark palette (implemented, dormant, as the `[data-theme="dark"]` layer).
Settled: no dark theme; Tripwire's terminal theme is a reader's local opt-in (§10.6); covers
carry the dark notes.
Outcome: the playbook's dark stops now do the family's dark work — the dark accent `#7B9CFF` is
the `--hue-n` night stop on every dark ground (Tripwire's desk-navy band measured 6.96:1) — and
the dormant `[data-theme="dark"]` layer stays as the tested palette of record. No suite-wide or
per-site dark page theme is switched on: the settled light system and Tripwire's opt-in terminal
theme (§10.6, untouched, storage key unchanged) remain the only dark surfaces. If AK wants a
real dark theme later, the palette is ready; one word ("dark") reopens it.

**C8 — Motion durations vs the 300ms cap. SETTLED SEPARATELY (before this migration) —
unchanged by it.**
Playbook: 110/170/240/340ms; route-level transitions at 300–360ms.
Settled by AK: 340ms is allowed only for rare deliberate moments; the build command's 300ms cap
and three meanings bind everything else. The shipped durations stand.

**C9 — Easing extensions (no conflict). RESOLVED 6 Dec 2026 — recorded in DESIGN.md §5.**
Playbook's enter curve is the settled `--ease-out` (aliased). Its exit `(0.4, 0, 1, 1)` and move
`(0.2, 0, 0, 1)` curves are named tokens (`--ease-exit`, `--ease-move`) — an extension of the
vocabulary. DESIGN.md §5 now says so, so §10.3's note (the emil pack's `0.23, 1, 0.32, 1`
standing aside) isn't mistaken for the playbook position. No component behaviour changed.

**C10 — Site radii below the playbook stops. RESOLVED 6 Dec 2026 — playbook adopted.**
Playbook: 8 control / 12 card / 16 modal. Settled family: the same. But Rulebook's ledger radii
were 6/10/10 (§3, a declared personality token) and Alpha's spec radii 6 control / 10 panel.
Outcome: Alpha `--r-control` 8 / `--r-panel` 12 / `--r-l` = modal 16; Rulebook `--r-s` 8 /
`--r-m` 12 / `--r-l` 16. The ledger-radii personality is retired in DESIGN.md §3; Rulebook's
personality now lives in its ground, ink and ruling colour.

**C11 — Elevation at rest. RESOLVED 6 Dec 2026 — strict reading adopted.**
Playbook: elevation only on overlay, drag, or sticky states. Settled: `--elev-1` (a hairline and
a whisper of drop) at rest, the fuller `--elev-2` reserved — except Tripwire's pair was deeper
than the other two sites'.
Outcome: `--elev-1` is `none` on all three sites (Tripwire's deep resting drop flattened, as
the register anticipated); `--elev-2` and Alpha's `--shadow-pop` remain for overlays only.

**C12 — Chart palette adoption. RESOLVED 6 Dec 2026 — playbook rules adopted as audit
criteria; liveries untouched except the accent-following price line.**
The `--viz-*` Okabe–Ito set vs the §12 per-site chart liveries. The liveries were directed
5 Dec; the playbook's rules (≤6 categories, one-hue sequential, no rainbow ordering, colour
never alone) are adopted as audit criteria without touching the liveries. Per-chart adoption
of `--viz-*` remains separate, gated work. The one code change: `--chart-line` follows the
suite accent on all three sites — it was defined as "the accent carries the price line" on
Alpha and Tripwire, and Rulebook's line now follows `--hue` the same way; bench/ma/rsi/vol and
the candle stops are unchanged everywhere.

## Playbook gaps noted while implementing
- The dark palette specifies no accent-soft; the dormant layer therefore defines none.
- The playbook names values, not token names; `--sp-*`, `--text-*`, `--radius-*`, `--grid-*`,
  `--pb-*` are this implementation's names, chosen to collide with nothing live.
- The playbook's light palette is a *suggested* set in its own text (§5: "Suggested light
  palette") — the gate may treat C1/C5/C6 as one palette decision rather than three.

## What remains after the migration (6 Dec 2026)
1. **C5 awaits AK's one-word ruling** ("canvas" / "paper") — see the register.
2. Component-local size literals and any remaining `--s*`/`--fs-*`-era values adopt the
   playbook scales surface by surface, behind the rendered-diff gate, as surfaces are next
   touched — the token layer is done; the long tail is component adoption, as planned.
3. Per-chart adoption of `--viz-*` (C12) remains separate, gated work; the playbook's viz rules
   are audit criteria from today.
