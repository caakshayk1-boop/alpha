# DESIGN.md — the askakshay sites' design contract

*Written 5 Dec 2026 (Claude Code item 0p, the design-skills pass). This file codifies the system the
sites already run — the Wave 3 light re-base and the Wave 4/5 surface work — and sharpens it where
the installed design skills (Emil Kowalski's pack, installed 5 Dec 2026) exposed a defect. It does
not replace the settled system. Where a skill's guidance and the settled system conflict, the
conflict is flagged in §10 and the settled system stands unless the conflict is a clear defect.*

The governing documents above this one: AK's build command (one token file, one pattern per surface
borrowed whole, a source + date footer per widget, motion under 300ms with three meanings, JS under
200KB per route, LCP under 2.5s, designed states, no published figure changed) and AK's three
principles — (1) only decision-relevant information at the surface, everything else one tap down;
(2) app-like feel; (3) smooth flow of information and presentation.

**Design-language migration (6 Dec 2026).** AK ruled on the playbook conflict register
(`DESIGN-playbook-addendum.md`, C1–C12): the Product Design + AI Playbook's design language wins.
The suite now runs the playbook's single accent, its type system (Inter UI + Source Serif 4
editorial), its fixed type scale, its grid, its radii and its semantic caution/info stops; C8 was
settled separately (340ms only for rare deliberate moments, the 300ms cap otherwise). Sections
§1–§3, §5 and §12 below carry the migrated rules; the addendum carries the conflict-by-conflict
record, including the one conflict stopped for AK's ruling (C5, the canvas tone).

## 1. Token architecture

Two layers, one contract (see the conflict note in §10):

- **The family file** (`packages/ui/src/tokens.css`) owns the scales every site shares: spacing,
  radii, type scale, motion durations and easings, elevation. New tokens are born here, never
  invented inside a site's stylesheet.
- **The site re-base** (e.g. `tripwire/src/styles/tokens.css`) may only re-point the palette and
  the type stacks at the same token names. It may not add scale values. A reader who knows one
  site's token names knows all three.

Tripwire's settled palette (Wave 3, verified pair by pair at ≥ 4.5:1 for text):

