import { openMark, type Fill } from './accounting.ts';

type DatedInput = { fills: Fill[]; stop: number | null; mark: number | null; markDay: string | null };
export type MarkQuote = { px: number; t: number };
const day = (s: string | null) => s != null && /^\d{4}-\d{2}-\d{2}$/.test(s) && Number.isFinite(Date.parse(s + 'T00:00:00Z'));
const positive = (v: number | null | undefined): v is number => typeof v === 'number' && Number.isFinite(v) && v > 0;

/** This is also the aggregate's baseline. No per-share date means the mark is visible as undated but cannot value the position. */
export function ledgerOpenMark(row: DatedInput) {
  if (!day(row.markDay) || !positive(row.mark) || !positive(row.stop)) return null;
  try { return openMark(row.fills, row.stop, row.mark); } catch { return null; }
}

/** A delayed price may be displayed separately even when not fit to revalue a position. No quote can change shares or record an exit. */
export function delayedOpenMark(row: DatedInput, q: MarkQuote, session?: string) {
  if (!positive(q?.px) || !positive(q?.t) || !positive(row.mark) || !day(row.markDay) || !positive(row.stop)) return null;
  const d = new Date((q.t + 19800) * 1000);
  if (!Number.isFinite(d.getTime())) return null;
  const quoteDay = d.toISOString().slice(0, 10);
  if ((session && quoteDay !== session) || quoteDay <= row.markDay! || !row.fills.length) return null;
  // Entry and exit are only dated, not timed. A print from their day cannot be assumed to follow the fill.
  if (row.fills.some((f) => !day(f.date) || f.date >= quoteDay) || Math.abs(q.px / row.mark - 1) > 0.25) return null;
  try { return openMark(row.fills, row.stop, q.px); } catch { return null; }
}
