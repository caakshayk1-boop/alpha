/* The Market Barometer (Batch 3, item 16, 5 Dec 2026): the market gate as ONE composed visual — its state,
 * its own checks with their published values, and its recent published history. Composed only from the
 * Swing feed the site already publishes (public/signals.json, read through lib/load.ts). Breadth reaches
 * Tripwire only as one of the gate's own checks (the share of stocks above their 50-day average); no
 * separate breadth series is published on this site, so the barometer is the gate's checks, honestly
 * labelled as such, and nothing else. Pure: the page passes the feed in. */
export interface BarometerCheck { rule: string; ok: boolean; value: string }
export interface BarometerNight { d: string; on: boolean | null }
export interface Barometer {
  on: boolean; date: string; passed: number; total: number;
  checks: BarometerCheck[];
  /** The most recent published gate nights, oldest first; a night the archive states two ways reads null. */
  history: BarometerNight[];
  historyOn: number; historyKnown: number;
  dataThrough: string | null;
}

interface GateFeed {
  gate?: { date?: unknown; on?: unknown; passed?: unknown; checks?: { rule?: unknown; ok?: unknown; value?: unknown }[] };
  gate_history?: { d?: unknown; on?: unknown }[];
  data_through?: unknown;
}

const dayOk = (v: unknown): v is string => typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v);

export function composeBarometer(feed: GateFeed | null | undefined, historyNights = 14): Barometer | null {
  const gate = feed?.gate;
  if (!gate || typeof gate.on !== 'boolean' || !dayOk(gate.date)) return null;
  const checks: BarometerCheck[] = (Array.isArray(gate.checks) ? gate.checks : [])
    .filter((c) => c && typeof c.rule === 'string' && typeof c.ok === 'boolean')
    .map((c) => ({ rule: c.rule as string, ok: c.ok as boolean, value: typeof c.value === 'string' ? c.value : '' }));
  const passed = checks.length ? checks.filter((c) => c.ok).length
    : (typeof gate.passed === 'number' && Number.isFinite(gate.passed) ? gate.passed : 0);

  const byDay = new Map<string, boolean | null>();
  for (const row of Array.isArray(feed?.gate_history) ? feed.gate_history : []) {
    if (!row || !dayOk(row.d) || typeof row.on !== 'boolean') continue;
    if (!byDay.has(row.d)) byDay.set(row.d, row.on);
    else if (byDay.get(row.d) !== row.on) byDay.set(row.d, null);
  }
  if (dayOk(gate.date)) {
    if (!byDay.has(gate.date)) byDay.set(gate.date, gate.on);
    else if (byDay.get(gate.date) !== gate.on) byDay.set(gate.date, null);
  }
  const history = [...byDay.entries()].sort(([a], [b]) => a.localeCompare(b))
    .slice(-Math.max(1, historyNights)).map(([d, on]) => ({ d, on }));
  return {
    on: gate.on, date: gate.date, passed, total: checks.length,
    checks, history,
    historyOn: history.filter((h) => h.on === true).length,
    historyKnown: history.filter((h) => h.on !== null).length,
    dataThrough: typeof feed?.data_through === 'string' ? feed.data_through : null,
  };
}
