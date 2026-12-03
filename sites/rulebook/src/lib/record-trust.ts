import { pnlSummary } from '../../../packages/ui/src/components/paper-pnl.mjs';
import { evaluate, r2 } from '../../../../apps/lockedfree/src/lib/accounting.ts';
import { maxDrawdown } from '../../../../apps/lockedfree/src/lib/view.ts';
import { covered, nextSession } from '../../../../apps/lockedfree/src/lib/calendar.ts';
import type { Ledger, Pick } from '../../../../apps/lockedfree/src/lib/ledger.ts';

/** Keep every open entry in the denominator; never sum marks from different closes. */
export function closeOpenSummary(closeDay: string | null, rows: ReadonlyArray<{ day: string | null; value: number | null }>) {
  return pnlSummary(rows.map((row) => ({ day: closeDay, value: row.day === closeDay ? row.value : null })));
}

type DatedMark = { id: string; mark: number | null; markDay: string | null };
export function reconcileAccount(ledger: Ledger, marks: readonly DatedMark[]) {
  const start = ledger.config.capital;
  if (!start || !ledger.as_of) return null;
  const day = ledger.book_days.find((d) => d.screen_id === 'all' && d.date === ledger.as_of);
  const byId = new Map(marks.map((m) => [m.id, m]));
  let cash = start, openCost = 0, open = 0, covered = 0, markedValue = 0;
  let charges = 0, roundedRealised = 0, roundedUnrealised = 0;
  for (const p of ledger.picks) {
    if (p.status !== 'open' && p.status !== 'closed') continue;
    let quantity = 0, remainingCost = 0;
    for (const f of p.fills) {
      const cost = f.price * f.qty, fee = (f.charges ?? []).reduce((n, c) => n + c.amount, 0);
      charges += fee;
      if (f.side === 'buy') { cash -= cost + fee; quantity += f.qty; remainingCost += cost; }
      else { cash += cost - fee; remainingCost *= quantity > 0 ? (quantity - f.qty) / quantity : 0; quantity -= f.qty; }
    }
    if (p.status === 'open') {
      open++; openCost += remainingCost;
      const mark = byId.get(p.id);
      if (mark?.markDay === ledger.as_of && mark.mark != null && Number.isFinite(mark.mark) && mark.mark > 0 && quantity > 0 && p.stop != null) {
        covered++; markedValue += quantity * mark.mark;
        const result = evaluate(p.fills, p.stop, mark.mark);
        roundedUnrealised += result.unrealised; roundedRealised += result.realised;
      }
    } else if (p.stop != null) roundedRealised += evaluate(p.fills, p.stop, null).realised;
  }
  const equity = covered === open ? r2(cash + markedValue) : null;
  const filedEquity = day ? r2(start + day.realised + day.unrealised) : null;
  const diff = equity == null || filedEquity == null ? null : r2(equity - filedEquity);
  const exact = diff === 0 && !!day && day.open_n === open && r2(day.equity) === r2(day.realised + day.unrealised)
    && r2(day.realised) === r2(roundedRealised) && r2(day.unrealised) === r2(roundedUnrealised);
  return { start, date: ledger.as_of, cash: r2(cash), openCost: r2(openCost), markedValue: equity === null ? null : r2(markedValue), open, covered,
    charges: r2(charges), equity, filedEquity, diff, status: equity === null || !day ? 'missing' : exact ? 'tied' : 'review',
    bookedNet: day?.realised ?? null, openNet: day?.unrealised ?? null };
}

export function drawdownSummary(ledger: Ledger) {
  const days = ledger.book_days.filter((d) => d.screen_id === 'all').sort((a, b) => a.date.localeCompare(b.date));
  const start = ledger.config.capital;
  if (!days.length || !start) return null;
  const latest = days.at(-1)!;
  const earlierPeak = days.reduce((peak, day) => Math.max(peak, day.equity), 0);
  const worstRupees = maxDrawdown(ledger);
  return { latestDate: latest.date, currentPp: (latest.equity - earlierPeak) * 100 / start,
    worstPp: worstRupees * 100 / start, worstRupees };
}

/** Display a verified small positive ratio without turning it into no gains. */
export function closeDisplay(pick: Pick) {
  const buys = pick.fills.filter((f) => f.side === 'buy'), sells = pick.fills.filter((f) => f.side === 'sell');
  const qty = buys.reduce((n, f) => n + f.qty, 0), sold = sells.reduce((n, f) => n + f.qty, 0);
  if (!qty || qty !== sold || pick.stop == null) return null;
  const basis = buys.reduce((n, f) => n + f.qty * f.price, 0), proceeds = sells.reduce((n, f) => n + f.qty * f.price, 0);
  const booked = evaluate(pick.fills, pick.stop, null);
  return { basis, sold, avgBuy: basis / qty, avgSell: proceeds / sold, firstDay: buys[0].date, lastDay: sells.at(-1)!.date,
    grossPct: (proceeds / basis - 1) * 100, net: booked.realised, r: booked.initialRisk > 0 ? booked.realised / booked.initialRisk : null };
}
export function profitFactorText(nets: readonly number[]) {
  if (!nets.length) return '—';
  const gains = nets.reduce((n, x) => n + Math.max(x, 0), 0), losses = nets.reduce((n, x) => n - Math.min(x, 0), 0);
  if (!losses) return gains > 0 ? 'No losses yet' : '—';
  const ratio = gains / losses;
  return ratio > 0 && ratio < 0.01 ? '<0.01×' : `${ratio.toFixed(2)}×`;
}
export function riskMultipleText(r: number | null) {
  if (r == null || !Number.isFinite(r)) return '—';
  if (r !== 0 && Math.abs(r) < 0.01) return r < 0 ? '−<0.01 R' : '+<0.01 R';
  return `${r > 0 ? '+' : r < 0 ? '−' : ''}${Math.abs(r).toFixed(2)} R`;
}
/** Do not count missing ledger sessions or claim an uncovered calendar can detect gaps. */
export function missingBookSessions(ledger: Ledger): string[] | null {
  const days = [...new Set(ledger.book_days.filter(d => d.screen_id === 'all').map(d => d.date))].sort();
  if (days.length < 2) return [];
  const first = days[0], last = days.at(-1)!;
  if (!covered(first) || !covered(last)) return null;
  const recorded = new Set(days), missing: string[] = [];
  for (let d = nextSession(first); d < last; d = nextSession(d)) if (!recorded.has(d)) missing.push(d);
  return missing;
}
