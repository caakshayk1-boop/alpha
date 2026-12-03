import { clearPriceGlow, glowPrice, PAPER_QUOTE_REFRESH_MS, quoteChannel, quoteStamp, siteQuotes } from '@askakshay/ui/nse-quotes';
import { paperQuoteFor, tone } from '@askakshay/ui/components/paper-pnl.mjs';
import { px } from '../lib/fmt.ts';

// Quote context is separate from every ledger number and never touches table sort.
const rows = [...document.querySelectorAll<HTMLElement>('[data-book-quote]')].flatMap((el) => {
  const out = el.querySelector<HTMLElement>('[data-delayed-price]'), price = out?.querySelector<HTMLElement>('[data-quote-figure]'),
    stamp = out?.querySelector<HTMLElement>('[data-quote-at]');
  const { bookQuote: sym, bookEntry: entryDay, bookMark: markDay } = el.dataset;
  return out && price && stamp && sym ? [{ sym, entryDay, markDay, out, price, stamp, previous: null as number|null, key: '' }] : [];
});
if (rows.length) {
  const symbols = rows.map((row) => row.sym);
  quoteChannel(() => siteQuotes('tripwire', symbols), PAPER_QUOTE_REFRESH_MS, { closePreview: true })((state: {
    markSession: string; phase: string; quotes: Map<string, {px: number; t: number; pct: number | null}>;
  }) => {
    for (const row of rows) {
      const q = paperQuoteFor(state, row, Date.now());
      const key = q ? state.markSession + ':' + state.phase : '';
      row.out.hidden = !q;
      if (q) {
        row.price.textContent = px(q.px);
        row.price.dataset.posLastMove = q.pct == null ? 'unknown' : tone(q.pct);
        row.stamp.textContent = (state.phase === 'closed' ? 'Last trade, unofficial · ' : 'Delayed, unofficial · ') + quoteStamp(q.t);
        if (row.key === key) glowPrice(row.price, row.previous, q.px); else clearPriceGlow(row.price);
      } else clearPriceGlow(row.price);
      row.key = key;
      row.previous = q?.px ?? null;
    }
  });
}
