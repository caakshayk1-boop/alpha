// One quote source for the marks table and aggregate. Keep the dated ledger mark visible beside delayed prints.
import { delayedOpenMark } from '@rb/paper-mark.ts';
import { clearPriceGlow, glowPrice, phaseNote, quoteStamp } from '@askakshay/ui/nse-quotes';
import { attachTradeQuotes } from '@askakshay/ui/trade-quotes';
import { dir, pct, px, rsSigned } from '../lib/fmt.ts';
type RowInput = Parameters<typeof delayedOpenMark>[0] & { id: string };
const payload = document.querySelector<HTMLElement>('[data-paper-pnl-input]')?.dataset.paperPnlInput;
const sources = new Map<string, RowInput>();
try { for (const row of JSON.parse(payload ?? '[]') as RowInput[]) sources.set(row.id, row); } catch { /* preserve static rows */ }

const rows = [...document.querySelectorAll<HTMLTableRowElement>('tr[data-live][data-pnl-id]')].flatMap((tr) => {
  const source = sources.get(tr.dataset.pnlId!);
  if (!source) return [];
  const cells = ['gross', 'gpct', 'net'].map((k) => tr.querySelector<HTMLElement>(`[data-c="${k}"]`)!);
  const saved = cells.map((el) => ({ className: el.className, text: el.textContent ?? '' }));
  return [{ tr, source, cells, saved, lastPrice: null as number | null, lastNet: null as number | null, lastSession: null as string | null,
    ledger: tr.querySelector<HTMLElement>('[data-entry-ledger]')!,
    quote: tr.querySelector<HTMLElement>('[data-entry-quote]')!,
    price: tr.querySelector<HTMLElement>('[data-entry-figure]')!,
    time: tr.querySelector<HTMLElement>('[data-entry-at]')!,
    basis: tr.querySelector<HTMLElement>('[data-entry-basis]')! }];
});
const stamp = document.querySelector<HTMLElement>('[data-live-stamp]');
const baseline = stamp?.textContent ?? '';
attachTradeQuotes('rulebook', ({ quotes, phase, session }: {
  quotes: Map<string, {px: number, t: number}>; phase: string; session: string
}) => {
  let count = 0, seen = 0;
  for (const row of rows) {
    const q = phase === 'closed' ? null : quotes.get(row.tr.dataset.live!) ?? null;
    const expired = !!q && Date.now() - q.t * 1000 > 1800000;
    const m = q && !expired && phase === 'continuous' ? delayedOpenMark(row.source, q, session) : null;
    row.quote.hidden = !q;
    // Keep display and screen-reader order aligned. A rejected print must not lead.
    const first = m ? row.quote : row.ledger, second = m ? row.ledger : row.quote;
    if (second.previousElementSibling !== first) second.before(first);
    if (q) {
      seen++;
      row.price.textContent = px(q.px); row.time.textContent = 'Delayed · ' + quoteStamp(q.t);
      row.basis.hidden = !!m;
      row.basis.textContent = phase === 'auction' ? 'Auction quote. Not used for P&L.' : expired ? 'Quote older than 30 minutes. Not used for P&L.' : 'Quote not used for P&L.';
      if (m && row.lastSession === session) glowPrice(row.price, row.lastPrice, q.px);
      else clearPriceGlow(row.price);
    }
    if (!q) clearPriceGlow(row.price);
    row.lastPrice = m && q ? q.px : null;
    row.tr.classList.toggle('is-live', !!m);
    const values = m ? [m.gross, m.grossPct, m.net] : null;
    row.cells.forEach((el, i) => {
      const glowing = el.classList.contains('glow');
      el.className = row.saved[i].className;
      if (glowing) el.classList.add('glow');
      const v = values?.[i];
      if (v == null) { clearPriceGlow(el); el.textContent = row.saved[i].text; return; }
      el.classList.remove('up', 'down', 'flat'); el.classList.add(dir(v));
      el.textContent = i === 1 ? pct(v, 2) : rsSigned(v, 2);
      if (i === 2) {
        if (row.lastSession === session) glowPrice(el, row.lastNet, v);
        else clearPriceGlow(el);
      }
    });
    row.lastNet = m?.net ?? null;
    row.lastSession = q ? session : null;
    if (m) count++;
  }
  if (stamp && rows.length) {
    const text = phase === 'closed' ? baseline : count === rows.length
      ? `All ${count} open rows use delayed quotes for P&L. Their dated ledger marks are shown below each quote. ${phaseNote(phase)}`
      : seen ? `${count} of ${rows.length} rows use delayed quotes for P&L. Other rows keep their dated ledger values. ${phaseNote(phase)}`
      : 'No current delayed quotes for these entries. Every row shows its dated ledger mark.';
    if (stamp.textContent !== text) stamp.textContent = text;
  }
});
