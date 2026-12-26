// Use the same accepted print and position model as the aggregate P&L.
import { delayedOpenMark } from '@rb/paper-mark.ts';
import { clearPriceGlow, glowPrice, quoteStamp } from '@askakshay/ui/nse-quotes';
import { attachTradeQuotes } from '@askakshay/ui/trade-quotes';
import { SHOWN_EVENT } from '@askakshay/ui/nse-live';
import { paperQuoteFor, tone } from '@askakshay/ui/components/paper-pnl.mjs';
import { openNetPercent, setPositionSort } from '@askakshay/ui/components/position-table.mjs';
import { dir, pct, px, rsSigned } from '../lib/fmt.ts';

type RowInput = Parameters<typeof delayedOpenMark>[0] & { id: string; sym: string; entryDay: string | null };
/* Router re-init (Wave 4): this module executes once per session, so the wiring runs inside initEntriesLive(),
   re-run on every astro:page-load against the swapped-in document. The previous page's quote subscription
   is torn down first (attachTradeQuotes returns its unsubscribe), so channels never stack across pages. */
let stopEntriesLive: (() => void) | undefined;
function initEntriesLive() {
stopEntriesLive?.(); stopEntriesLive = undefined;
const payload = document.querySelector<HTMLElement>('[data-paper-pnl-input]')?.dataset.paperPnlInput;
const sources = new Map<string, RowInput>();
try { for (const row of JSON.parse(payload ?? '[]') as RowInput[]) sources.set(row.id, row); } catch { /* preserve static rows */ }

const rows = [...document.querySelectorAll<HTMLTableRowElement>('tr[data-live][data-pnl-id]')].flatMap(tr => {
  const input = sources.get(tr.dataset.pnlId!);
  const ledger = tr.querySelector<HTMLElement>('[data-entry-ledger]'), quote = tr.querySelector<HTMLElement>('[data-entry-quote]');
  const price = quote?.querySelector<HTMLElement>('[data-entry-figure]'), time = quote?.querySelector<HTMLElement>('[data-entry-at]');
  if (!input || !ledger || !quote || !price || !time) return [];
  const cells = ['gpct', 'gross', 'net', 'netpct'].flatMap((key, i) => {
    const el = tr.querySelector<HTMLElement>(`[data-c="${key}"]`);
    return el ? [{ el, i, text: el.textContent ?? '', order: el.dataset.posSort, style: el.className }] : [];
  });
  return [{ tr, input, ledger, quote, price, time, cells, order: ledger.parentElement?.dataset.posSort,
    lastPrice: null as number | null, lastNet: null as number | null, basis: '' }];
});
const stamp = document.querySelector<HTMLElement>('[data-live-stamp]');
stopEntriesLive = attachTradeQuotes('rulebook', (state: { quotes: Map<string,{px:number;t:number;pct:number|null}>; phase: string; session: string; markSession: string }) => {
  let count = 0;
  const shown = new Map<string, {px:number;t:number;pct:number|null}>();
  for (const row of rows) {
    const q = paperQuoteFor(state, row.input, Date.now());
    const m = q ? delayedOpenMark(row.input, q, state.markSession) : null;
    const use = !!(m && q);
    const basis = use ? state.markSession + ':' + state.phase : '';
    const same = !!basis && row.basis === basis;
    row.quote.hidden = !use;
    const first = use ? row.quote : row.ledger, second = use ? row.ledger : row.quote;
    if (second.previousElementSibling !== first) second.before(first);
    row.tr.classList.toggle('is-live', use && state.phase === 'continuous');
    if (use) {
      count++;
      if (row.input.sym) shown.set(row.input.sym, q);
      row.price.textContent = px(q.px);
      row.price.dataset.posLastMove = q.pct == null ? 'unknown' : tone(q.pct);
      row.time.textContent = (state.phase === 'closed' ? 'Last trade · ' : 'Delayed · ') + quoteStamp(q.t);
    }
    if (same) glowPrice(row.price, row.lastPrice, q?.px);
    else clearPriceGlow(row.price);
    const lastCell = row.ledger.parentElement;
    if (lastCell) setPositionSort(lastCell, use ? q.px : row.order);
    const values = m ? [m.grossPct, m.gross, m.net, openNetPercent(m.net, m.avgEntry, m.qty)] : [];
    for (const {el, i, text, order, style} of row.cells) {
      const v = values[i];
      const glowing = el.classList.contains('glow');
      el.className = style;
      if (glowing) el.classList.add('glow');
      if (v == null) { clearPriceGlow(el); el.textContent = text; setPositionSort(el, order); continue; }
      el.classList.remove('up', 'down', 'flat'); el.classList.add(dir(v));
      el.textContent = i === 0 || i === 3 ? pct(v, 2) : rsSigned(v, 2);
      setPositionSort(el, v);
      if (i === 2) { if (same) glowPrice(el, row.lastNet, v); else clearPriceGlow(el); }
    }
    row.lastNet = m?.net ?? null;
    row.lastPrice = use ? q.px : null;
    row.basis = basis;
  }
  // The NSE check compares only these accepted row prices, never a quote a row rejected (nse-live.mjs).
  document.dispatchEvent(new CustomEvent(SHOWN_EVENT, { detail: { source: 'rows', quotes: shown } }));
  if (stamp && rows.length) {
    const basis = state.phase === 'closed' ? 'last trades (not the published close)' : 'delayed quotes';
    const text = count ? `${count} of ${rows.length} open rows use comparable ${basis}. Other rows keep their dated ledger values.`
      : 'Open results use dated ledger values. A more recent price is used only when it passes the checks.';
    if (stamp.textContent !== text) stamp.textContent = text;
  }
});
}
initEntriesLive();
document.addEventListener('astro:page-load', initEntriesLive);
