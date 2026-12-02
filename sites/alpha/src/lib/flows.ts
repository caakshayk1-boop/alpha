import { covered, isTradingDay, istClock, lastFinishedSession } from '../../../../apps/tripwire/src/calendar.ts';
import { FLOW_SCHEMA } from '../../../../apps/tripwire/src/fiidii.ts';

interface FlowDay { date: string; fii: number; dii: number }
export interface FlowFeed { rows: FlowDay[] }
export interface FlowMonth {
  month: string;
  through: string;
  expected: number | null;
  observed: number;
  latest: string | null;
  missing: string[];
  fii: number | null;
  dii: number | null;
  rows: FlowDay[];
}
const DAY = 86_400_000;
const asDate = (day: string) => Date.parse(`${day}T00:00:00Z`);
const asISO = (ms: number) => new Date(ms).toISOString().slice(0, 10);
function realDay(v: unknown): v is string {
  if (typeof v !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(v)) return false;
  const ms = asDate(v);
  return Number.isFinite(ms) && asISO(ms) === v;
}
const isAmount = (x: unknown): x is number => typeof x === 'number' && Number.isFinite(x) && Math.abs(x) < 1e9;
function readNet(raw: unknown): number | null {
  if (!raw || typeof raw !== 'object') return null;
  const { buy, sell, net } = raw as Record<string, unknown>;
  return isAmount(buy) && isAmount(sell) && isAmount(net) && buy >= 0 && sell >= 0 &&
    Math.abs(buy - sell - net) <= 0.031 ? net : null;
}
/** One pair per published session. Contradictory duplicates and invalid rows never become zero. */
export function parseFlows(raw: unknown): FlowFeed | null {
  if (!raw || typeof raw !== 'object') return null;
  const { schema, ok, rows } = raw as Record<string, unknown>;
  if (schema !== FLOW_SCHEMA || ok === false || !Array.isArray(rows) || rows.length > 100) return null;
  const byDay = new Map<string, FlowDay>(), disputed = new Set<string>();
  for (const row of rows) {
    if (!row || !realDay(row.date)) continue;
    const fii = readNet(row.fii), dii = readNet(row.dii);
    if (fii === null || dii === null) continue;
    const previous = byDay.get(row.date);
    if (previous && (previous.fii !== fii || previous.dii !== dii)) disputed.add(row.date);
    else byDay.set(row.date, { date: row.date, fii, dii });
  }
  return { rows: [...byDay.values()].filter((x) => !disputed.has(x.date)).sort((a, b) => a.date.localeCompare(b.date)) };
}
const formatNumber = new Intl.NumberFormat('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
export const signedCrore = (n: number) => `${n < 0 ? '−' : n > 0 ? '+' : ''}${formatNumber.format(Math.abs(n))}`;
export const monthName = (month: string) => new Intl.DateTimeFormat('en-IN', { month: 'long', year: 'numeric', timeZone: 'UTC' }).format(asDate(`${month}-01`));
export const shortDay = (day: string) => new Intl.DateTimeFormat('en-IN', { day: 'numeric', month: 'short', timeZone: 'UTC' }).format(asDate(day));
/** Previous real calendar month and India-local MTD through the last ordinary completed cash session. */
export function flowMonths(feed: FlowFeed, now: number): { mtd: FlowMonth; last: FlowMonth; latest: string | null } {
  const { day } = istClock(now), thisMonth = day.slice(0, 7), first = `${thisMonth}-01`;
  const prev = asISO(asDate(first) - DAY), through = lastFinishedSession(now);
  const valid = feed.rows.filter((x) => x.date <= through && (!covered(x.date) || isTradingDay(x.date)));
  const calc = (month: string, stop: string): FlowMonth => {
    const start = `${month}-01`;
    const exact = covered(start) && (stop < start || covered(stop));
    const expectedDates: string[] = [];
    if (exact) for (let t = asDate(start); t <= asDate(stop); t += DAY) {
      const d = asISO(t); if (isTradingDay(d)) expectedDates.push(d);
    }
    const rows = valid.filter((x) => x.date.startsWith(month) && x.date <= stop);
    const known = new Set(rows.map((x) => x.date));
    const sum = (k: 'fii' | 'dii') => rows.length ? rows.reduce((s, r) => s + Math.round(r[k] * 100), 0) / 100 : null;
    return { month, through: stop, expected: exact ? expectedDates.length : null, observed: rows.length, latest: rows.at(-1)?.date ?? null,
      missing: expectedDates.filter((d) => !known.has(d)), fii: sum('fii'), dii: sum('dii'), rows: [...rows].reverse() };
  };
  return { mtd: calc(thisMonth, through), last: calc(prev.slice(0, 7), prev), latest: valid.at(-1)?.date ?? null };
}
