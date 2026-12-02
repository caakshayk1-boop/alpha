import { pnlSummary } from '@askakshay/ui/components/paper-pnl.mjs';
import { realised } from '@tw/autobook.ts';
import { targetsFor } from '@tw/exits.ts';
import { outcomeView } from '@tw/positionstate.ts';
import type { Paper } from '@tw/tracker.ts';
import { tw } from './load.ts';

export function paperPnl() {
  const { L, lv, plan } = tw();
  const taken = new Map(plan.taken.map((t) => [t.pick.id, t]));
  const book = lv.lifecycles.filter((p) => p.owner === 'engine');
  const opens = book.filter((p) => p.state === 'open').map((p) => {
    const o = L.outcomes[p.pickId], t = taken.get(p.pickId);
    const paper: Paper | null = t ? { ...t.pick, qty: t.qty, takenAt: t.takenAt, targets: targetsFor(t.pick) } : null;
    const prior = paper ? outcomeView(paper, o) : undefined;
    // A partial target whose price is missing cannot be repriced safely.
    const hasPartialBasis = !o?.t1Hit || (prior?.ladder?.t1Hit && Number.isFinite(o.t1Px) && o.t1Px! > 0);
    const markDay = o?.markDay ?? null;
    const hasMark = Number.isFinite(prior?.mark) && prior!.mark! > 0;
    return { day: hasMark ? markDay : null, value: hasMark ? prior?.pnl ?? null : null,
      input: { id: p.pickId, sym: p.sym, markDay, entryDay: o?.entryDay ?? null, cost: L.cost,
        paper: paper ? { qty: paper.qty, stop: paper.stop } : null,
        prior: hasPartialBasis && prior ? { status: prior.status, entry: prior.entry, mark: prior.mark, r: prior.r, ladder: prior.ladder ? { qtyLeft: prior.ladder.qtyLeft, booked: prior.ladder.booked } : null } : null } };
  });
  const exits = book.filter((p) => p.state === 'closed').map((p) => {
    const o = L.outcomes[p.pickId], t = taken.get(p.pickId);
    return { day: p.exitDay, value: o && t ? realised(o, t.qty) : null };
  });
  return { open: pnlSummary(opens), closed: pnlSummary(exits), inputs: opens.map((o) => o.input) };
}
