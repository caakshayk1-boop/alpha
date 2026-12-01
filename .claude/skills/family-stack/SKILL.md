---
name: family-stack
description: Which libraries and design skills to use on the askakshay sites (Alpha, Tripwire, Rulebook, ApexPro) and which are ruled out. Use before adding a dependency, building a tab, dialog, menu, table or chart, or redesigning a page on any of the four sites.
---

# The askakshay family stack

Decided 1 Dec 2026 for the owner. The full reasoning and the audit fixes each choice serves are in `docs/family/STACK.md`.

## Before adding anything
- A library is added to a site only when a component that needs it is being rebuilt AND it solves a measured problem (budget, bug, missing behaviour), never "for later" and never to replace working code.
- Every site keeps its own CSS tokens (`configs/terminal.json`, held by `tests/familyline.test.ts`). Nothing that brings a second styling system (Tailwind class components) is copied in as code.
- Budgets hold: Alpha `/` about 188 kB gz (`npm run budget`), Tripwire `npm run tripwire:budget`. A library that breaks a budget is lazy-loaded on its page or not used.
- ApexPro: vanilla ES modules only, no frameworks or CDN scripts (AGENTS.md). It is merging into Alpha; build new things in Alpha.

## Use
| Job | Library | Where |
|---|---|---|
| Tabs, dialogs, menus, popovers, tooltips (focus, Escape, keyboard) | **Base UI** (`@base-ui/react`, from the Radix team) | Alpha, Tripwire; Rulebook already has it. One primitives library family-wide, not Radix as well. |
| Price charts on Rulebook | **TradingView Lightweight Charts** (already there) | Keep TradingView's attribution on the page |

## Measured and not adopted (1 Dec 2026), until a concrete need appears
- **TanStack Table** in Alpha's screen: the table already sorts, keeps the company column and header sticky, lets the reader choose
  columns, says how many sit past the edge, expands rows on a phone and pages 60 at a time. Adopt it only if a table must hold
  thousands of rows at once (then with virtual rows), not to replace working code.
- **Lightweight Charts** on Alpha's company page: the page is 209 kB gz against a 206 kB baseline (`npm run budget`, 10% allowance);
  the library adds about 45 kB. Adopt it only if company pages need indicators the custom chart cannot draw, and lazy-load it.
| Motion choreography | **GSAP** (already in Alpha and Rulebook) and CSS | Respect reduced motion and each site's Motion setting |

## Use as patterns only (read, do not install)
- **shadcn/ui**: component anatomy for tabs, dialog, command palette (⌘K), data table. Rebuild on Base UI + our tokens.
- **Tremor**: KPI tiles and stat blocks (book snapshots, desk counts).
- **shadcn-admin**: app layout, sidebar, global search.
- **OpenBB**: how a research platform separates data providers from views (ApexPro into Alpha).

## Ruled out for now
- **Radix Primitives** alongside Base UI (two focus systems). **KLineChart** alongside Lightweight Charts (one chart library per job).
- **Apache ECharts**: too heavy for Alpha's budget; the Heat lab and market field are custom. Revisit only lazy-loaded on one page.

## Design skills to run (all in `.claude/skills/`)
1. `impeccable` audit, then polish, on each page you change; `unslop` if a screen looks generated.
2. `frontend-design` and `awwwards` for direction and signature moments; `taste-skill` for marketing pages.
3. Motion: `emil-animate`, `emil-choreograph`, `emil-review-animations`, `emil-animation-performance`.
4. Before shipping: `vercel-web-design-guidelines` (accessibility and UX checklist), `vercel-react-best-practices` (React and Next), `vercel-react-view-transitions` (page transitions).
