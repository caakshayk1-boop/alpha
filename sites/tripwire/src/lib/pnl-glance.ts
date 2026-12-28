/** P&L at a glance for Tripwire (12 Dec 2026, owner's ask): the paper book's total (open + booked) in rupees and
 *  in R, where it comes from, and the same split by engine. Rupees are paperPnl()'s — the figures the Paper P&L
 *  pair prints — grouped by each position's engine with the same gate (pnlSummary), so a row can be withheld but
 *  never disagree with the headline. R uses the book's own figures: the open book's net R (openBookTotals, part-
 *  profit included) and the closed book's net R (the scoreboard). Win rates are the Record's scorecards', withheld
 *  below the same minimum. The full record's signals are research and are not in this P&L. */
import { pnlSummary } from '@askakshay/ui/components/paper-pnl.mjs';
import { sum } from '@askakshay/ui/components/pnl-glance.mjs';
import { engineScorecards } from '@tw/performance.ts';
import { ENGINES } from '@tw/quant.ts';
import { TICKET } from '@tw/autobook.ts';
import { paperPnl } from './paper-pnl.ts';
import { openBookTotals } from './book-totals.ts';
import { tw, lastDay } from './load.ts';
import { r, longDate } from './fmt.ts';

const fin = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);
const rSum = (vs: (number | null | undefined)[]) => (vs.length && vs.every(fin) ? Math.round(vs.reduce((a, v) => a + v, 0) * 100) / 100 : null);

export interface WinCard { winRate: number | null; qualifying: number; needed: number }
export function winLine(card: WinCard | undefined) {
  if (!card) return { text: '—', note: '' };
  return card.winRate != null
    ? { text: `${card.winRate.toFixed(1)}%`, note: `${card.qualifying} closes under the current rules` }
    : { text: 'Withheld', note: `${card.qualifying} of ${card.needed} closes needed under the current rules` };
}

/** The book's own win rate: closed positions with a positive result, over all its closed positions. 28 Dec 2026: the Tonight
 *  page printed 69% wins while this card printed "Withheld, 24 of 30 closes needed under the current rules" for the same 32
 *  closes; one book now has one win rate everywhere. */
export function bookWin(rs: readonly (number | null | undefined)[]) {
  const n = rs.filter(fin).length, w = rs.filter((x) => fin(x) && x > 0).length;
  return n ? { text: `${Math.round((w / n) * 100)}%`, note: `${w} of ${n} closes won` } : { text: '—', note: 'No closes yet' };
}

let model: ReturnType<typeof build> | undefined;
export const tripwireGlance = () => (model ??= build());
function build() {
  const { L, lv, sb } = tw();
  const pp = paperPnl();
  const bt = openBookTotals({ outcomes: L.outcomes, lifecycles: lv.lifecycles, openRows: pp.openRows, rupees: pp.open });
  const cards = engineScorecards(L, lv);
  const book = lv.lifecycles.filter((x) => x.owner === 'engine' && (x.state === 'open' || x.state === 'closed'));
  const outcomes = L.outcomes as Record<string, { r?: unknown } | undefined>;
  const order = [...cards.filter((c) => c.id !== 'ALL').map((c) => c.id), ...new Set(book.map((x) => x.engine))].filter((id, i, a) => a.indexOf(id) === i);
  const rows = order.map((id) => {
    const mine = book.filter((x) => x.engine === id);
    const opens = mine.filter((x) => x.state === 'open'), closes = mine.filter((x) => x.state === 'closed');
    const open = pnlSummary(opens.map((x) => pp.openRows.get(x.pickId) ?? { day: null, value: null }));
    const booked = pnlSummary(closes.map((x) => pp.closedRows.get(x.pickId) ?? { day: null, value: null }));
    const openR = rSum(opens.map((x) => (pp.openRows.get(x.pickId)?.value != null && fin(outcomes[x.pickId]?.r) ? outcomes[x.pickId]!.r as number : null)));
    const bookedR = rSum(closes.map((x) => x.r));
    const w = bookWin(closes.map((x) => x.r));
    const totalR = opens.length + closes.length === 0 ? null : rSum([openR ?? (opens.length ? null : 0), bookedR ?? (closes.length ? null : 0)]);
    return {
      name: ENGINES.find((e) => e.id === id)?.name ?? id,
      open: { n: open.count, value: open.value, alt: openR != null ? r(openR) : undefined },
      booked: { n: booked.count, value: booked.value, alt: bookedR != null ? r(bookedR) : undefined },
      totalAlt: totalR != null ? r(totalR) : undefined,
      win: w.text, winNote: w.note,
    };
  }).filter((row) => row.open.n + row.booked.n > 0);
  const totalR = bt.netR != null && fin(sb.totalR) ? rSum([bt.netR, sb.totalR]) : null;
  const total = sum(pp.open.value, pp.closed.value);
  const d = lastDay();
  const nOpen = pp.open.count, nClosed = pp.closed.count;
  return {
    asOf: d ? longDate(d.asOf) : null,
    total, totalR,
    open: { n: nOpen, value: pp.open.value, alt: bt.netR != null ? r(bt.netR) : undefined },
    booked: { n: nClosed, value: pp.closed.value, alt: fin(sb.totalR) ? r(sb.totalR) : undefined },
    totalAlt: totalR != null ? `${r(totalR)} on the money at risk` : undefined,
    win: bookWin(book.filter((x) => x.state === 'closed').map((x) => x.r)),
    rows,
    scope: `The paper book only: the ${nOpen + nClosed} positions it has taken (${nOpen} open, ${nClosed} closed). The full record's ${L.picks.length} signals are research observations, measured in R on their own pages; they are not positions and are not in this P&L. Part-profit taken at a first target on a still-open position counts in Open until the position closes. Simulated, no real money.`,
    units: `Rupees from the book's sizing (at most ₹${TICKET.toLocaleString('en-IN')} a position; see Method), after modelled costs and slippage. R is each result divided by the money at risk to its stop at entry: +1R is a gain the size of the planned loss. Win rate counts closed positions only.`,
  };
}
