import type { Field, FieldRow, Screen, ScreenRow, Summary, Universe, UniverseRow } from './types.ts';

/** The rules every derived figure follows (old arithmetic, with exact-date eligibility checked in test/golden.test.ts):
 *  - a figure counts only when it is a finite number; null, NaN and text are missing, never zero;
 *  - medians are true medians (the mean of the two middle values for an even count);
 *  - nothing is rounded except where the published file always rounded (field.json: cap 0 dp, change 2 dp). */
export const SYM = /^[A-Za-z0-9&-]{1,20}$/;
const fin = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);
export const median = (a: number[]): number | null => {
  const s = [...a].sort((x, y) => x - y); const n = s.length;
  return n ? (n % 2 ? s[(n - 1) / 2] : (s[n / 2 - 1] + s[n / 2]) / 2) : null;
};

/** Do not infer a company’s last-trade date from the screen’s publication date. */
export function priceDay(x: unknown): string | null {
  return typeof x === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(x) && Number.isFinite(Date.parse(x)) &&
    new Date(x).toISOString().slice(0, 10) === x ? x : null;
}
const freshAt = (row: ScreenRow, at: string | null) => at !== null && priceDay(row.last_date) === at && row.stale !== true;

/** The day at the close: breadth, the 200-day share and sector medians, from the screen's own rows (was /api/summary). */
export function summarise(screen: Screen): Summary {
  const rows = screen.rows ?? [], at = priceDay(screen.breadth?.as_of);
  let above = 0, withHistory = 0, up = 0, down = 0, flat = 0, excludedDate = 0, excludedChange = 0;
  const bySector = new Map<string, number[]>();
  for (const r of rows) {
    if (!freshAt(r, at)) { excludedDate++; continue; }
    if (fin(r.price) && fin(r.sma200)) { withHistory++; if (r.price > r.sma200) above++; }
    if (fin(r.r1d)) {
      if (r.r1d > 0) up++; else if (r.r1d < 0) down++; else flat++;
      if (typeof r.sector === 'string' && r.sector) bySector.set(r.sector, [...(bySector.get(r.sector) ?? []), r.r1d]);
    } else excludedChange++;
  }
  const sectors = [...bySector.entries()].map(([name, a]) => ({ name, n: a.length, median: median(a) })).sort((a, b) => (b.median ?? 0) - (a.median ?? 0));
  return { as_of: at, built_on: screen.built_on ?? null, count: rows.length, day: { up, down, flat, counted: up + down + flat, excludedDate, excludedChange }, above200: { above, withHistory }, sectors };
}

const round = (v: unknown, d: number): number | null => (fin(v) ? Math.round(v * 10 ** d) / 10 ** d : null);

/** Every company at the last close, one point each (was public/field.json). */
export function field(screen: Screen): Field {
  const at = priceDay(screen.breadth?.as_of);
  const sectors = [...new Set(screen.rows.map((r) => r.sector).filter((s): s is string => typeof s === 'string' && !!s))].sort();
  const rows: FieldRow[] = screen.rows.filter((r) => SYM.test(r.sym) && r.sector).map((r) => [r.sym, sectors.indexOf(r.sector as string), round(r.mcap_cr, 0), freshAt(r, at) ? round(r.r1d, 2) : null]);
  return { built_on: screen.built_on ?? null, as_of: screen.breadth?.as_of ?? null, sectors, rows };
}

/** Every symbol with its sector, name, 200-day average and 52-week high, sorted (was public/universe.json). */
export function universe(screen: Screen): Universe {
  const rows: UniverseRow[] = screen.rows.filter((r) => SYM.test(r.sym)).map((r): UniverseRow => [r.sym, r.sector ?? '', r.name ?? r.sym, fin(r.sma200) ? r.sma200 : null, fin(r.high52) ? r.high52 : null, fin(r.mcap_cr) && r.mcap_cr > 0 ? r.mcap_cr : null]).sort((a, b) => (a[0] < b[0] ? -1 : 1));
  return { built_on: screen.built_on ?? null, built_at: screen.built_at ?? null, as_of: screen.breadth?.as_of ?? null, count: rows.length, rows };
}

/** The largest movers at the close among companies worth at least `minCap` crore. Ties keep the screen's order. */
export function movers(screen: Screen, minCap = 20000, n = 6): { up: { sym: string; name: string; ch: number }[]; down: { sym: string; name: string; ch: number }[] } {
  const at = priceDay(screen.breadth?.as_of);
  const big = screen.rows.filter((r) => freshAt(r, at) && SYM.test(r.sym) && fin(r.mcap_cr) && r.mcap_cr >= minCap && fin(r.r1d)).map((r) => ({ sym: r.sym, name: String(r.name ?? r.sym).replace(/\s+(Ltd\.?|Limited)$/i, ''), ch: r.r1d as number }));
  return { up: [...big].sort((a, b) => b.ch - a.ch).filter((x) => x.ch > 0).slice(0, n), down: [...big].sort((a, b) => a.ch - b.ch).filter((x) => x.ch < 0).slice(0, n) };
}

export interface ScreenCoverage { asOf: string; total: number; current: number; older: number; newer: number; undated: number; stale: number; behindDay: string | null }
/** The one coverage count for the published screen, shared by every site that reports it (Alpha's Catalogue
 *  and heat map, Tripwire's status page, rules and edition views). Each row lands in exactly one bucket, so
 *  the buckets always add back to the total: current + older + newer + undated + stale = total. A row is
 *  current only on the same test the figures themselves use (freshAt): its last-trade date is the screen's
 *  close date and it is not flagged stale. A stale-flagged row is counted as stale whatever its date says;
 *  a price dated after the edition day is counted as newer, never as current. `behindDay` is the latest
 *  price date among the older rows (the previous session, when the lag is one session). The close date is
 *  read from the published file's top-level as_of, or the breadth block's. Returns null when the file has
 *  no rows or no readable close date — surfaces then withhold the line rather than print a fake count.
 *  Display-only: this summary never affects gates, picks or the ledger. */
export function screenCoverage(screen: { as_of?: unknown; breadth?: { as_of?: unknown } | null; rows?: readonly { last_date?: unknown; stale?: unknown }[] | null } | null | undefined): ScreenCoverage | null {
  const rows = screen?.rows ?? [];
  const asOf = priceDay(screen?.as_of) ?? priceDay(screen?.breadth?.as_of);
  if (!rows.length || !asOf) return null;
  let current = 0, older = 0, newer = 0, undated = 0, stale = 0; let behindDay: string | null = null;
  for (const row of rows) {
    const day = priceDay(row?.last_date);
    if (!day) { undated++; continue; }
    if (row.stale === true) { stale++; continue; }
    if (day === asOf) current++;
    else if (day < asOf) { older++; if (behindDay === null || day > behindDay) behindDay = day; }
    else newer++;
  }
  return { asOf, total: rows.length, current, older, newer, undated, stale, behindDay };
}
