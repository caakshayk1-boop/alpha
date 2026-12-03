import type { Ledger } from '@tw/ledger.ts';
import type { LedgerView } from '@tw/ledgerview.ts';

const positive = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v) && v > 0;
const isoDay = (v: unknown): v is string => typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v)
  && Number.isFinite(Date.parse(v + 'T00:00:00Z')) && new Date(v + 'T00:00:00Z').toISOString().slice(0, 10) === v;

/** Market sessions that actually supplied open marks, not the date the nightly writer saved the file. */
export function openMarkCoverage(ledger: Pick<Ledger, 'outcomes'>, view: Pick<LedgerView, 'lifecycles'>) {
  const open = view.lifecycles.filter((row) => row.owner === 'engine' && row.state === 'open');
  const days = open.flatMap(({ pickId }) => {
    const o = ledger.outcomes[pickId];
    return o?.status === 'open' && positive(o.mark) && isoDay(o.markDay)
      && (!isoDay(o.entryDay) || o.markDay >= o.entryDay) ? [o.markDay] : [];
  }).sort();
  return { open: open.length, measured: days.length, oldest: days[0] ?? null, newest: days.at(-1) ?? null };
}

/** Price-only since the stored fill; ignores fees and partial exits, unlike the ledger's booked/marked modelled net percentage. */
export function markedPriceChange(entry: unknown, mark: unknown) {
  if (!positive(entry) || !positive(mark)) return null;
  const value = (mark / entry - 1) * 100;
  return Number.isFinite(value) ? value : null;
}

/** The aggregate and table consume the same dated open valuation. No undated or unpriced partial exit can produce a net amount. */
export function openLedgerBasis(o: { entryDay?: string; markDay?: string; mark?: number; t1Hit?: boolean; t1Px?: number } | null | undefined) {
  if (!o || !positive(o.mark) || !isoDay(o.entryDay) || !isoDay(o.markDay) || o.markDay < o.entryDay) return { day: null, price: null, netReady: false };
  return { day: o.markDay, price: o.mark, netReady: o.t1Hit !== true || positive(o.t1Px) };
}
