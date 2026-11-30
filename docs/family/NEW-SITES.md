# The three new sites: design plan (30 Nov 2026)

The owner's brief: three new sites (Alpha, Rulebook, Tripwire; ApexPro merges into Alpha), each with one job, every page
redesigned before a site ships, real motion, a dark trading terminal ("dense, calm, precise"), a new family colour instead of lime.
Written with the installed skills: frontend-design (plan, review against the brief, build, critique), impeccable (Operate and
Read surfaces: precision and restraint), unslop (one bright element, quiet chrome), awwwards (one signature moment per site),
Emil Kowalski's design-engineering and choreography skills (what moves, in what order, how fast), Vercel's web interface
guidelines and view transitions.

## 1. Tokens (one family, `configs/terminal.json`)

| Name | Hex | Job |
|---|---|---|
| Night | `#0A0B0D` | the page |
| Panel / Raised | `#111317` / `#171A1F` | surfaces; depth by steps and hairlines, never shadows |
| Rule / Rule strong | `#23272D` / `#30353C` | hairlines |
| Ink / Ink 2 / Ink 3 | `#E8EAED` / `#AEB4BD` / `#8A919B` | text, three levels only |
| **Saffron** | `#F4B942` | the family colour: brand, focus, selection, the one primary action. From the brass boards of Indian exchanges. Dark ink `#1A1205` on it (9.8:1) |
| Up / Down | `#3DDC97` / `#FF7A7A` | data direction only, always with a sign and an arrow |
| Signal cyan | `#6BCFEA` | data state (stale, estimated, partial), always with the word |

Review against the brief: lime on near-black is a known generated default (frontend-design calibration list, trait 2); saffron is
not, it comes from the subject (Indian markets), and it frees amber from double duty. Kept from the brief: dark, one accent,
semantic green and red for direction only.

## 2. Type

**IBM Plex Sans** for words, **IBM Plex Mono** for figures, both with tabular numerals and the rupee sign. Plex was drawn for
technical documentation and terminals, has real character at 12 to 14px, and is not the Inter-family default every generated
dashboard reaches for (Inter and Inter Tight are retired). Scale 11, 12, 13, 14, 16, 20, 24, 32; weights 400, 500, 600.
Sentence case; no tracked capitals; no eyebrow above every heading; no "→" on every link.

## 3. Shell (all three sites)

```
┌──────┬──────────────────────────────────────────────────────────────────────┐
│ ▣    │ Today · Fri 27 Nov close           NSE closed · opens 09:15   ⌘K  ⚙  │  context bar: where, as of, market, actions
│ ──── ├──────────────────────────────────────────────────────────────────────┤
│ Today│                                                                      │
│ ...  │   the page                                                           │
│ ──── │                                                                      │
│ Alpha│                                                                      │
│ Rule │                                                                      │  family switcher lives at the rail's foot,
│ Trip │                                                                      │  one line each, the current site marked
└──────┴──────────────────────────────────────────────────────────────────────┘
```
Left rail from 1024px (icons and labels, 216px; collapsible to 56px), the bottom bar on phones with room reserved, the ⌘K palette on
every page, the context bar carrying one as-of line per page (the audits' first complaint on all three sites).

## 4. The sites

**Alpha, the hub: "what happened, and where to look".** Today is a market board: the indices across the top as one band, the
day's read beside your names, the tools' latest in one strip, then the screen. Signature moment: on the first load of a session
the board's figures roll into place like a split-flap board, left to right, 600ms, once. Pages: Today, Screen, Company, Compare,
Markets, Heat lab, Rotation, Brief, Research, Desk, About and the rest, all on the shell.

**Rulebook, the ledger: "practise with written rules".** Home is the book: equity line and the paper entries table as the hero,
the rules beside them, then the record. Signature moment: a newly recorded entry inks in on its row (a saffron underline that
draws from left to right, 400ms) the first time a reader sees it. Pages: Today, Paper entries (open, screens, record), entry
page, Practice, Gate, Plan, Method, Editions, Status, About.

**Tripwire, the alarm: "which rules fired at the last close".** Home is the rule board: the ten rules as a grid of tripwires,
each with its count, the fired ones lit, the evidence for and against one click away. Signature moment: on load the trip line
sweeps across the board once and lights the rules that fired (500ms). Pages: Today, Research, Company (Tripwire's view links to
Alpha's company page for the record), Book, Glass Book, Edition, Sit-out, Gate, Markets, News, Info, Settings.

## 5. Motion (all three)

Per Emil's framework: keyboard and palette actions never animate; hover and press 120ms; panels, sheets and dialogs 180ms from
their trigger; page changes a 160ms cross-fade with the View Transitions API, the shared header staying put; one signature
moment per site, once per session; numbers tween only when they change; a pulse only on data that is live. Transform and
opacity only. Reduced motion and each site's Off setting remove all of it.

## 6. Order and shipping

The owner chose every page redesigned before a site ships. Order: the shared shell and tokens, then Tripwire (the owner's master
prompt starts there), then Alpha, then Rulebook. Each site ships as one PR with its own checks, the browser suites, the visual
baselines, a critique pass (impeccable, Vercel's guidelines) and screenshots at 1440, 1024, 768 and 390px.
