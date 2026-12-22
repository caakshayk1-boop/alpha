import { pnlSummary } from '@askakshay/ui/components/paper-pnl.mjs';
import { realised } from '@tw/autobook.ts';
import { targetsFor } from '@tw/exits.ts';
import { outcomeView } from '@tw/positionstate.ts';
import type { Paper } from '@tw/tracker.ts';
import { openLedgerBasis } from './book-provenance.ts';
import { tw } from './load.ts';

export function paperPnl() {
  const { L, lv, plan } = tw();
  const taken = new Map(plan.taken.map((t) => [t.pick.id, t]));
  const book = lv.lifecycles.filter((p) => p.owner === 'engine');
  const opens = book.filter((p) => p.state === 'open').map((p) => {
    const o = L.outcomes[p.pickId], t = taken.get(p.pickId);
    const paper: Paper | null = t ? { ...t.pick, qty: t.qty, takenAt: t.takenAt, targets: targetsFor(t.pick) } : null;
    const prior = paper ? outcomeView(paper, o) : undefined;
    const basis = openLedgerBasis(o);
    const value = basis.netReady && (!o?.t1Hit || prior?.ladder?.t1Hit) ? prior?.pnl ?? null : null;
    return { id: p.pickId, ...basis, value, qty:prior?.ladder?.qtyLeft ?? (o?.t1Hit ? null : t?.qty ?? null) };
  });
  const exits = book.filter((p) => p.state === 'closed').map((p) => {
    const o = L.outcomes[p.pickId], t = taken.get(p.pickId);
    return { id: p.pickId, day: p.exitDay, value: o && t ? realised(o, t.qty) : null };
  });
  /* closedRows: the same booked values by pick, for the by-engine split (pnl-glance.ts). */
  return { open: pnlSummary(opens), closed: pnlSummary(exits), openRows: new Map(opens.map(({ id, ...mark }) => [id, mark])),
    closedRows: new Map(exits.map(({ id, ...row }) => [id, row])) };
}
