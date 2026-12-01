# The family blueprint (approved 1 Dec 2026)

The owner approved the blueprint on 1 Dec 2026 ("approved deploy all now"). It is the reference for Alpha, Tripwire and Rulebook.
- Design canvas, ten boards drawn with live data: https://claude.ai/artifact/UqDk6qY834cQuZg2H3kBxS
- Design system "askakshay Family": https://claude.ai/artifact/CaCmhURH97w3a5LEJS4iMo

Both are private to the owner's account. This file is the version in the repo.

## The pages

| Site | Page | What it does |
|---|---|---|
| Alpha | Today | A night cover inset in the page margins: the live ticker, the day's result as the headline, one search, and how the companies closed. Then what moved (sector medians, the largest risers and fallers), every company as one dot, the Nifty read plainly, the family's desk tiles, and your desk. |
| Alpha | Markets | Index tiles with 20-session lines and 52-week ranges; sector indices sorted by the day; the world, commodities and the rupee. |
| Alpha | Screen | Sector and size filters, presets with their rules written out, a dense sortable table. |
| Alpha | Company | The price with a plain-English reading of the trend, price changes, eight figures, the score's four parts, and the company in the family. |
| Tripwire | Today | A night cover: how many rules fired at the close, and the funnel from the eligible companies. The rule board has one column per rule, with rank, reference, stop and distance to the stop. Below it, the three models that agreed. |
| Tripwire | Book | Where every entry stands, how the closed ones closed, and the ledger with R. Repeats of one name are grouped. |
| Rulebook | Home | A night cover with the paper book's state, the two ways to practise (the Gate, the Plan), questions to start from, and sectors over the month. |
| Rulebook | Practice | The Gate: the checklist, the size it allows, and your rules. |

## The system

- **Colour:**
  - The ground is cool paper (#F6F7F9), with white panels and hairlines. Borders are used over shadows.
  - Night (#0B1324) is for covers and desk tiles.
  - Saffron is the one action colour.
  - Up and down appear only with a sign.
  - Each site has its own hue: Alpha saffron, Tripwire #0E7FA3, Rulebook #4F5BD5.
- **Type:** IBM Plex Sans Condensed 700 for display. IBM Plex Sans for text. IBM Plex Mono only for figures in tables.
- **Motion:** four moments, and nothing else.
  - The cover's lines rise once a session.
  - Live prices glow on change (26% tint, 10px blur, 600 ms).
  - A chapter's rule draws as it scrolls in.
  - A saffron line runs across the top on a page change.
  - The beams drift behind the cover. Reduced motion and Motion off remove all of it.
- **Copy:** the headlines are the day's facts. Every figure has a source and a date. Missing figures stay missing. Nothing is a call.

### What each reference lends

These are cues only. No asset, typeface or brand colour is copied.

| Reference | Cue taken |
|---|---|
| Groww | The ticker over the cover |
| NeoXam | The framed night band and the dark tiles |
| Investtech | The plain-English chart reading |
| CRED | The rising lines and near-square corners |
| Bloomberg | Dense, aligned widgets |
| 1% Club | The inset cover and one dark action |

## Sitemap proposals (approved with the blueprint; each lands in its own change, with redirects)

- **Alpha:**
  - Sector map and Rotation fold into Markets.
  - Reads folds into Research.
  - ApexPro joins Desk under its existing rules.
- **Tripwire:**
  - Paper folds into Book.
  - Company and Compare open in Alpha.
  - Help, Info and Changelog become one page.
  - Glass is retired with a redirect.
- **Rulebook:** `/calls` becomes `/entries`, and `/call/[slug]` becomes `/entry/[slug]`.

## Release order

1. Alpha Today.
2. Tripwire Today and Book.
3. Rulebook Home and the Gate.
4. The remaining Alpha pages (Markets, Screen, Company).
5. The sitemap changes.
