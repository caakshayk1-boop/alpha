import { markOpen } from '@tw/positionstate.ts';
import type { Paper, View } from '@tw/tracker.ts';
import { clearPriceGlow, glowPrice, quoteStamp, QUOTE_EVENT } from '@askakshay/ui/nse-quotes';
import { money, paperQuoteFor, tone } from '@askakshay/ui/components/paper-pnl.mjs';
import { setPositionSort } from '@askakshay/ui/components/position-table.mjs';
import { pct, px, r } from '../lib/fmt.ts';

export type Input = { id: string; sym: string; entryDay: string | null; markDay: string | null; paper: Pick<Paper, 'qty' | 'stop'> | null; prior: View | null; cost: number };
type Quote = { px: number; t: number; pct: number | null };
type State = { quotes: Map<string, Quote>; phase: string; session: string; markSession: string };

export function repriceTripwire(row: Input, q: Quote) {
  if (!row.prior || !row.paper || !Number.isFinite(row.cost) || !row.markDay || !row.prior.mark) return null;
  const view = markOpen(row.prior, row.paper as Paper, q, row.cost);
  return view !== row.prior && view.markKind === 'live' ? view : null;
}
export function bindBookMarks() {
  const inputs = new Map<string, Input>();
  try {
    const data = document.querySelector<HTMLElement>('[data-paper-pnl-input]')?.dataset.paperPnlInput;
    for (const row of JSON.parse(data ?? '[]') as Input[]) inputs.set(row.id, row);
  } catch { return; }
  const rows = [...document.querySelectorAll<HTMLTableRowElement>('[data-pos-row][data-pnl-id]')].flatMap(tr => {
    const input = inputs.get(tr.dataset.pnlId!);
    const last = tr.querySelector<HTMLElement>('[data-quote-symbol]');
    const quote = last?.querySelector<HTMLElement>('[data-delayed-price]'), ledger = last?.querySelector<HTMLElement>('.book-ledger-mark');
    const price = quote?.querySelector<HTMLElement>('[data-quote-figure]'), at = quote?.querySelector<HTMLElement>('[data-quote-at]');
    if (!input || !last || !quote || !ledger || !price || !at) return [];
    const cells = ['move','net','net-pct','net-r'].flatMap((key, i) => {
      const el = tr.querySelector<HTMLElement>(`[data-tw-${key}]`);
      const text = el?.querySelector('b') ?? el;
      return el && text ? [{el, i, text, saved: text.textContent ?? '', order: el.dataset.posSort, style: el.className}] : [];
    });
    return [{ input, last, quote, ledger, price, at, cells, order: last.dataset.posSort,
      lastPrice: null as number|null, lastNet: null as number|null, basis: '' }];
  });
  if (!rows.length) return;
  const status = document.querySelector<HTMLElement>('[data-book-mark-status]');
  function paint(state: State) {
    let count = 0;
    for (const row of rows) {
      const q = paperQuoteFor(state, row.input, Date.now());
      const m = q ? repriceTripwire(row.input, q) : null;
      const use = !!(m && q);
      const basis = use ? state.markSession + ':' + state.phase : '';
      const same = !!basis && row.basis === basis;
      row.quote.hidden = !use;
      const first = use ? row.quote : row.ledger, second = use ? row.ledger : row.quote;
      if (second.previousElementSibling !== first) second.before(first);
      if (use) {
        count++;
        row.price.textContent = px(q.px);
        row.price.dataset.posLastMove = q.pct == null ? 'unknown' : tone(q.pct);
        row.at.textContent = (state.phase === 'closed' ? 'Last trade · ' : 'Delayed · ') + quoteStamp(q.t);
      }
      if (same) glowPrice(row.price, row.lastPrice, q?.px); else clearPriceGlow(row.price);
      setPositionSort(row.last, use ? q.px : row.order);
      const values = m ? [m.entry && q ? (q.px / m.entry - 1) * 100 : null, m.pnl, m.pct, m.r] : [];
      for (const {el, i, text, saved, order, style} of row.cells) {
        const v = values[i];
        const glowing = el.classList.contains('glow');
        el.className = style;
        if (glowing) el.classList.add('glow');
        if (v == null) { clearPriceGlow(el); text.textContent = saved; setPositionSort(el, order); continue; }
        el.classList.remove('up','down','flat'); el.classList.add(tone(v));
        text.textContent = i === 1 ? money(v) : i === 3 ? r(v) : pct(v, 2);
        setPositionSort(el, v);
        if (i === 1) { if (same) glowPrice(el, row.lastNet, v); else clearPriceGlow(el); }
      }
      row.basis = basis; row.lastPrice = use ? q.px : null; row.lastNet = m?.pnl ?? null;
    }
    if (status) {
      const text = count ? `${count} of ${rows.length} open rows use ${state.phase === 'closed' ? 'last trades (not the published close)' : 'delayed quotes'}. Other rows keep their dated ledger values.`
        : 'Open results use dated ledger values. A more recent price is used only when it passes the checks.';
      if (status.textContent !== text) status.textContent = text;
    }
  }
  document.addEventListener(QUOTE_EVENT, e => paint((e as CustomEvent<State>).detail));
  const initial = (window as Window & { __paperQuoteState?: State }).__paperQuoteState;
  if (initial) paint(initial);
}
