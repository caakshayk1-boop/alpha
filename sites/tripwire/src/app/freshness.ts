import { covered, istClock, lastFinishedSession } from '../../../../apps/tripwire/src/calendar.ts';
import type { ClosedPos, OpenPos, Tick } from './logic.ts';

export const parseDay = (v: unknown): string | null => {
  if (typeof v !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(v)) return null;
  const time = Date.parse(v + 'T00:00:00Z');
  return Number.isFinite(time) && new Date(time).toISOString().slice(0, 10) === v ? v : null;
};

export function sourceFreshness(date: string | null | undefined, now: number | null, published?: string | null) {
  const d = parseDay(date), newer = parseDay(published);
  if (!d) return 'Not available';
  if (newer && newer > d) return 'Newer edition published';
  if (now == null) return 'Published snapshot';
  if (!covered(istClock(now).day)) return 'Calendar unverified';
  const expected = lastFinishedSession(now);
  return d < expected ? 'Older than the latest finished session' : d > expected ? 'Ahead of the calendar’s finished session' : 'Latest finished session';
}

/** Keep requests below the Worker contract; one batch also obtains the Nifty pulse. */
export function quoteBatches(symbols: readonly string[]) {
  const valid = [...new Set(symbols)].filter((s) => /^[A-Z0-9&-]{1,20}$/.test(s)).sort();
  const batches = [];
  for (let i = 0; i < valid.length || i === 0; i += 60) batches.push(valid.slice(i, i + 60));
  return batches;
}

/** Delay quotes may annotate an open position, but never overwrite its same-session published close. */
export function positionTick(p: Pick<OpenPos, 'entryDay' | 'markDay'>, q: Tick | undefined) {
  if (!q || !Number.isFinite(q.px) || q.px <= 0 || q.t == null || !Number.isFinite(q.t) || q.t <= 0 || q.t > 253402300799) return undefined;
  const tradeDay = istClock(q.t * 1000).day;
  const entry = parseDay(p.entryDay), mark = parseDay(p.markDay);
  return entry && tradeDay >= entry && (!mark || tradeDay > mark) ? q : undefined;
}

export function recordsFor(rows: readonly ClosedPos[], opts: { engine: string; outcome: string; from: string; to: string }) {
  return rows.filter((r) => (!opts.engine || opts.engine === r.engine)
    && (!opts.outcome || opts.outcome === (r.r > 0 ? 'gain' : r.r < 0 ? 'loss' : 'flat'))
    && (!opts.from || r.exitDay >= opts.from) && (!opts.to || r.exitDay <= opts.to));
}

export function recordCsv(rows: readonly ClosedPos[]) {
  const cell = (v: string) => '"' + (/^(?:[\t\r\n]|\s*[=+@-])/.test(v) ? "'" : '') + v.replace(/"/g, '""') + '"';
  return 'symbol,rule,exit_date,modelled_net_R,record_type\r\n' + rows.map((r) => [cell(r.sym), cell(r.engine), cell(r.exitDay), r.r, 'paper'].join(',')).join('\r\n') + '\r\n';
}
