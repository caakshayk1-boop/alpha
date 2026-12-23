import { chartBars, type ChartFeed } from './chart-periods.ts';
import { calendarNote, lastFinishedSession } from '../../../../apps/tripwire/src/calendar.ts';

export type Pivots = { s1: number; r1: number; s2: number; r2: number };
type Attempt = { status: 'ready'; day: string; levels: Pivots } |
  { status: 'unverified' | 'stale' | 'incomplete'; day: string | null; expected: string };
const observed = (x: unknown) => typeof x === 'string' && /(?:Z|[+-]\d{2}:\d{2})$/.test(x) ? Date.parse(x) : NaN;

export function classicPivotLevels(high: number, low: number, close: number): Pivots | null {
  if (![high, low, close].every(x => Number.isFinite(x) && x > 0) || low > close || close > high) return null;
  const p = (high + low + close) / 3, range = high - low;
  const levels = { s1: 2 * p - high, r1: 2 * p - low, s2: p - range, r2: p + range };
  return Object.values(levels).every(Number.isFinite) ? levels : null;
}

/** Require the latest finished ordinary NSE session and verified post-session observation; never skip back to an older good candle. */
export function companyPivots(data: ChartFeed, snapshot: string | null, now = Date.now()): Attempt {
  const expected = lastFinishedSession(now);
  const ifUnavailable = (status: 'unverified' | 'stale' | 'incomplete', day: string | null): Attempt => ({ status, day, expected });
  const bar = chartBars(data, snapshot, 'daily', now).at(-1);
  const at = observed(data.fetched_at);
  if (calendarNote(now) || data.interval !== '1d' || !Number.isFinite(at) || at > now) return ifUnavailable('unverified', bar?.key ?? null);
  if (bar?.key !== expected || lastFinishedSession(at) !== expected) return ifUnavailable('stale', bar?.key ?? null);
  const levels = bar.candle && classicPivotLevels(bar.candle.high, bar.candle.low, bar.close);
  if (!levels) return ifUnavailable('incomplete', bar.key);
  return { status: 'ready', day: bar.key, levels };
}
