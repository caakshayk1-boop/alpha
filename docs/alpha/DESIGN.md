# Alpha design law v5 (30 Nov 2026)

The rules for alpha.askakshay.com. Written with the awwwards skill (`.claude/skills/awwwards/`: concept first, tokens before
markup, one signature moment, usability as a design constraint), tightened with unslop (`.claude/skills/unslop/`: one quiet
neutral ramp, weights 400 to 600, counts as quiet text, no decoration standing in for an idea) and impeccable
(`.claude/skills/impeccable/`: Alpha is an Operate and Read surface, so ambition shows as precision and restraint) and checked against the 30 Nov audit (what was really broken,
measured in a browser). Rulebook, Tripwire and ApexPro keep the shared base in `docs/family/DESIGN.md` until their own pass.
Where this file and an older Alpha rule disagree, this file wins. The previous version of this file (v4 tokens, the sand and
violet proposal) is in git history.

Implemented in `src/app/design.css` (the last stylesheet) unless a rule names another file.

## 0. Concept

**Alpha is the daily paper of the Indian market and the front door of the askakshay desk: one sheet of evidence you read top to
bottom, where every number says where it came from, and one step from the three tools that own the rest.** Register: editorial and precise. Not a trading terminal, not a marketing site. The look comes from type, rules and
real data, never from decoration (no glows, gradients behind data, stock imagery or invented figures).

## 1. Scoring we design against

From the skill: Design 40, Usability 30, Creativity 20, Content 10. For a research tool, usability is the floor, not a phase:
a page that hides its own content, a menu that opens invisibly or a label cut by its container fails before taste is judged.

## 2. Colour: roles, not a palette

| Role | Token | Rule |
|---|---|---|
| Page | `--bg` | Cool paper (oklch 97.4% 0.004 95). Big fields of one colour. |
| Surface | `--panel`, `--panel-2`, `--panel-3` | Cards, inputs, chip and segmented tracks, hover. |
| Ink 1 | `--text` | Headings, primary text, the active tab, the selected pill. |
| Ink 2 | `--muted` | Secondary text and inactive tabs. About 9:1 on the page. |
| Ink 3 | `--dim` | Captions and stamps only. About 7:1. Nothing is lighter. |
| Selected | `--sel-bg` / `--sel-fg` | Ink pill with white text: segmented controls, preset chips, active counts. |
| Brand | `--accent` | Lime, the family brand: brand mark, focus of attention, the primary action. Never gain, rank or quality. |
| Market | `--up`, `--down` | Always with a sign and a number; blue/orange in the colour-blind setting. |
| Caution | `--warn` | Estimated or missing data only. Errors use words and an icon, never amber alone. |

Rules: every text token passes 4.5:1 in every theme and mode (`scripts/contrast.mjs`, CI). No raw colour in components
(`scripts/design-lint.mjs` ratchet). Dark mode is re-tuned, never inverted. Two radii: `--r-s` 8px (controls, chips),
`--r-l` 14px (dialogs, sheets); cards on the paper have none (they are ruled stories, `frontpage.css`).

## 3. Type: roles, not sizes

Two families: **Instrument Serif** (display) and **Inter Tight** (everything read or clicked). Numbers always in Inter Tight
with tabular figures (`.num`).

| Role | Use |
|---|---|
| Lead (serif) | Today's market read and its section heads only (`main:has(.fp)`). The serif is the paper's voice, not a UI style. |
| Page title (sans, 600; nothing heavier anywhere) | One sentence in **one colour and one weight**. A sub-line goes below as the lede, never as a grey half of the title. |
| Section head (sans, 600) | `.sec-title`, 22 to 28px. |
| Card head (sans, 600) | `.card-h h2/h3`, 19px. Counts beside a heading or a tab are quiet text, never a pill. |
| Body | 15 to 16px, 1.55 line height, 65ch measure, `text-wrap: pretty`. |
| Caption | 12 to 13px, ink 3. |

At most three levels of emphasis in one view. Hierarchy changes two channels at once (size and weight, or size and ink).

## 4. Components: one of each

1. **Tabs** (page sections: Desk, Company, Signals, Compare, the `Tabs` component). A 2px track under all tabs; the active tab
   is ink 1 with a 3px ink bar on the track; inactive tabs are ink 2 at weight 600, so they read as tabs at rest. 44px tall.
   Arrow keys move between tabs. On phones the row scrolls with a fade at the edge and the selected tab kept in view.
2. **Segmented control** (2 to 5 exclusive options: Table/Cards, Size/Group, chart range, periods, Settings). A pill track; the
   selected option is the ink pill. No other variant (the white-pill-with-shadow and beige-pill versions are gone).
