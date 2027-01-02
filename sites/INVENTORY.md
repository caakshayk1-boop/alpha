# Inventory — data sources, timestamps and browser storage

The family's one inventory of where every figure comes from, where its date is shown, and what each site
keeps in a visitor's browser. Written for Blueprint Phase 0 (playbook §1 H-03/H-05, §14 P1-04/P1-05) on
5 Dec 2026. Keep it current: a new feed, endpoint or storage key is not done until it has a row here.

**Storage rule (P0-5):** a surface may say "saved" only when the write was read back and matched. All
user-data saves go through the shared helper `@askakshay/ui/storage` (`packages/ui/src/storage.mjs`):
`storageAvailable` (write-test probe), `saveVerified` (write + read-back), `verifyStored`, `readStored`.
No key in this inventory may be renamed or migrated — everything a visitor already saved must keep working.

---

## A. Data sources

### Shared (all three sites)

| Source | Origin | Cadence | Notes |
| --- | --- | --- | --- |
| Family Worker APIs (`/api/quotes`, `/api/px`, `/api/chart`, `/api/chart?span=2y\|max` full daily history, `/api/intraday`, `/api/ticker`, `/api/market-ticker`, `/api/family`, `/api/hub`, `/api/feed-date`, `/api/explain`, `/api/waitlist`) | This repo's `worker/` (Cloudflare), upstream Yahoo Finance + NSE | Live at request time; quotes cached ~5 min in the Worker | One Worker serves the family; each site calls the endpoints it needs (see per-site rows). `/api/feed-date` is the generation probe: pages baked at build time compare their feed's date against it (`packages/ui` generation modules). |

### Alpha (alpha.askakshay.com)

Build-time feeds are read once per build by `@askakshay/data` (`packages/data/src/feeds.ts`) from the
upstream engines' published files; the site rebuilds when the data repository publishes (nightly, after
the close). A feed that cannot be read is null and its page says so.

| Feed / file | Origin | Cadence | Freshness surface(s) |
| --- | --- | --- | --- |
| `screen.json` | trading-dashboard repo `docs/` (GitHub raw) | Nightly | The screen's `as_of` drives nearly every page's date line, the FreshnessPill (live/fresh/stale/degraded), `/status`, and the derived endpoints below |
| `screen-detail.json` | trading-dashboard repo `docs/` | Nightly | Company pages' statement history; dates shown per statement year |
| `pulse.json`, `regime.json`, `barometer.json` | trading-dashboard repo `docs/` | Nightly | Home/Brief market panels, each with its own as-of |
| `ipo.json` | trading-dashboard repo `docs/` | Nightly | IPO pages |
| `news.json` | trading-dashboard repo `docs/` | Nightly | News desk; article dates are the feed's own |
| `funds.json` | trading-dashboard repo `docs/` | Nightly | Funds pages, NAV dates from the feed |
| `weekly_reads.json` | trading-dashboard repo `docs/` | Weekly | Reads/spotlight pages |
| `seasonality.json` | trading-dashboard repo `docs/` | Nightly | Seasonality tools |
| `swot.json` | trading-dashboard repo `docs/` | Nightly | Company pages' strengths/risks |
| `data-health.json` | trading-dashboard repo `docs/` | Nightly | `/status` page's per-feed health |
| `institutional.json` | signal repo `public/` (GitHub raw) | Nightly | Institutional flows pages |
| `signals.json`, `rotation.json`, `engines.json`, `signal_brief.json`, `v1/` hub manifest, `c/<SYM>.json` company snapshots | This repo's `public/`, written by the nightly jobs; `c/` shards are produced by `scripts/shard.mjs` in Alpha's postbuild | Nightly | Rotation and signals pages carry their files' dates; the Worker's snapshot fallback reads `/c/<SYM>.json` |
| Tripwire public ledger (`https://tripwire.askakshay.com/api/ledger`) | Tripwire (Worker over the nightly ledger) | Nightly | Alpha's "Tripwire night" line, dated by the ledger's last day |
| Rulebook hub (`https://lockedfree.askakshay.com/data/hub.json`) | Rulebook build (see below) | Daily | Alpha's family line uses Rulebook's own `asOf`, never Alpha's build date |
| Own endpoints `/data/screen.json`, `/data/screen-lite.json`, `/data/compare.json`, `/data/sky.json`, `/data/summary.json`, `/field.json`, `/universe.json` | Derived at build from the screen feed (`src/pages/data/`, `src/pages/*.json.ts`) | Per build | Carry the screen's `as_of`; read at runtime by the Desk, Screener, Compare, Sky and field islands |
| `/data/fiidii.json` | Proxied by the Worker from Tripwire's `/api/fiidii` (archive: `apps/tripwire/ledger/fiidii.json`) | Daily | Flows pages, rows dated by the archive |
| Runtime Worker calls (`/api/chart`, `/api/quotes`, `/api/ticker`, `/api/tick`, `/api/market-ticker`) | Family Worker | Live / ~5 min cache | Quote stamps (`quoteStamp`, session phase) beside every live figure |