| Token | Value | Role |
|---|---|---|
| `--paper` | `#FFFFFF` | the page ground |
| `--paper-2` / `--surface-2` | `#F6F7FB` | recessed ground, hover ground |
| `--ink` | `#0E1330` | primary text, the masthead band (`--night`) |
| `--ink-2` | `#3D4466` | secondary text |
| `--ink-3` | `#5B6180` | captions, labels, as-of lines |
| `--rule` / `--line` | `#DCDFEA` | hairlines |
| `--rule-strong` / `--line-strong` | `#8A90AA` | control borders |
| `--accent` | `#315EFB` | the one interactive colour — the suite accent (playbook §5) |
| `--pass` / `--up` | `#0B6B43` | gains, passes |
| `--caution` | `#B54708` | warnings (the playbook's caution stop) |
| `--block` / `--down` | `#A3221B` | losses, blocks |

Rules: colour is never the only carrier of meaning (a word or a sign travels with it); red/green
figures keep their sign and their label; no new colour enters a site file — a needed colour is a
family-file change, reviewed once for all three sites. **Amendment (5 Dec 2026):** the table above
was the shared Wave 3 palette; the owner then directed three distinct site palettes (§12). The
table describes Alpha's palette; Tripwire's and Rulebook's palettes live in §12 and in their own
token files. **Amendment (6 Dec 2026, the design-language migration):** the accent is now ONE
suite accent (§12 as amended) — the sites differ by ground, ink and livery, never by accent. The
rule stands: a site's colours live only in its token file and only as §12 defines them — still no
per-page invention.

## 2. Type

- Stacks (the playbook's pairing, C2 — 6 Dec 2026): display and UI are one stack,
  `"Inter", system-ui, sans-serif`; the editorial serif is `"Source Serif 4 Variable",
  "Source Serif 4", Georgia, serif` (`--font-editorial`), long-form only — never tables, figures
  or UI; mono `"IBM Plex Mono", "SF Mono", Menlo, monospace` for stamps and tickers. Newsreader
  is retired from the stack (its package is no longer a dependency of any site).
- Scale (the playbook's fixed scale, C3): the role tokens read the `--text-*` stops — 12 metadata
  · 14 compact · 16 body · 20 card title · 28 section · 40 hero · 56 display. `--t-cover` =
  display · `--t-page` and `--t-figure` = hero · `--t-section` = section · `--t-standfirst` and
  `--t-heading` = card title · `--t-label` and `--t-micro` = metadata. No fluid clamps: a role is
  the same size on every screen. Leadings are the playbook's: 1.25 headings, 1.45 UI text, 1.6
  reading prose. Use the role classes (`.t-page`, `.t-section`, `.t-heading`, `.t-standfirst`,
  `.t-body`, `.t-label`, `.t-micro`), not raw sizes.
- Figures are tabular (`font-variant-numeric: tabular-nums`) wherever a column of numbers must
  align; a figure that changes width when its value changes is a defect.
- **Font loading contract:** text never reflows after first paint. Every face is declared
  `font-display: optional` in each site's `styles/fonts.css` and the one first-paint face
  (Inter 400 latin) is preloaded. The editorial serif is never preloaded — it serves long-form
  pages only. A slow first visit reads in the fallback sans for that view; a cached or fast visit
  gets the real faces before paint. A swap that moves text is a defect, whichever font causes it
  (fix_layout_shift).

## 3. Spacing and shape

- Spacing is the family scale only: `--s1` 4px · `--s2` 8px · `--s3` 12px · `--s4` 16px ·
  `--s5` 24px · `--s6` 32px · `--s7` 48px · `--s8` 64px. Off-scale spacing literals in a site's
  CSS are a defect (this pass removed the Desk candidate cards' cluster; type sizes and media-query
  breakpoints are not spacing and keep their own values).
- Radii: `--r-s` 8px · `--r-m` 12px · `--r-l` 16px · pills 999px — the playbook stops, now at
  every site layer (C10). Cards are panels, not bubbles: one hairline border, no elevation at
  rest (`--elev-1` is `none` on all three sites since C11; `--elev-2` is overlays only).
- **Rulebook's ledger radii — retired (6 Dec 2026).** Rulebook's squarer 6/10/10 corners were a
  declared personality token from 5 Dec 2026; the C10 ruling adopts the playbook stops there too,
  so the ledger's personality now lives in its ground, ink and ruling colour, not its corners.
  Rulebook keeps one site token of its own, `--rb-rule` (`#8A4B00`): its ruling colour for article
  numbers, rule lines and seals. On Rulebook, gold never carries a warning — warnings take the
  playbook caution stop and words.
- Measure: reading columns cap at `--measure` (44rem); the wrap caps at 1440px (`--max` =
  `--grid-max`, C4) with fixed gutters — 24px desktop, 20px tablet, 16px mobile.

### 3.1 The cover contract (header-stack pass, 5 Dec 2026)

Every page's hero below the chrome is the same object — the *cover* — so the header stack reads as
one flow (ribbon → masthead → ticker → cover → tab bar) instead of five per-page improvisations:

- Geometry: night ground, `--s12` (48px) above, `--s6` (24px) below, content wrapped at `--max`
  (1440px since C4, 6 Dec 2026) and centred — the Desk home (`.desk-head`/`.desk-wrap`), the company dossier
  (`.dossier-head`/`.dossier-wrap`) and the magazine cover (`.mag-cover`) all carry exactly this;
  a cover without the inner wrap is a defect.
- Order inside the cover: kicker/crumbs → title → standfirst/meta → the as-of pill **last**, set
  `--s4` (16px) below the block it dates. The pill is part of the cover, never of the chrome.
- The surface's primary visual (the company chart slot, the desk vitals) starts directly below the
  cover — no second header, no repeated title.
- Article-internal covers (a study, a spot) are a borrowed pattern of their own and sit outside
  this contract; page-head strips on index surfaces (Board, Markets) keep their lighter geometry
  by design — they are section heads, not covers.

## 4. Card and widget grammar

- A panel is: a head (what this is, in the label voice), the figure or figure group, and a foot.
  **Every widget foot carries its source and its as-of date** (build command). A widget without a
  foot is unfinished.
- Summary before detail: a surface states the verdict in one line, then the evidence one tap down
  (Mercury calm / Perplexity sourcing, per the reference board). The same fact may appear at both
  layers — that is the grammar, not duplication — but a third restatement is a defect.
- Hover may lift a card 2px and deepen its edge — only where a real pointer can hover
  (`@media (hover: hover) and (pointer: fine)`); a tap must never leave a stuck hover state
  (emil_design_eng).
- **Foldable evidence is one component: `SmartCard`** (`packages/ui/src/components/SmartCard.astro`,
  Wave A, 5 Dec 2026 — the family purpose audit's §3 grammar, generalised from the dossier's layers
  and Instruments' rows). No new fold pattern is invented per page. Anatomy: a head — label (label
  voice), the one decision-relevant line (the answer, not the topic), the state word where one
  exists, a chevron — the whole head row a ≥44px toggle; a body of evidence, server-rendered in the
  DOM and never fetched on open; a foot inside the body carrying source + as-of, always. Expansion
  is motion meaning 3 only (chevron `--d-micro`, content fade + 6px rise `--d-panel`, no height
  tween); a fold never opens itself; a card with nothing to show renders its sentence in the head
  and no toggle at all. **Never folded:** hero numbers; work queues; record tables' primary
  figures; anything the reader must act on tonight; the first screen of a page.

## 5. Motion vocabulary

Motion has exactly three meanings (build command). Anything else is decoration and is removed:

1. **A number changed** — a figure counts or fades between two published values (≤ 300ms, hero
   figures only).
2. **Time passed** — a freshness pulse, the ticker's read-along drift (pauses on hover, touch,
   focus and wheel; stilled under reduced motion).
3. **The user moved** — the page turn (120ms out / 180ms in, 6px rise), the tab pill's glide, a
   disclosure opening (180ms), a press answering (`scale(0.97)` on `:active`).

Hard rules:

- Every duration comes from the tokens (`--d-fast` 120ms · `--d-micro` 160ms · `--d-panel` 180ms ·
  `--d-enter` 300ms · `--d-page` 200ms) and stays under 300ms; entrances ease out
  (`--ease-out`), never ease-in; only `transform` and `opacity` animate (animation_performance).
  The playbook's exit and move curves are named tokens too (`--ease-exit`, `--ease-move`, C9):
  an exit or a move inside the three meanings above may take them; they add curves, not meanings,
  and the 300ms cap still binds (C8 as settled: 340ms only for rare deliberate moments).
- **No motion on losses, corrections, record tables, or the review queue.** The record is read,
  not watched.
- **Keyboard-summoned surfaces never animate.** The ⌘K palette opens instantly (emil_design_eng:
  a surface invoked hundreds of times a day earns no entrance; Raycast is the reference). Applied
  first on Tripwire (item 0p); the shared fix shipped in Wave A (5 Dec 2026) — the entrance
  animation is gone from the shared palette CSS, so all three sites open instantly (§10.2).
- Multi-element entrances are rare, non-uniform (25–80ms apart), and settle inside 300ms in
  total (choreograph). The Wave 5 engines cascade (480ms + 90ms uniform steps, ~930ms to settle)
  violated this and was retimed this pass (160ms a card, the last settled at 300ms).
- `prefers-reduced-motion` stills everything, including view transitions; the kill switch is
  tested, not assumed.

## 6. Layout stability

- Budget: CLS under 0.01 per route at 1440px and 390px, measured throttled (Slow 4G, 4× CPU,
  cache off) with the Layout Instability API (fix_layout_shift's method).
- Async content reserves its space or overlays; it never grows the page after load. Figures
  fetched after paint sit in reserved boxes (the Book's delayed-quote line already does; the
  ticker strip does as of this pass — its 38px band is reserved from first paint and its content
  is visibility-gated until the first snapshot lands).
- Controls that appear when a script binds (the terminal toggle) reserve their box while hidden,
  so the header never resizes.
- The masthead search trigger is **server-rendered static HTML** on every site that carries one
  (header-stack pass, 5 Dec 2026): the island renders only the dialog and binds the static button
  when it hydrates, so the masthead's box is final at first paint and no late binding can move it.
  An island-rendered trigger in the masthead is a defect.
- Images and charts carry fixed geometry (aspect ratio or explicit height) in the markup.

## 7. Touch and app feel

- Every interactive target is at least 44×44px (build command; mobile_native / apple_design).
  This pass brought the queue's mark/reset buttons and the Book view switch up to the floor.
- Under 760px the tab bar is the primary navigation (56px + safe-area inset); the header nav
  stays one line and scrolls horizontally rather than wrapping.
- Presses answer on the press itself; nothing waits for a hover that touch cannot make.

## 8. States

Every surface designs its states, it does not inherit the browser's: loading (skeleton in the
reserved space, never a spinner over nothing), empty (a sentence that says what nothing means —
the queue's quiet-night lines are the reference), stale (the as-of date is printed, never hidden),
error (the last good paint stands; the surface never apologises in a banner), offline (the strip
says so). A state that moves layout when it arrives is a defect under §6.

### 8.1 Freshness — live, or dated and self-aware (5 Dec 2026)

A surface either shows live data, or shows its date and knows how old it is. Nothing baked may
silently age: every nightly dataset is a *generation*, and a page built from one must be able to
tell that a newer generation has been published. The mechanism is shared, in
`packages/ui/src/generation.mjs` (the pure decision) and `generation-live.mjs` (the browser
runtime); a new surface inherits it, it does not reinvent it:

- The surface's date rides in the DOM: `FreshnessPill` and the footer status pill carry
  `data-asof`, and the runtime re-judges every pill at view time (the verdict is
  calendar-based; build time is the wrong clock) — counted on the calendar the data itself
  lives on, **Asia/Kolkata**, never UTC, which lags the session date in the early IST hours.
  A re-judgement may only hold or downgrade — never undo a stricter verdict another script
  already applied.
- A region that depends on one generation marks itself `data-gen` with `data-gen-date` (the
  generation it was built from), `data-gen-url` (its probe), `data-gen-path` (where the date sits
  in a JSON probe) or `data-gen-keys` (a file-head probe, read by Range), and `data-gen-noun`.
- A probe that proves a newer generation puts the region in its designed **superseded** state:
  the pill flips to the degraded presentation and a `data-gen-note` states both generations in
  their own dates. Figures are never restated from a probe that does not carry them — the one
  restating surface is Tripwire's gate, whose Worker route serves the gate itself. An equal,
  older, unreadable or failed probe leaves the built page standing exactly as built.
- Probes are same-origin runtime reads the family already trusts (Alpha `/api/feed-date`,
  Tripwire `/api/snapshots`, a Range read of the ledger's own file head) — never a rebuild, and
  never a second source of truth: the probe reads the same file the build read.
- **Ticker stamp grammar** (header-stack pass, 5 Dec 2026): wherever a ticker stamp appears, the
  state leads and the same words and formats are used — the full meta reads
  `[Stale quote · ]<basis> · <source> · <D Mon YYYY, HH:MM IST>` (24-hour, zero-padded hour,
  Asia/Kolkata) and the quick strip reads `[Stale · ]<D Mon>`. A date-last stale stamp
  (`25 Nov · Stale`) or an unpadded hour (`9:05 IST`) is a defect; the grammar lives in
  `packages/ui/src/components/market-ticker.mjs` (`quoteMeta` / `quickDate` / `tickerDate`) and
  nowhere else.

### 8.2 The badge and the boundary (blueprint Phase 1, 5 Dec 2026)

Two shared pieces formalise §8, both in `packages/ui` — a surface inherits them, it does not
reinvent them:

- **FreshnessBadge** (`src/freshness-badge.mjs`, rendered by `components/FreshnessBadge.astro`):
  one judgement of where a figure stands on the session calendar — **live / last-trade /
  previous-close / stale / unavailable** — as a dot, the state word, and the figure's own time,
  state first, judged at view time on Asia/Kolkata from the shared calendar. This is the
  session-position axis; §8.1's calendar-age pill (live/fresh/stale/degraded) is a different axis
  and both stand. The badge never claims live on its own (the caller asserts in-session updating,
  the market must be active, the figure dated today), never guesses a missing date, and — with a
  source or policy — opens as a disclosure stating both. The market tape is the reference adoption.
- **StateBoundary** (`src/widget-state.mjs` + `components/widget-state.css`): every data widget
  moves through the same eight states — idle, loading, refreshing, success-data, success-empty,
  partial, stale, error — and the last-known-good value survives refreshing, stale and error; it
  is never blanked by a state change. An empty state carries its reason and prints it; an error
  state offers retry; the skeleton is the surface's own reserved geometry, so a state change never
  moves layout (§6). The machine is pure; the DOM half is the `data-state` attribute plus the
  `data-ws` roles (skeleton / retry / status). The market tape is the reference adoption.

### 8.3 Evidence — the drawer and the metric card (blueprint Phase 1, part 3; 5 Dec 2026)

Every consequential figure carries its evidence one tap away (blueprint §4 Rule 5, §7 W-03): the
chain is claim → observed value → comparison → method → source → data date → coverage → caveat,
and it lives in one shared surface, the **Evidence Drawer**
(`packages/ui/src/components/EvidenceDrawer.astro` + `evidence.mjs` + `evidence-drawer.mjs`):

- One drawer per page, rendered after the content it serves; its records ride in the page as JSON
  (`data-evidence-records`) and every trigger is a button with `data-evidence-open="<id>"` (the
  shared `.evidence-open` 44px "?" affordance). A figure the surface marks not published gets no
  record and no button — missing stays missing, in the drawer as on the page.
- Records are built ONLY from strings the surface already publishes (its figures, comparison
  sentences, method prose, citations) — the drawer gathers published evidence, it never derives,
  formats or invents a value. A field the surface did not publish is absent, never filled in.
- The drawer is a complementary `<aside>`, not a modal: fixed overlay, so the page behind never
  moves (CLS-safe by construction); focus goes to the claim title on open, Escape closes, focus
  returns to the invoking control; the id lives in `?evidence=<id>` (deep-linkable, shareable,
  restores on refresh without stealing focus; other params and the fragment are never touched);
  on mobile it is a full-height sheet with a visible Close control; an open drawer prints with
  the page. Motion is the §5 entrance (fade + settle, `--d-panel`, transform/opacity only).
- An island whose records exist only at runtime (the Review's personal layer: changes in the
  visitor's own names) registers them into the same drawer through the controller's exported
  `registerEvidenceRecords(root, records)` — validated by the same rules, merged without
  overwriting a record the page already carries; the island restores a deep link naming one of
  its own ids with `openEvidence(..., { focus: false })`, the drawer's own restore semantics.

**SmartMetricCard** (`packages/ui/src/components/SmartMetricCard.astro`) is the blueprint §13
metric card standing alongside SmartCard, not replacing it: label, figure (tabular, never
animated), the change as signed and worded text whose tone only picks a direction token, and a
foot that states the as-of and the source. With an `evidenceId`, its Explain button and source
button open the drawer; without one it renders no controls at all. First adoption: the Alpha
company dossier's decision layer (Score, RSI state, the day's move) and its eight-figure panel
each open the drawer with the page's own published evidence.

### 8.4 The personal layer — Tripwire's guardrails (blueprint Phase 2, 6 Dec 2026)

Tripwire carries a personal layer over the paper book: a visitor's **own limits** (capital
tracked, risk in one position, positions open at once, a day and a week loss stop, the rules
they follow), set on `/guardrails/start/`, judged on `/guardrails/` against the book's
published state, and reviewed on `/guardrails/review/` from the Record's own figures. The
framing is fixed: education/software only — every limit is the visitor's number, the book
being measured is the public paper book (never the visitor's money), and no surface advises
or recommends anything. The model is `sites/tripwire/src/lib/guardrails.ts` (pure: settings,
facts, deterministic evaluation in the playbook §12 shape, near = within a tenth of the
line); facts are built by `lib/guardrail-facts.ts` from the ledger through the book's own
modules, and a figure that cannot be measured from what is on file stays unmeasurable on
the card rather than estimated. Settings and breach records (acknowledge / 24-hour cool-off,
keyed to the trip's own date) live under two registered keys in INVENTORY.md
(`tripwire:guardrails:v1`, `tripwire:guardrails:breaches:v1`), saved only through the
verified-save helper. The board's status strip speaks the StateBoundary vocabulary
(§8.2); each card's state always carries a word beside its colour.

### 8.5 The Construct patterns — four borrowed shapes, rebuilt (6 Dec 2026)

AK adopted Tobia Donadon's Construct Design library as a pattern reference (reference only —
no account, no library code; the shortlist and surface mapping live in
`~/workspace/your_files/construct-design-reference-2026-12-06.md`). Four patterns are built
into the kit, each landing on its mapped home. The standing rule of the reference board
applies: the pattern is borrowed whole — its interaction and shape — and rebuilt in the
family's own code, tokens and words; a pattern never arrives as a foreign visual accent.

- **ForecastSlider** (`components/ForecastSlider.astro` + `forecast-path.mjs` +
  `forecast-slider-client.mjs`) — the "Forecast glass" shape: a slider walks a path the
  surface has already computed, and the readout at each stop is that path's own point (label,
  the surface's formatting of the figure, its note). The slider computes nothing and
  interpolates nothing; the first point is today and the surface names it so; a crossing the
  surface names is marked under the track at the crossing's own position, and a path that
  never crosses carries no mark. Fewer than two points is not a walk — the component renders
  the surface's empty sentence instead of a control with nowhere to go. The input's
  `aria-valuetext` carries each point, so the walk is readable without the track. First
  adoption: the Rulebook prototype's Freedom Planner, walking `freedom.ts`'s own path.
- **AllocDonut** (`components/AllocDonut.astro` + `alloc-donut.mjs` +
  `alloc-donut-client.mjs`) — the "Donut chart" / "Knead" pots shape: a whole split into its
  parts as stroke segments on one circle, each part selectable by tap, click or keyboard
  (arrows travel the ring, the list beside it is the same control's second face), and read in
  a sentence — the ring is never the only way to get the figures; every part also stands in
  the list with its amount and share in words. Shares and geometry come from the one module
  both the component and its client draw from. A part with no positive amount takes no arc;
  the surface names it in the note instead. First adoption: the Freedom Planner's month,
  split the way the plan itself splits it.
- **DeltaBars** (`components/DeltaBars.astro` + `delta-bars.mjs` +
  `delta-bars-client.mjs`) — the "Bar chart" shape: one published series under a range
  switch; each window is rendered at build time (bars + the period delta, the last point
  against the window's first, signed and worded), and the switch only chooses which rendered
  window stands — nothing is fetched or recomputed in the browser. A window the series
  cannot fill states itself unavailable in words on the widget; a shorter series is never
  stretched or padded to look like the range it does not hold. Bars are scaled between the
  window's own low and high and the foot says so; the printed figures are the measurement,
  and every point stands as text in the chart's accessible name. First adoption: Alpha's
  Board, over the barometer's published Nifty closes.
- **StackSummary** (`components/StackSummary.astro`) — the "Wallet widget" shape: a small
  set of counts that belong together, drawn as a fan of layers with one total line as the
  stack's base. Presentational: the surface renders the values it can honestly print, and
  its own script repaints the value/word/total slots when the figures live on the reader's
  device. A word stands beside every value — the stack never speaks in colour alone. First
  adoption: Tripwire's Guardrail Board header (limits set · open breaches · cool-offs
  running, over the visitor's own guardrail state — the personal layer of §8.4, no new keys).

All four reserve their geometry (§6), keep the 44px floor (§7), carry designed states (§8),
and add no animation beyond the §5 vocabulary — the donut's selection fade is the micro
duration, and the slider's readout never animates: a figure reached by dragging is read,
not watched.

### 8.6 The answer contract — cited answers or none (blueprint §11 + Phase 3, 6 Dec 2026)

Every AI-style answer on the three sites is an object of one contract or it is not shown. The
contract, its validator, its NL parser and its deterministic builder live in `@askakshay/data`
(`src/answer.ts`, `src/validate-answer.ts`, `src/parse-question.ts`, `src/build-answer.ts`) —
pure, tested, and shared, so a surface inherits the gate rather than reinventing it. There is
no model behind the contract and no network: answers are built deterministically from the
published data, on the reader's device, and the playbook's audit fields (`modelVersion`,
`promptVersion`) name that builder and its templates so an answer can be traced to the code
that produced it. Local-first is the contract's shape, not a setting: no keys, no calls,
nothing leaves the device, and no storage key is added by an answer surface.

- **The contract (v1).** An answer carries: the standfirst; a claims array — each claim the
  sentence, the evidence ids it stands on, and the exact published strings its figures rest
  on; the evidence itself, copied from the §8.3 registry (same ids, same strings); a coverage
  note; limitations stated on its face; next actions; the **as-of of the data it stands on**;
  a confidence; and the audit versions. A breaking change is a new contract version, never an
  edit in place.
- **The validator is the gate.** Before a surface renders an answer it runs `validateAnswer`
  against the registry and the data's own date, and renders only on a pass. It rejects, by
  named issue: an uncited claim (`citation-missing`), a citation the registry does not hold
  (`citation-unresolved`), evidence whose strings differ from the registry by a byte
  (`evidence-mismatch`), a figure the cited evidence does not carry — declared or merely
  printed (`figure-not-in-evidence`), an as-of older than the data's (`asof-stale`) or fresher
  (`asof-fresher-than-data`), and advice-shaped language (`policy-advice`). The proof cases
  live in `packages/data/test/answer-validator.test.ts`, each a mutation of one valid answer.
- **The policy guard.** Recommendation, imperative-to-trade, rating, target and forecast
  patterns bind all three sites; the paper book's own record (past tense, third person) is a
  fact and never trips it. Tripwire carries extra patterns — hedged second-person advice that
  passes on Alpha is refused there — because Tripwire is education/software only (§22 #4).
- **The parser.** A small deterministic grammar over the question shapes the playbook names —
  *why did X move*, *compare A and B*, *what changed in …* (with score/RSI aspects) — resolving
  companies against the published universe (exact symbol > exact name > unique prefix > unique
  containment; ties are ambiguity, never a guess). Anything else does not parse, and the surface
  falls back to its ordinary search behaviour, unchanged. Fixtures:
  `packages/data/test/parse-question.test.ts`.
- **The refusal is a designed state, not an error.** When the evidence is insufficient the
  surface renders the refusal shape: what it cannot answer, why, the named gaps, and the date
  of the data that was searched. A cause is never invented: the screen publishes that a price
  moved and the close it was measured on, and a why-move answer states the move, cites it, and
  carries the missing cause as its limitation.
- **First adoption:** Alpha's Review — "Ask the edition" (`alpha/src/islands/AskEdition.tsx`).
  It reads the same lite feed the Desk reads, builds over the edition's rows with the Review's
  own floors and method words, registers its records into the page's one Evidence Drawer
  (§8.3's runtime path), and validates every outcome — answer or refusal — before rendering.

## 9. Per-skill usage rules

| Skill | Reach for it when |
|---|---|
| `emil_design_eng` | Any motion decision: whether to animate, the curve, the duration, press feedback, popover origins. Its vetoes (keyboard surfaces, `scale(0)` entries, ungated hover) are contract here. |
| `fix_layout_shift` | Any change that loads late: fonts, feeds, embeds, images. Measure throttled, at both widths, before and after; fix the cause, never hide or fade the symptom. |
| `animation_performance` | Reviewing running motion: transform/opacity only, no `transition: all`, name the jank's cause before touching code. |
| `choreograph` | A genuine multi-element entrance (rare; §5 caps it). |
| `apple_design` | Touch and press behaviour, interruptibility, target sizes. Its spring physics are for native work; the web contract stays on the token curves (§10). |
| `mobile_native` | Target sizes, safe areas, small-screen layout checks. |
| `learn_taste` | A rule enters this file only from AK's expressed corrections — proposed first, then written. Nothing here is a model's preference dressed as the owner's. |
| `review_animations` / `improve_animations` / `remove_animations` | The periodic motion audit of a shipped surface. |
| `animation_vocabulary` | Naming motion in reports and reviews, precisely. |
| `break_ui` / `prototype` | Exploration only. A prototype is never shipped; the settled surface is rebuilt to this contract. |
| Taste Skill (external) | Pattern reference only — copy anti-slop and motion references. Its token-dealing mechanic is rejected (§10). |

## 10. Conflicts flagged (settled system kept unless noted)

1. **"One token file" vs two layers.** The build command says one token file; the family settled
   into a family file plus per-site re-bases during Wave 3. Kept as the two-layer contract in §1 —
   the command's intent (no per-page invention, one scale) is what binds.
2. **⌘K palette entrance — resolved (Wave A, 5 Dec 2026).** The shared palette CSS animated its
   entrance (180ms scale/fade); emil_design_eng's rule — adopted here as a clear defect — says it
   must not. Item 0p overrode it locally on Tripwire; Wave A executed the shared fix: the entrance
   animation is removed from `packages/ui`'s command-palette.css, the palette opens instantly on
   all three sites, and Tripwire's local override was retired as redundant.
3. **Easing curve.** emil_design_eng's recommended ease-out (`cubic-bezier(0.23, 1, 0.32, 1)`)
   differs slightly from the settled `--ease-out` (`cubic-bezier(0.16, 1, 0.3, 1)`). Both are
   exponential-out; the settled token stands (no defect shown).
4. **Springs.** apple_design defaults to critically-damped springs; the web system animates with
   CSS token curves. Kept — springs are noted for any future native surface.
5. **Taste Skill's random design tokens** conflict with §1 outright. Rejected; the skill is a
   pattern reference only (per the 5 Dec evaluation).
6. **Terminal (dark) theme.** Tripwire keeps its opt-in terminal theme as a reader's local choice;
   it re-points the same tokens and changes no rule in this file.

## 11. Icon system (5 Dec 2026)

One family of marks, decided 5 Dec 2026 (AK delegated; recommendation of the three-sites design
report). Masters live in `packages/ui/icons/`; each site's production set lives in its own
`public/` (Alpha's under `public/icons/`) and is generated from these geometries — never redrawn
per page or per surface.

- **Family master — AK Stem.** The A and K sharing one stem, white on `--ink`. The family's own
  mark: any family landing or shared chrome that carries a graphic mark uses this, and no other.
- **Alpha — Peak.** A climbing ink line with the accent dot on the summit, on white. Serves as
  Alpha's `icon.svg`, maskable variant, 192/512 PNGs and apple-touch-icon.
- **Tripwire — Pulse.** A taut ink wire breaking into one block-red alarm spike, on white. Same
  serving roles as Alpha, plus the white-on-transparent monochrome 512 (themed-icon slot).
- **Rulebook — Open Lock.** A white padlock with its shackle open, on `--ink` — LockedFree,
  literally. Same serving roles. The gold **Seal** (`packages/ui/icons/rulebook-seal.svg`) is
  reserved for edition/seal use only; it is not an app icon and appears nowhere by default.
- **Favicons — AK Blocks.** The solid print-weight AK (ink A, accent K). It is the tab favicon
  wherever a site's favicon is not simply its app icon rendered small; where a site already uses
  its app icon as its favicon (Tripwire, Rulebook), that pattern stands with the new mark.
- Geometry: one 64-unit grid, tile radius 14/64 (112/512 at production size), stroke weights
  shared across the per-site marks so the three app icons read as siblings on a home screen.
  Maskable variants are the full-bleed tile with the artwork at 0.8 in the safe zone. A mark
  change bumps Alpha's manifest icon version (`?v=`) so installed PWAs pick up the new art.
- **Tab-glyph tier** (header-stack pass, 5 Dec 2026): the mobile tab bar's glyphs are one family
  with the marks above, at UI scale — a single 24-unit grid, `fill: none`, stroke `currentColor`
  at 1.75 with round caps and joins, drawn once in `TabBar.astro`'s `PATHS` and nowhere else.
  Every tab carries a glyph from that set; a text-only tab or a glyph drawn in another stroke
  system is a defect. Alpha's five (Today, Explore, Workspace, Review, Pro — the working doors of
  the 6 Dec 2026 IA regroup; Method rides the header nav and the footer) all draw from it, as do
  Tripwire's and Rulebook's. The `pro` glyph (a cut gem) joined the set for Alpha's Pro door.

## 12. Site palettes (5 Dec 2026; accent system replaced 6 Dec 2026)

The owner directed three colour-coded palettes — one per site, tellable apart with the logos
covered — over the family's shared scales, type roles and token names. **On 6 Dec 2026 the
owner's ruling on the playbook register (C1) replaced the accent half of that direction: the
family now has ONE accent — the playbook's `#315EFB`, soft wash `#EEF2FF`, dark stop `#7B9CFF` —
and the sites are told apart by their grounds, inks and liveries instead.** State is the
playbook's info stop `#175CD3` and caution its `#B54708` on all three (C6); the gain/loss stops
are data and were never brand, so they stand untouched. A palette lives only in its site's token
file; this section is its definition of record. Print discipline survives on all three: gains are
`--pass` `#0B6B43`, losses `--block` `#A3221B`, always with a sign and a word; colour is never
the only carrier. Every text pair below is verified ≥ 4.5:1 on its ground; control borders ≥ 3:1.
The chart tokens (`--chart-line/-up/-down/-bench/-ma/-ma-2/-rsi/-vol`) are born in the family
file and re-pointed per site; the price line follows the suite accent on all three; candles are
the direction stops on all three — direction means the same thing everywhere; only the livery
changes.

**Alpha — the Broadsheet** (the flagship; white paper, indigo-black ink):

| Token | Value | Role |
|---|---|---|
| `--paper` / `--paper-2` | `#FFFFFF` / `#F6F7FB` | broadsheet white, recessed tint |
| `--ink` / `--ink-2` / `--ink-3` | `#0E1330` / `#3D4466` / `#5B6180` | indigo-black scale |
| `--accent` | `#315EFB` | the suite accent: links, actions, selection, focus |
| chart line / bench / ma / ma-2 / rsi / vol | `#315EFB` (via `--accent`) / `#8A90AA` / `#D97706` / `#5265AD` / `#6D4AC8` / `#C9D2F2` | accent price line, saffron + steel averages, violet RSI |
| `theme-color` | `#FFFFFF` | the paper itself |

**Tripwire — the Desk Statement** (Kite/Console × Groww: a trading desk that reads like a statement):

| Token | Value | Role |
|---|---|---|
| `--paper` / `--paper-2` | `#FFFFFF` / `#EEF2F5` | white, cool desk grey |
| `--ink` / `--ink-2` / `--ink-3` | `#141A22` / `#3E4A59` / `#54687E` | exchange charcoal scale |
| `--accent` | `#315EFB` | the suite accent |
| `--saffron` (data tint only) | `#00B386` | Groww green: meters and due chips, never text or action |
| `--night` band | `#0A1626` (ink `#FFFFFF`, 2 `#B9C8DC`, 3 `#8FA3BC`) | desk navy masthead; `--hue-n` `#7B9CFF` (the playbook dark accent) |
| chart line / bench / ma / ma-2 / rsi / vol | `#315EFB` (via `--accent`) / `#8496AB` / `#A86A00` / `#54687E` / `#7C4DBE` / `#BCD2F2` | accent price line, amber average, violet RSI |
| `theme-color` / manifest | `#0A1626` | the desk-navy band |

**Rulebook — the Ivory Ledger** (CRED × 1% Club: a members' ledger; gold rules):

| Token | Value | Role |
|---|---|---|
| `--paper` / `--paper-2` / `--surface-3` | `#FBF6EC` / `#FAF3E1` / `#EFE3C8` | ivory grounds (paper-2 lightened one step 6 Dec 2026 so accent text on the endpaper holds AA: 4.60:1) |
| `--ink` / `--ink-2` / `--ink-3` | `#2B2118` / `#57493A` / `#6E5F45` | warm ledger ink scale |
| `--line` / `--line-strong` | `#E3D5B8` / `#8A744A` | warm hairlines, control borders |
| `--hue` (accent) | `#315EFB` | the suite accent: links, actions, selection |
| `--rb-rule` | `#8A4B00` | the club gold, ruling colour only: seals, article numbers, rule lines |
| `--state` | `#175CD3` | the playbook info stop (the ledger teal survives only as the chart RSI stop) |
| chart line / bench / ma / ma-2 / rsi / vol | `#315EFB` (via `--hue`) / `#A08C5F` / `#B45309` / `#6E5F45` / `#0F5E52` / `#E3D0A0` | accent price line, bronze average, teal RSI |
| `theme-color` / manifest | `#FBF6EC` | the ivory itself |

Rulebook's radii are the family stops now (§3) and gold never carries a warning there — warnings
take the caution stop and words. Tripwire keeps Plex Mono for tickers, prices and timestamps.
All three sites set display and UI in Inter; Source Serif 4 is the editorial voice (§2).
A palette change is a token-file change plus this section, in the same commit, or it did not
happen.
