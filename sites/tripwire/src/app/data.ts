/* Tripwire app: the build-time snapshot the app island starts from. Every figure comes from Tripwire's own modules
   (the same ones the Control Room, the Book and the Record read); this file only gathers them into one plain object. */
import { datedMove } from '@askakshay/ui/components/price-list.ts';
import { lastClose } from '../lib/display-prices.ts';
import { paperPnl } from '../lib/paper-pnl.ts';
import { tw, lastDay, signals, universe } from '../lib/load.ts';
import { nextSession } from '@tw/calendar.ts';
import { buildTodayQueue } from '../lib/today-queue.ts';
import { bookDepth } from '../lib/guardrail-facts.ts';
import { ENGINES, SIGNAL_ENGINES } from '@tw/quant.ts';
import { targetsFor } from '@tw/exits.ts';
import { reviewFacts, tripwireReview } from '../lib/review.ts';
import { tripwireSmart } from '../lib/pnl-smart.ts';
import { liveR, type TwData, type OpenPos, type ClosedPos } from './logic.ts';

const ladder = (p: Parameters<typeof targetsFor>[0]) => { const t = targetsFor(p); return { t1R: t?.t1R ?? null, t2R: t?.t2R ?? null }; };

export function appData(): TwData {
  const { L, plan, lv, sb } = tw(); const d = lastDay();
  const swing = signals();
  const g = swing?.gate && typeof swing.gate.on === 'boolean' ? swing.gate : null;
  const engineName = (id: string) => ENGINES.find((e) => e.id === id)?.name ?? id;
  const book = lv.lifecycles.filter((x) => x.owner === 'engine');
  const pickOf = new Map(L.picks.map((p) => [p.id, p]));
  const names = new Map((universe()?.rows ?? []).map(([s, , c]) => [s, c]));
  const nextDay = d ? nextSession(d.asOf) : null;
  const q = d && nextDay ? buildTodayQueue({ day: d, nextDay, log: plan.log, lifecycles: book, outcomes: L.outcomes, picksById: new Map(L.picks.map((p) => [p.id, p])), taken: plan.taken, engineName }) : null;
  const queued = new Map<string, number>();
  for (const grp of q?.groups ?? []) for (const it of grp.items) queued.set(it.engine, (queued.get(it.engine) ?? 0) + 1);

  const {openRows}=paperPnl();
  const open: OpenPos[] = book.filter((x) => x.state === 'open').map((x) => {
    const p = pickOf.get(x.pickId)!; const o = L.outcomes[x.pickId] ?? ({} as Record<string, never>);
    const entry = typeof o.entry === 'number' ? o.entry : p.ref;
    const mark = typeof o.mark === 'number' ? o.mark : null;
    const lad = ladder(p), t1Hit = !!o.t1Hit;
    const priceRow=openRows.get(x.pickId);
    return { closeMove:datedMove(lastClose(p.sym),mark,o.markDay), qty:priceRow?.qty??null, net:priceRow?.value??null, id: x.pickId, sym: p.sym, name: names.get(p.sym) ?? p.sym, engine: p.engine, asOf: p.asOf, entryDay: o.entryDay ?? null, entry, stop: p.stop, horizon: p.horizon,
      left: typeof o.sessions === 'number' ? p.horizon - o.sessions : null, mark, markDay: o.markDay ?? null, r: liveR({ entry, stop: p.stop, t1Hit, ...lad }, mark), t1Hit, ...lad };
  }).sort((a, b) => (a.left ?? 9999) - (b.left ?? 9999) || a.sym.localeCompare(b.sym));

  const closedAll: ClosedPos[] = book.filter((x) => x.state === 'closed' && typeof x.r === 'number' && x.exitDay)
    .map((x) => ({ sym: x.sym, engine: x.engine, exitDay: x.exitDay!, r: x.r! }))
    .sort((a, b) => b.exitDay.localeCompare(a.exitDay) || a.sym.localeCompare(b.sym));
  const curve: { d: string; r: number }[] = []; let run = 0;
  for (const c of [...closedAll].reverse()) { run = Math.round((run + c.r) * 100) / 100; const last = curve.at(-1); if (last && last.d === c.exitDay) last.r = run; else curve.push({ d: c.exitDay, r: run }); }

  const decided = book.filter((x) => x.state === 'closed' || x.state === 'open' || x.state === 'awaiting').length;
  let deployedInr: number | null = null;
  try { deployedInr = bookDepth().concentration.totalDeployedInr ?? null; } catch { deployedInr = null; }

  const rf = reviewFacts(L, plan);
  return {
    prices:L.picks.filter(p=>d && p.asOf===d.asOf).map(p=>({...lastClose(p.sym),engine:p.engine})),
    asOf: d?.asOf ?? null, ledgerUpdated: L.updated ?? null, nextDay,
    gate: g ? { on: g.on, date: g.date, passed: g.passed, checks: g.checks } : null,
    gateUpdated: swing?.generated ?? null,
    book: { totalR: sb.totalR, closes: sb.n, closedN: book.filter((x) => x.state === 'closed').length, decided, open: lv.open, awaiting: book.filter((x) => x.state === 'awaiting').length, deployedInr, winRate: sb.winRate, expectancy: sb.expectancy, needed: sb.needed },
    engines: SIGNAL_ENGINES.map((e) => { const ln = sb.engines.find((x) => x.engine === e.id); return { id: e.id, name: e.name, line: e.line, horizon: e.horizon, queued: queued.get(e.id) ?? 0, n: ln?.n ?? 0, totalR: ln?.totalR ?? null, winRate: ln?.winRate ?? null, avgR: ln?.avgR ?? null }; }),
    queue: (q?.groups ?? []).map((grp) => ({ id: grp.id, title: grp.title, items: grp.items, notes: grp.notes })),
    review: tripwireReview(rf),
    pnl: tripwireSmart().brief,
    /* The rule race (29 Dec 2026): each active rule's book P&L in rupees, closed and open, from the same review facts the
       two-month review prints, so the home's head-to-head and the review can never disagree. */
    race: SIGNAL_ENGINES.map((e) => { const b = rf.book[e.id]; return { id: e.id, name: e.name, closed: b?.closed ?? 0, wins: b?.wins ?? 0, realisedInr: b?.realisedInr ?? 0, openInr: b?.openInr ?? 0, open: b?.open ?? 0, deployedInr: b?.deployedInr ?? 0 }; }),
    sizeInr: rf.sizeInr ?? null, slots: rf.slots ?? null,
    open, closed: closedAll, curve,
  };
}