### Tripwire (tripwire.askakshay.com)

| Feed / file | Origin | Cadence | Freshness surface(s) |
| --- | --- | --- | --- |
| `ledger/ledger.json` + `ledger/corrections.json` | `apps/tripwire` nightly ledger job | Nightly | Every book/record figure; pages date themselves by the ledger's last day. Read at build via `src/lib/load.ts` through Tripwire's own modules — never re-derived |
| `public/signals.json` (swing feed) | This repo's `public/`, nightly job | Nightly | The market gate and its history; `data_through` dates the gate |
| `public/universe.json` | Engines job | Nightly | Screen dates (`as_of`, `built_at`) behind the status facts |
| `research/results/engines_backtest.json` | `apps/tripwire/research` | Per study run | Back-test pages, dated by the study |
| `apps/tripwire/dist/data/*` (`screen.json`, `status.json`, `freshness.json`, `c/<SYM>.json`, research files) | `apps/tripwire/build.mjs`, copied into the site by its postbuild | Nightly | `/data/freshness.json` (`tripwire-freshness/1`: screen, companies, signals — each with its own as-of) and `/data/status.json` feed the `/status` page and other services |
| Own runtime reads: `/data/screen.json` | Above | Nightly | The Desk checks watch rules against its dated closes |
| Runtime Worker calls (`/api/gate`, `/api/ledger`, `/api/bars`) | Family Worker | Live / nightly ledger | Gate page's live state; book charts' bars |

### Rulebook (lockedfree.askakshay.com)

Data lives in `apps/lockedfree` and is read at build through its modules (`@rb/*`, `@rbledger/*` aliases).

