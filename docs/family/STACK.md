# The askakshay stack: libraries and what each fixes (1 Dec 2026)

The owner's shortlist of nine open-source projects, decided site by site against how the sites are built today. The rules for every session are in `.claude/skills/family-stack/SKILL.md`.

| Project | Decision | Site | Fixes (audits of 30 Nov) |
|---|---|---|---|
| Base UI (instead of Radix) | Adopt | Alpha, Tripwire (Rulebook has it) | One accessible tab, dialog and menu: focus kept, Escape closes, arrow keys move; Alpha's menu and dialog, Rulebook's tabs |
| shadcn/ui | Patterns | all | The anatomy of tabs, dialog, ⌘K and data table, rebuilt on our tokens (it ships Tailwind classes) |
| shadcn-admin | Reference | Alpha (ApexPro merge) | Layout of a workspace: sidebar, global search, desk |
| Tremor | Patterns | Tripwire Book, Alpha Desk, Rulebook | Stat tiles that state one figure, its unit and its as-of |
| TanStack Table | Adopt | Alpha screen and ledgers | The 20 to 24 column screener: column choice, sticky first column, sorting, virtual rows for 992 companies |
| Lightweight Charts | Adopt | Alpha company chart (Rulebook has it) | One price chart with proper scales, crosshair and the attribution TradingView requires |
| KLineChart | Not used | | One chart library per job |
| Apache ECharts | Not now | | Weight; the Heat lab and market field are already custom |
| OpenBB | Reference | Alpha (ApexPro merge) | Providers kept apart from views |

Order of work: Alpha (screen on TanStack Table, company chart on Lightweight Charts, menus and dialogs on Base UI), then Tripwire, then Rulebook. Each site's step ships as its own PR with its gates green.
