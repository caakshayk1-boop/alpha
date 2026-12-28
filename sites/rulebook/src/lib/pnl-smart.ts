/** Smart P&L for Rulebook (24 Dec 2026, owner's ask). Every figure is one the site already files or prints: the open and booked
 *  totals and the per-entry values behind them are paperPnl()'s (the Paper P&L pair), the screens are the glance's rows, the curve
 *  is the ledger's own filed book_days for the whole book (realised + open after charges, close by close), and the deepest fall
 *  is checked against the ledger's own max_drawdown aggregate. Hit rate and the average result in R are the ledger's aggregates.
 *  pnl-smart.mjs only arranges them and checks each arrangement back to its parts. */
import { smartPnl, brief } from '@askakshay/ui/components/pnl-smart.mjs';
import { sum } from '@askakshay/ui/components/pnl-glance.mjs';
import { ledger } from '@rb/data.ts';
import { agg, dmy } from '@rb/view.ts';
import { ACTIVE_SCREENS as SCREENS } from '@rb/screens.ts';
import { paperPnl } from './paper-pnl.ts';
import { rulebookGlance } from './pnl-glance.ts';

const symOf = (id: string) => id.split(':')[1] ?? id;
const screenName = (id: string) => SCREENS.find((s) => s.id === id)?.name ?? id;

let model: ReturnType<typeof build> | undefined;
export const rulebookSmart = () => (model ??= build());
function build() {
  const L = ledger(), m = paperPnl(), g = rulebookGlance();
  const filed = L.book_days.filter((d) => d.screen_id === 'all' && (!L.as_of || d.date <= L.as_of)).sort((a, b) => a.date.localeCompare(b.date));
  const all = agg(L, 'all');
  const exp = all?.expectancy_r ?? null;
  const start = L.benchmark_start, last = filed.at(-1);
  const bench = start?.close && last?.benchmark_close ? { from: start.date, to: last.date, pct: Math.round(((last.benchmark_close - start.close) / start.close) * 10000) / 100 } : null;
  const v = smartPnl({
    asOf: L.as_of, capital: L.config.capital ?? null,
    open: g.open, booked: g.booked,
    positions: [
      ...m.rows.open.map((x) => ({ id: x.id, sym: symOf(x.id), group: screenName(x.screen), state: 'open', value: x.value })),
      ...m.rows.closed.map((x) => ({ id: x.id, sym: symOf(x.id), group: screenName(x.screen), state: 'closed', value: x.value })),
    ],
    groups: g.rows.map((r) => ({ name: r.name, total: sum(r.open.value, r.booked.value) })),
    curve: { kind: 'total', unit: '₹', label: 'Filed ledger, realised + open after charges, close by close', points: filed.map((d) => ({ date: d.date, value: d.equity })),
      target: g.total, filedMax: all && Number.isFinite(all.max_drawdown) ? all.max_drawdown : undefined, checkLabel: 'The filed ledger ends at the total shown' },
    day: g.day,
    hit: g.win,
    edge: all && typeof exp === 'number' && Number.isFinite(exp) ? { label: 'Average closed trade', value: `${exp > 0 ? '+' : exp < 0 ? '−' : ''}${Math.abs(exp).toFixed(2)}R`, note: `The ledger's expectancy over ${all.n_closed} closes, in units of the risk to the stop` } : null,
    bench,
  });
  return { v, asOfText: L.as_of ? dmy(L.as_of) : null, brief: brief(v, { site: 'lockedfree', name: 'Rulebook', href: 'https://lockedfree.askakshay.com/calls/#paper-pnl' }) };
}