| Feed / file | Origin | Cadence | Freshness surface(s) |
| --- | --- | --- | --- |
| Daily feed (prices, scores, screen results) | `apps/lockedfree` feed job | Daily | `/status` "Daily feed" row; every page reads it |
| Paper ledger (`ledger/ledger.json`, `ledger/snapshots/<date>.json`, `ledger/archive/v1-2026-11-17/`) | `apps/lockedfree` ledger job | Daily | `/status` "Paper ledger" row; record/calls pages date from the ledger |
| Daily edition | `apps/lockedfree` editions | Daily, written once | Edition pages carry their own date |
| Weekly screens (the four screens' runs) | `apps/lockedfree` | Weekly | `/status` "Weekly screens" row; screens pages date by run |
| Own endpoints `/data/freshness.json` (`rulebook-freshness/1`), `/data/hub.json`, `/data/snapshot.json`, `/data/universe.json`, `/data/search.json`, `/data/screen-run-2026-11-17.json` | Derived at build from the above (`src/pages/data/`) | Per build | `freshness.json` mirrors the `/status` rows for other services; `hub.json` carries Rulebook's `asOf` + headline to the family hub and Alpha |
| Runtime Worker calls (`/api/chart`; ledger ticker reads Alpha's `/api/ticker`) | Family Worker | Live | Name charts; the ledger ticker's stamp |

---

## B. Browser storage keys

"Verified" = the save goes through `@askakshay/ui/storage` and is read back before any success is claimed
or state is shown as kept. "Guarded" = a plain try/catch write whose failure changes nothing the visitor
was promised (caches, markers, animation memory). If storage is unavailable or full, reads across all
three sites fall back to empty/default state — no page breaks, and no surface invents data.

### Alpha

| Key | Store | Holds | Written by | If storage is unavailable / full |
| --- | --- | --- | --- | --- |
| `alpha-watchlist` | local | Followed symbols (JSON array) | Follow buttons (`src/islands/Follow.tsx`); the Desk store (below) | Verified. Follow shows "This browser is blocking storage, so the list cannot be saved."; the Desk shows its blocked banner |
| `alpha-cards-v1` | local | Desk research cards (notes) | Desk store `writeDesk` | Verified. Failure → Desk message "This browser did not keep the change: storage is blocked or full…" |
| `alpha-journal` | local | Desk decision journal entries | Desk store `writeDesk` | Verified; same Desk message |
| `alpha-conditions` | local | Desk checkpoint conditions | Desk store `writeDesk` | Verified; same Desk message |
| `alpha-screen-saved` | local | Desk saved screens. Also read (never written) by the screener as a legacy single-object view | Desk store `writeDesk` | Verified; same Desk message |
| `alpha-reviewed` | local | Review snapshots per symbol | Desk store `writeDesk`; `src/lib/desk/review.ts` `saveSnapshot` | Verified on both paths; a failed snapshot save returns false and no "reviewed" event fires |
| `alpha-last-export` | local | ISO time of the last Desk backup export | Desk store `markExported` | Verified write; if unkept, the backup reminder simply stands |
| `alpha-compare` | local | Compare tray entries (max 4) | `src/lib/compare-store.ts` | Verified; the tray still works for the page |
| `alpha-screen-view-v1` | local | Screener view preferences `{version, view}` | `src/lib/screen-view.ts` (Screener island) | Verified (read-back checked since before the helper; now via it). Failure → preferences last for the visit |
| `alpha-company-chart-v1` | local | Company chart view preferences `{version, view}` | `src/lib/chart-view.ts` (PriceChart, ChartStudio) | Verified via helper. Failure → chart stays interactive, preference not kept |
| `alpha-chart-layers-v1` | local | Chart layer choices `{version, layers}` — which optional chart elements (averages, volume, levels…; RSI is never kept) are drawn (§8.7) | Shared chart (`packages/ui` power-chart) on Alpha's chart surfaces | Verified via helper. Failure → the surface defaults stand, choices last for the page. New key added 6 Dec 2026; no existing key renamed or migrated |
| `alpha-chart-style-v1` | local | Line or candles, `{version, kind}`; line when nothing is kept (§8.7) | Shared chart (`packages/ui` power-chart) on Alpha | Failure → the line stands, the choice lasts for the page. New key added 23 Dec 2026 |
| `alpha.heatmap.view.v1` | local | Heat map's saved view | Heat map island ("Save view") | Verified; failure → "Could not save this view in this browser." |
| `alpha-sky-feed-v1` | local | Cached sky feed (a data cache, not visitor data) | Sky island | Guarded write by design; failure → the sky still draws from the network |
| `alpha-sky-cam-v1` | session | Sky camera position + selected symbol | Sky island | Guarded; failure → camera not restored |
| `alpha-sky-star` | session | Sky star highlight | Sky island | Guarded |
| `alpha:field-seen` | session | First-visit marker (`'1'`) | MarketField island | Guarded; failure → the first-visit treatment repeats |
| `alpha-storage-probe` | local | Nothing — the probe key, written and removed inside the call | Desk store `storageWorks` (via the shared helper, under this historical key) | — |

### Tripwire

| Key | Store | Holds | Written by | If storage is unavailable / full |
| --- | --- | --- | --- | --- |
| `tripwire:v1` | local | The whole Desk state: follows, journal entries, plans, paper trades, watch rules | `src/lib/desk-follow.ts` (follow toggles), `src/lib/desk-restore.ts` (backup restore); the full state is also written by the Tripwire app (`apps/tripwire`) | Verified on both site paths, with the Desk's own words per failure ("could not be verified", "did not confirm the change"); restore verifies the previous copy before replacing it and rolls back on failure |
| `tripwire:v1:earlier` | local | The previous Desk state, kept by a restore | `src/lib/desk-restore.ts` | Verified before the active copy is replaced |
| `tripwire:bookview` | local | Book reading choice (`table` / `layers`) | `src/scripts/book-view.ts` | Verified via helper; failure → the switch still works for this visit |
| `tripwire-chart-layers-v1` | local | Chart layer choices `{version, layers}` — which optional chart elements are drawn (§8.7) | Shared chart (`packages/ui` power-chart) on the book chart | Verified via helper; failure → the surface defaults stand, choices last for the page. New key added 6 Dec 2026; no existing key renamed or migrated |
| `tripwire-chart-style-v1` | local | Line or candles, `{version, kind}`; line when nothing is kept (§8.7) | Shared chart (`packages/ui` power-chart) on Tripwire | Failure → the line stands, the choice lasts for the page. New key added 23 Dec 2026 |
| `tripwire:review` | local | Review-queue state `{night, done}` | `src/scripts/review-queue.ts` | Verified via helper; failure → marks last for this visit |
| `tripwire:record-seen:v1` | local | Last-seen record figures `{total, n}` for the "since your last visit" chip | `src/scripts/record-seen.ts` | Verified via helper; failure → no chip next visit |
| `askakshay:terminal:v1` | local | Theme choice (`terminal` / `light`) — a family key, shared with the shared theme script | `src/scripts/shell-boot.ts` (verified via helper); `packages/ui` `terminal-theme.js` head script (guarded write — it is served unbundled and cannot import the helper) | Failure → the choice lasts this page |
| `askakshay.paper-book.tripwire` | local | Book table's saved view `{version, query, method, result, column, direction}` | Shared position table (`packages/ui`) on the Book page | Verified via helper; "View saved in this browser." is claimed only on a verified save |

### Rulebook

| Key | Store | Holds | Written by | If storage is unavailable / full |
| --- | --- | --- | --- | --- |
| `rulebook-book/1` | local | The visitor's own paper book (Gate page) | `src/islands/app/store.ts` `useBook` | Verified via helper. The Gate's storage card says when the browser blocked storage: "nothing you enter will be kept" |
| `rulebook-plan/1` | local | The visitor's practice plan | `src/islands/app/store.ts` `usePlan` | Verified via helper. The Plan page shows the blocked-storage alert, and the "saved in this browser" pill only when `storageWorks()` (now a real probe) passes |
| `rulebook-sip/1` | local | Plan deployments list | `src/islands/app/store.ts` `useStored` (Plan page) | Verified via helper, same store path as the plan |
| `rulebook:watch:v1` | local | Watched call symbols (Calls page stars) | Shared position table (`packages/ui`) | Verified via helper; failure → the watched filter still works for this page view |
| `rulebook-chart-layers-v1` | local | Chart layer choices `{version, layers}` — which optional chart elements are drawn (§8.7) | Shared chart (`packages/ui` power-chart) on the name charts and the Models curve | Verified via helper; failure → the surface defaults stand, choices last for the page. New key added 6 Dec 2026; no existing key renamed or migrated |
| `rulebook-chart-style-v1` | local | Line or candles, `{version, kind}`; line when nothing is kept (§8.7) | Shared chart (`packages/ui` power-chart) on Rulebook | Failure → the line stands, the choice lasts for the page. New key added 23 Dec 2026 |
| `askakshay.paper-book.rulebook` | local | Calls table's saved view (same shape as Tripwire's) | Shared position table on the Calls page | Verified via helper; same claim discipline as Tripwire's |

### Shared (`packages/ui`)

| Key | Store | Holds | Written by | If storage is unavailable / full |
| --- | --- | --- | --- | --- |
| `__storage_test__` | local | Nothing — the helper's default probe key, written and removed inside the call | `storage.mjs` `storageAvailable` | — |
| (page-named) | local | The figure a count-up animation last showed, under whatever key a page names in `data-count-key` | `count-up.mjs` | Guarded; failure → the figure renders without animation memory (it is server-rendered regardless) |
| `askakshay:terminal:v1` | local | Theme choice — see Tripwire's row; the key belongs to the family, not one site | `terminal-theme.js` | Guarded (unbundled head script) |
| `alpha-inbox-seen:v1` | local | Review page last-visit baseline: published figures (price, score, RSI, data date) per followed company | Review island `src/islands/ReviewDesk.tsx`; `src/lib/inbox-seen.ts` `baselineOf` | Verified via helper (`@askakshay/ui/storage` `saveVerified`); written after the diff is computed — a first visit only sets the baseline, never claims a comparison |
| `tripwire:guardrails:v1` | local | The visitor's own guardrail settings `{capital, riskPct, maxOpen, dayStop, weekStop, engines, updatedAt}` (blueprint Phase 2) | `src/scripts/guardrails-start.ts` (onboarding form); read by `src/scripts/guardrails.ts` + `src/scripts/guardrails-review.ts` | Verified via helper; failure → the form shows the storage-unavailable message and the board reads the limits as not set |
| `tripwire:guardrails:breaches:v1` | local | Per-rule breach records `{trippedOn, acknowledgedAt, cooloffUntil}` for the Guardrail Board's acknowledge / cool-off actions | `src/scripts/guardrails.ts` | Verified via helper; failure → the action lasts for this view only |
| `rulebook-prototype/1` | local | Freedom Planner prototype: the visitor's end-screen tap + this device's tally (hidden /prototype/ routes only) | `src/scripts/prototype-next.ts` | Verified via helper; a tap is shown as counted only on read-back. New key added 6 Dec 2026 for the Phase 2 hypothesis test; no existing key renamed or migrated |

### Radar (`apps/radar`)

Radar keeps its keys under `rd:`. These rows begin with the keys added on 2 Jan 2027; its older keys (`rd:saved`, `rd:notes`, `rd:alerts`, `rd:lots`, settings and caches) predate this table.

| Key | Where | What | Written by | Failure |
|---|---|---|---|---|
| `rd:practice` | local | The paper practice account: start size, cash, open trades, waiting orders, results, daily values | `apps/radar/dist/flow.mjs` `keep()`; rules in `practice.mjs` | Read back before success is claimed; otherwise the page says the change lasts until Radar closes |
| `rd:replays` | local | The last 60 chart replay results: company, your result, holding's result, time | `apps/radar/dist/flow.mjs` `finish()` | Guarded; the app says storage is unavailable |

### Not storage keys

Each site ships a service worker (`public/sw.js`) with its own cache storage for the app shell and offline
pages; that is Cache Storage, not localStorage, and holds no visitor data. Losing it costs an offline
reload, never a saved Desk, book or plan.