3. **Chips** (presets, filters). Unselected: surface with a visible border and ink 2 text. Selected: the ink pill.
4. **Dialogs, menus, sheets**: the ⌘K palette is the reference. Fixed to the viewport, backdrop, Escape closes, focus returns
   to the trigger, the close button is always inside the viewport, the body scrolls inside. A control that opens something
   must show it at every width where the control is visible.

**Nothing is cut by its own container.** A label that does not fit wraps, is shortened on purpose, or moves into a "More" menu.

## 5. Layout

- One twelve-column grid, 1280px content width, a fluid gutter (`frontpage.css`). Asymmetry on purpose: the lead takes eight
  columns, the desk four.
- Desktop (above 1080px): the top bar with grouped menus. Up to 1080px: the four-item bottom bar (Today, Discover, Research,
  Desk) plus the "Every page" sheet. The page always reserves room for the bar, the footer included.
- A left rail was considered (audit §6) and rejected for now: it takes about 240px from the tables, which are the product.
  Revisit with Discover's three-step flow.
- Section rhythm on one spacing scale (`--sp-*`); related things closer than unrelated ones.

## 6. Motion

Motion explains a change; it never decorates a number.

- **Default: As the device** (since 30 Nov 2026, replacing Off). A device set to reduce motion gets none; the Settings choice
  Off still removes every animation, and a reader's stored choice always wins.
- State changes (hover, tab, segmented pill, dialog) take 160ms with one ease-out curve (`--d-state`, `--e-out`). Transform and
  opacity only.
- Content above the fold is visible at first paint. Reveals run once, never on the way back up, never on legal text.
- **The one signature moment (built 30 Nov):** the Market barometer on Today. On the first visit of a session the dots fill to
  the day's reading and the figure rolls into place digit by digit like an odometer (`RollNum`, transform only, 900ms, one
  ease-out). Under reduced motion or Off the gauge and figure are simply drawn at their value. Everything else stays quiet so
  this reads.

## 7. Content

Real data only. Missing stays missing ("not published", "not reached"). Every data block carries what it describes and when it
was refreshed. Educational copy, never buy or sell calls or return claims (`scripts/design-lint.mjs` forbidden words).
Singular and plural agree ("1 group leading").

## 8. Checks before shipping

`npm test`, `npm run typecheck`, `npm run lint:design`, `npm run build`, `node scripts/budget.mjs`, `node scripts/contrast.mjs`,
`node scripts/a11y.mjs`, the visual baselines. Plus the audit's browser checks, at 1280x720, 1024x768 and 390x844:
1. Scroll each page to the end: the last line is fully visible above the bottom bar.
2. Open every header control: something visible appears; Escape closes it; focus returns.
3. Open Settings from the top and from far down a page: its close button is inside the viewport.
4. No tab, pill or label is cut at rest.

## 9. What the 30 Nov audit got wrong (so it is not acted on)

Measured in Chromium on 30 Nov: at 1341px the bottom bar is hidden and the presets fit, so the audit's browser was narrower
than 1080 CSS px. The page bugs it saw are real at 861 to 1080px and are fixed. Discover has six presets plus "More presets"
(not twelve) and already shows active filters as removable chips. "11of27shown" and "probability.live" are text-extraction
artefacts, not missing spaces (the second did have a lowercase "live", now "Live").

## 10. Roadmap (waves; each ships with its checks)

1. **Done (30 Nov):** the bugs (bottom bar over the footer, invisible menu, Settings above the viewport, plural), this law,
   one tab, one segmented control, page titles, the serif scoped to Today, presets that wrap, motion default.
2. **Done (30 Nov):** Discover as three numbered steps (describe, narrow, read); a results line with the medians of ROCE,
   debt/equity and P/E across the matches (and how many report each); "N more columns →" beside the table while columns sit
   past its edge, with a fading edge; Columns in six groups; Table/Cards as the segmented control. Already there before this
   wave: the frozen company column, active filters as removable chips, Save this screen, CSV, and the zero-result line that
   names the filter to drop and what it would leave.
3. **Done (30 Nov):** Alpha is the hub. IPOs, Signals and Paper trades left (owner's call): `/ipo/` redirects to Markets,
   `/engines/` to Tripwire (rule triggers), `/trades/` to Rulebook (the paper ledger); the company page's Signals tab, Today's
   signal cards, Discover's signal filter and marks and the paper-setup line in the evidence digest went with them. The ideas
   ranking still counts an open engine setup as one minor input (methodology, unchanged). Today carries the hub band, "One desk,
   three tools": what each tool is for, when to go there, its own data date and one way in. The signature moment; Heat lab's
   seven labelled steps in the tiles' own colours. Still to do: one ticker truncation rule on the Heat lab tiles.
4. Skeletons that match the final layout; empty states that explain and offer the next step (Calendar, IPOs, zero results);
   "Save this screen" to the Desk with its match count.
5. Rulebook, Tripwire and ApexPro on the same law.
