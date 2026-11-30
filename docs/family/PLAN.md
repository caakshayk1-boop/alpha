# The askakshay family: one hub, one job per tool (plan, 30 Nov 2026)

Decided by the owner on 30 Nov 2026:
- **Alpha is the hub**: the one place to go, holding the best of every tool. It owns the screener and the company page.
- **ApexPro merges into Alpha.** Its useful features move to Alpha; apexpro.askakshay.com redirects only after its readers
  can carry their saved desk across (below).
- **Rulebook and Tripwire keep one job each** and drop their duplicate screener and company pages, linking to Alpha's instead.
- **A reader's notes live in Alpha's My Desk.** Tripwire links to it.

## Why

All four sites cover the same ~992 NSE companies from the same close. Alpha, Rulebook and Tripwire each had a screener and
company pages; Tripwire republished the screen and company data; ApexPro read everything from Alpha. Each copy drifted on its
own: three holiday lists, two market-hours functions, ApexPro fallbacks past their exit condition. One job per site and one data
spine remove the cause, not the symptoms.

## Jobs

| Site | Its one job | Keeps |
|---|---|---|
| Alpha | What happened, what is worth reading, where to go next | Market read, screen, the company page, My Desk, Compare, Markets, Heat lab, Rotation; a live summary from each tool |
| Rulebook | Practise investing with written rules | The Gate, the Plan, paper practice, calls with exits, the ledger, editions |
| Tripwire | Tell me when a rule fires on a company | Rule triggers, evidence for and against, alerts on followed names |

## The hub contract

Each tool publishes `/data/hub.json`:

```json
{ "schema": "askakshay-hub/1", "tool": "tripwire", "asOf": "2026-11-27", "headline": "3 rules fired at the 27 Nov close",
  "items": [{ "sym": "TCS", "text": "52-week-high rule fired", "asOf": "2026-11-27", "href": "https://tripwire.askakshay.com/…" }],
  "bySym": { "TCS": [{ "text": "In the quality screen", "href": "…" }] } }
```

At most five `items` (the day's headline list) and a `bySym` index (what this tool says about one company). Missing data stays
missing: a tool with nothing to say publishes an empty list and a headline that says so. Alpha reads all of them through one
Worker endpoint (`/api/hub`, cached five minutes) and shows:
- **Today, "From the tools":** each tool's headline and items, with dates, and "not reached" when a tool does not answer.
- **Every company page, "In the tools":** what Rulebook and Tripwire say about this company, each line linking to the tool.

## ApexPro into Alpha, without losing anyone's desk

ApexPro keeps its desk in each reader's browser (`apexpro:desk`, `apexpro:trail` and the other `apexpro:*` keys), which Alpha
cannot read from its own address. Order:
1. Alpha's My Desk import accepts ApexPro's export file (schema `apexpro…`): followed companies, notes, review snapshots and
   conditions map onto Alpha's own keys; nothing is overwritten without asking.
2. ApexPro shows one line on every page: it is moving into Alpha, with Export your desk and a link to Alpha's import.
3. ApexPro's best features rebuilt in Alpha: the Evidence Time Machine (scrub a company's chart and see every measure as of
   that day), the one-page Evidence Brief (print), the Compare duel.
4. Only then, and not before a notice period the owner sets, apexpro.askakshay.com redirects to Alpha (company pages to the
   matching Alpha company page).

## Order of work (one PR per step, each with its checks and a live check before the next)

1. Alpha: `/api/hub`, the Today panel and the company-page strip (reading the tools' existing files until `hub.json` exists).
2. Tripwire: publish `hub.json`; read the screen and company data from Alpha instead of republishing it; company and screener
   views link to Alpha; the thesis form links to Alpha's My Desk; design pass.
3. Rulebook: publish `hub.json`; screener and stock pages link to Alpha; design pass.
4. ApexPro: steps 1 to 4 above.
5. A daily check across the family: key pages answer, every `hub.json` is valid and current.

Every design pass uses the installed skills: impeccable (critique, audit, polish), unslop (the nine passes), awwwards (concept,
one signature moment), with each site's checks and a browser pass at 1440, 1024, 768 and 390px.
