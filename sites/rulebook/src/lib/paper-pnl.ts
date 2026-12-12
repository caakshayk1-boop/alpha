import { pnlSummary } from '@askakshay/ui/components/paper-pnl.mjs';
import { evaluate } from '@rb/accounting.ts';
import { ledgerOpenMark } from '@rb/paper-mark.ts';
import { closeOpenSummary } from './record-trust.ts';
import { ledger, markFn, prices } from '@rb/data.ts';
import type { Pick } from '@rb/ledger.ts';

let model: ReturnType<typeof buildPaperPnl> | undefined;
export const paperPnl = () => (model ??= buildPaperPnl());
function buildPaperPnl() {
  const L = ledger(), mark = markFn();
  const fromDay = (p: Pick, price: number) => {
    const latest = (prices(p.symbol) ?? []).filter((b) => b.date <= (L.as_of ?? '') && b.date >= p.fills[0].date).sort((a, b) => a.date.localeCompare(b.date)).at(-1);
    return latest?.c === price ? latest.date : null;
  };
  const opens = L.picks.filter((p) => p.status === 'open').map((p) => {
    const price = mark(p.symbol), valid = price != null && Number.isFinite(price) && price > 0 && p.fills.length > 0 && p.stop != null;
    const day = valid ? fromDay(p, price) : null;
    const input = { id: p.id, sym: p.symbol, markDay: day, entryDay: p.fills[0]?.date ?? null, stop: p.stop, fills: p.fills, mark: price };
    return { id: p.id, screen: p.screen_id, day, value: ledgerOpenMark(input)?.net ?? null, input };
  });
  const exits = L.picks.filter((p) => p.status === 'closed').map((p) => {
    const day = p.fills.filter((f) => f.side === 'sell').map((f) => f.date).sort().at(-1) ?? null;
    return { id: p.id, screen: p.screen_id, day, value: day && p.stop != null ? evaluate(p.fills, p.stop, null).realised : null };
  });
  /* rows: the same per-entry values behind the two totals, with each entry's screen, for the by-screen split (pnl-glance.ts). */
  return { day: L.as_of, open: closeOpenSummary(L.as_of, opens), closed: pnlSummary(exits), inputs: opens.map((o) => o.input),
    rows: { open: opens.map(({ id, screen, day, value }) => ({ id, screen, day, value })), closed: exits } };
}
