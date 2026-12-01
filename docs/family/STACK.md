# The askakshay stack: libraries and what each fixes (1 Dec 2026)

The owner's shortlist of nine open-source projects, decided site by site against how the sites are built today. The rules for every session are in `.claude/skills/family-stack/SKILL.md`.

| Project | Decision | Site | Fixes (audits of 30 Nov) |
|---|---|---|---|
| Base UI (instead of Radix) | Adopt | Alpha, Tripwire (Rulebook has it) | One accessible tab, dialog and menu: focus kept, Escape closes, arrow keys move; Alpha's menu and dialog, Rulebook's tabs |
| shadcn/ui | Patterns | all | The anatomy of tabs, dialog, ⌘K and data table, rebuilt on our tokens (it ships Tailwind classes) |
| shadcn-admin | Reference | Alpha (ApexPro merge) | Layout of a workspace: sidebar, global search, desk |
| Tremor | Patterns | Tripwire Book, Alpha Desk, Rulebook | Stat tiles that state one figure, its unit and its as-of |
| TanStack Table | Measured, not adopted | Alpha screen | Alpha's table already has column choice, a sticky first column, sorting, an edge hint and paging; revisit only for thousands of rows at once |
| Lightweight Charts | Kept on Rulebook; not added to Alpha | Rulebook | Alpha's company page is 209 kB gz against a 206 kB baseline and the library adds about 45 kB; revisit only for indicators, lazy-loaded |
| KLineChart | Not used | | One chart library per job |
| Apache ECharts | Not now | | Weight; the Heat lab and market field are already custom |
| OpenBB | Reference | Alpha (ApexPro merge) | Providers kept apart from views |

Order of work: Alpha (the magazine home), then Tripwire (rule board, Book, and a corporate-action adjustment module that later becomes a PyPI package), then Rulebook. Libraries come in only where a rebuilt component has a measured need. Each site's step ships as its own PR with its gates green.
