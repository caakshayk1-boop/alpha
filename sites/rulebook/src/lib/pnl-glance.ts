/** P&L at a glance for Rulebook (12 Dec 2026, owner's ask): the total (open + booked), where it comes from,
 *  and the same split by screen. Every amount is paperPnl()'s — the same dated values the Paper P&L pair prints —
 *  grouped by each entry's screen with the same gates (closeOpenSummary for open, pnlSummary for booked), so a
 *  row's total can be withheld but never disagree with the headline. Win counts come from the ledger's own
 *  aggregates. The change since the previous close is the filed ledger's equity change, and is shown only
 *  when today's filed equity agrees with the headline to the paisa. */
import { pnlSummary } from '@askakshay/ui/components/paper-pnl.mjs';
import { sum } from '@askakshay/ui/components/pnl-glance.mjs';
import { ledger } from '@rb/data.ts';
import { agg, dmy } from '@rb/view.ts';
import { ACTIVE_SCREENS as SCREENS } from '@rb/screens.ts';
import { SMALL_N } from '@rb/ledger.ts';
import { paperPnl } from './paper-pnl.ts';
import { closeOpenSummary } from './record-trust.ts';
import { pct, rs } from './fmt.ts';

export interface WinLine { text: string; note: string }
export function winLine(nClosed: number | null | undefined, winRate: number | null | undefined, smallN = SMALL_N): WinLine {
  if (!nClosed || winRate == null || !Number.isFinite(winRate)) return { text: 'No closes yet', note: 'Counted once a trade closes' };
  const wins = Math.round(winRate * nClosed);
  return { text: `${wins} of ${nClosed} won`, note: nClosed < smallN ? `${Math.round(winRate * 100)}% · too few closes to judge (under ${smallN})` : `${Math.round(winRate * 100)}%` };
}

let model: ReturnType<typeof build> | undefined;
export const rulebookGlance = () => (model ??= build());
function build() {
  const L = ledger(), m = paperPnl();
  const capital = L.config.capital ?? null;
  const total = sum(m.open.value, m.closed.value);
  const share = total != null && capital ? (total * 100) / capital : null;
  const rows = SCREENS.map((s) => {
    const open = closeOpenSummary(L.as_of, m.rows.open.filter((x) => x.screen === s.id));
    const booked = pnlSummary(m.rows.closed.filter((x) => x.screen === s.id));
    const a = agg(L, s.id), w = winLine(a?.n_closed, a?.win_rate);
    return { name: s.name, open: { n: open.count, value: open.value }, booked: { n: booked.count, value: booked.value }, win: w.text, winNote: w.note };
  }).filter((row) => row.open.n + row.booked.n > 0);
  const all = agg(L, 'all');
  const filed = L.book_days.filter((d) => d.screen_id === 'all').sort((a, b) => a.date.localeCompare(b.date));
  const today = filed.at(-1), prev = filed.at(-2);
  const day = today && prev && today.date === L.as_of && total != null && Math.round(today.equity * 100) === Math.round(total * 100)
    ? { value: sum(today.equity, -prev.equity), label: `Against the close of ${dmy(prev.date)}, filed ledger` } : null;
  const nOpen = m.open.count, nClosed = m.closed.count;
  const firstDay = L.book_days.map((d) => d.date).sort()[0] ?? null;
  return {
    asOf: L.as_of ? dmy(L.as_of) : null,
    total, share,
    open: { n: nOpen, value: m.open.value },
    booked: { n: nClosed, value: m.closed.value },
    totalAlt: share != null && capital ? `${pct(share, 2)} of the ${rs(capital)} paper account` : undefined,
    day,
    win: winLine(all?.n_closed, all?.win_rate),
    rows,
    scope: `Every entry the paper book has taken${firstDay ? ` since ${dmy(firstDay)}` : ''}: ${nOpen} still open and ${nClosed} closed. Open is each entry's result at the ledger close after buy charges, not yet booked; future sell charges are not in it. Booked is the result of closed entries after buy and sell charges. Simulated, no real money.`,
    units: `Rupees on a ${capital ? rs(capital) : 'fixed'} paper account${L.config.ticket ? `, ${rs(L.config.ticket)} an entry` : ''}. The percentage is the total as a share of the starting capital. Win rate counts closed entries only.`,
  };
}
