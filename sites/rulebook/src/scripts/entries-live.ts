// The current paper row uses the ledger's own arithmetic, without writing to its record.
import { liveMark } from '@rb/livecalls.ts';
import { glowPrice, phaseNote, quoteStamp } from '@askakshay/ui/nse-quotes';
import { attachTradeQuotes } from '@askakshay/ui/trade-quotes';
import { dir, pct, px, rsSigned } from '../lib/fmt.ts';
const rows = [...document.querySelectorAll<HTMLTableRowElement>('tr[data-live][data-entry]')].map(tr => {
  const cells = ['last', 'gross', 'gpct', 'net'].map(k => tr.querySelector<HTMLElement>(`[data-c="${k}"]`)!);
  const saved = cells.map(el => ({ className: el.className, text: el.textContent ?? '' }));
  return { tr, cells, saved, lastPrice: null as number | null };
});
const stamp = document.querySelector<HTMLElement>('[data-live-stamp]');
const baseline = stamp?.textContent ?? '';
attachTradeQuotes('rulebook', ({quotes, phase, session}: {
  quotes: Map<string, {px: number, t: number}>; phase: string; session: string
}) => {
  let count = 0;
  for (const row of rows) {
    const {tr, saved, cells} = row;
    const q = quotes.get(tr.dataset.live!);
    const m = q && (!tr.dataset.close || session > tr.dataset.close) && liveMark(Number(tr.dataset.qty), Number(tr.dataset.entry), q.px);
    if (!q || !m) {
      if (row.lastPrice != null) cells.forEach((el, i) => { el.className = saved[i].className; el.textContent = saved[i].text; });
      row.lastPrice = null;
      tr.classList.remove('is-live');
      continue;
    }
    const [last, gross, gpct, net] = cells;
    const figures = [saved[1].className, saved[2].className, saved[3].className];
    let price = last.querySelector('[data-entry-figure]') as HTMLElement | null;
    let time = last.querySelector('[data-entry-at]');
    if (!price || !time) {
      price = document.createElement('span'); price.dataset.entryFigure = '';
      time = document.createElement('small'); (time as HTMLElement).dataset.entryAt = ''; time.className = 'asof';
      last.replaceChildren(price, time);
    }
    price.textContent = px(q.px); time.textContent = 'Delayed · ' + quoteStamp(q.t);
    glowPrice(price, row.lastPrice, q.px);
    row.lastPrice = q.px;
    ([{el: gross, text: rsSigned(m.gross), value: m.gross}, {el: gpct, text: pct(m.grossPct, 2), value: m.grossPct}, {el: net, text: rsSigned(m.net), value: m.net}]).forEach((x, i) => {
      x.el.className = figures[i]; x.el.classList.remove('up', 'down', 'flat'); x.el.classList.add(dir(x.value)); x.el.textContent = x.text;
    });
    tr.classList.add('is-live'); count++;
  }
  if (stamp && rows.length) stamp.textContent = phase === 'closed' ? baseline : count
    ? `${count} of ${rows.length} rows use delayed prices; the others show their ledger marks. ${phaseNote(phase)}`
    : 'Delayed quotes are unavailable for these entries. Every row shows its dated ledger mark.';
});
