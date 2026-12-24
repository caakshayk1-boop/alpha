/** Smart P&L for Tripwire (24 Dec 2026, owner's ask). Every figure is one the site already prints: rupees are paperPnl()'s (the
 *  Paper P&L pair) per book position, grouped by engine as the glance does; R is the glance's (open book net R + the scoreboard's
 *  closed R). The ledger records exits, not daily marks, so the curve is the scoreboard's own closed-book curve in R (exit order),
 *  checked to end at the closed R shown, and its deepest fall checked against the scoreboard's drawdown. There is no filed daily
 *  total, so instead of a change since the previous close this shows what was booked at the latest close. */
import { smartPnl, brief } from '@askakshay/ui/components/pnl-smart.mjs';
import { sum } from '@askakshay/ui/components/pnl-glance.mjs';
import { ENGINES } from '@tw/quant.ts';
import { paperPnl } from './paper-pnl.ts';
import { tripwireGlance } from './pnl-glance.ts';
import { tw, lastDay } from './load.ts';

const fin = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);
const engineName = (id: string) => ENGINES.find((e) => e.id === id)?.name ?? id;

let model: ReturnType<typeof build> | undefined;
export const tripwireSmart = () => (model ??= build());
function build() {
  const { L, lv, sb } = tw();
  const pp = paperPnl(), g = tripwireGlance();
  const asOf = lastDay()?.asOf ?? null;
  const outcomes = L.outcomes as Record<string, { r?: unknown } | undefined>;
  const book = lv.lifecycles.filter((x) => x.owner === 'engine' && (x.state === 'open' || x.state === 'closed'));
  const positions = book.map((x) => {
    const row = x.state === 'open' ? pp.openRows.get(x.pickId) : pp.closedRows.get(x.pickId);
    const r = x.state === 'closed' ? x.r : outcomes[x.pickId]?.r;
    return { id: x.pickId, sym: x.sym, group: engineName(x.engine), state: x.state as 'open' | 'closed', value: row?.value ?? null, r: fin(r) ? r : undefined, day: row?.day ?? null };
  });
  const bookedToday = positions.filter((p) => p.state === 'closed' && p.day === asOf);
  const todayValue = sum(...bookedToday.map((p) => p.value as number));
  const curve = (sb.curve as { points?: { day: string; cum: number }[] } | null)?.points ?? [];
  const dd = sb.drawdown as { r?: number; from?: string; to?: string } | null;
  const v = smartPnl({
    asOf, capital: null,
    open: g.open, booked: g.booked,
    positions,
    groups: g.rows.map((r) => ({ name: r.name, total: sum(r.open.value, r.booked.value) })),
    curve: curve.length ? { kind: 'booked', unit: 'R', label: 'Closed book in R, in exit order (the ledger files exits, not daily marks)',
      points: curve.map((p) => ({ date: p.day, value: p.cum })), target: sb.totalR, filedMax: fin(dd?.r) ? dd!.r : undefined,
      checkLabel: 'The closed-book curve ends at the booked R shown' } : undefined,
    day: bookedToday.length && todayValue != null ? { value: todayValue, label: `${bookedToday.length} ${bookedToday.length === 1 ? 'position' : 'positions'} closed on ${g.asOf ?? 'the latest close'}` } : null,
    hit: g.win,
    edge: fin(sb.expectancy) ? { label: 'Average closed trade', value: `${sb.expectancy > 0 ? '+' : sb.expectancy < 0 ? '−' : ''}${Math.abs(sb.expectancy).toFixed(2)}R`, note: `The scoreboard's expectancy over ${sb.n} closes` } : null,
    r: { total: g.totalR, open: null, booked: fin(sb.totalR) ? sb.totalR : null },
  });
  return { v, asOfText: g.asOf, brief: brief(v, { site: 'tripwire', name: 'Tripwire', href: 'https://tripwire.askakshay.com/book/' }) };
}
