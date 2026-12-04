/** Item 0r Fix 4 — the ST-TRAIL shadow replay. The live Short-Term ladder moves its stop to the fill when Target 1
 *  fills and never further; the 2 Dec audit asked what a trailing stop would have done to the same trades (the live
 *  book's break-even exits averaged +0.49R against a +1.02R hold-to-Target-2 counterfactual). This replay answers
 *  that question on paper only: it is the tracker's ladder, bar for bar — same entry, same gap rules, same cautious
 *  in-bar ordering, same costs — with ONE difference: once Target 1 has filled, the stop in force for each session
 *  is the higher of the fill and the PRIOR session's low. It never moves down, and it never applies before Target 1.
 *  Nothing here writes to the live book: the ledger records these trades under their own engine name (ST-TRAIL) and
 *  every summary, book and observation excludes them (ledger.ts SHADOW_ENGINES). */
import { evaluatePaper, rebase, GAP_SKIP_PCT, SLIPPAGE_PCT, type Bar, type Paper, type View } from './tracker.ts';
import { ladderPrices } from './exits.ts';

const r2 = (x: number) => Math.round(x * 100) / 100;

export function evaluateTrail(p0: Paper, bars: readonly Bar[] | null, costRoundTripPct: number): View {
  // No ladder, no variant: the trail only exists after Target 1, so a position without targets replays plainly.
  if (!p0.targets || !(p0.targets.t1R > 0) || !(p0.targets.t2R > p0.targets.t1R)) return evaluatePaper(p0, bars, null, costRoundTripPct);
  const base: View = { id: p0.id, status: 'waiting', sessions: 0, left: p0.horizon, mark: null, markKind: null, pnl: null, r: null, pct: null };
  if (!bars || !bars.length) return base;
  const rb = rebase(p0, bars); const p = rb.p; base.signal = p.ref; base.adjFactor = rb.factor; base.basis = rb.verified ? 'verified' : 'unverified';
  const i0 = bars.findIndex((b) => b.t > p.takenAt);
  if (i0 < 0) return { ...base, status: 'pending' };
  const first = bars[i0];
  const fill = r2(first.o * (1 + SLIPPAGE_PCT / 100));
  if (first.o > p.ref * (1 + GAP_SKIP_PCT / 100)) return { ...base, status: 'skipped', skipReason: `Opened ${(((first.o / p.ref) - 1) * 100).toFixed(2)}% above the signal close (limit ${GAP_SKIP_PCT}%)` };
  if (first.o <= p.stop) return { ...base, status: 'skipped', skipReason: 'Opened at or below the stop' };
  const risk = fill - p.stop;
  if (!(risk > 0) || !p.targets) return evaluatePaper(p, bars, null, costRoundTripPct);
  const { t1: T1, t2: T2 } = ladderPrices(fill, p.stop, p.targets.t1R, p.targets.t2R);
  const q1 = Math.floor(p.qty / 2); let left = p.qty; let stop = p.stop; let booked = 0; let t1Hit = false, t2Hit = false; let t1T: number | undefined, t1Px: number | undefined;
  const fees = (costRoundTripPct / 100) * fill * p.qty;
  const view = (status: 'open' | 'closed', mark: number, exitT: number | undefined, reason: string, sessions: number, market: boolean, gap = false): View => {
    const slip = market ? (SLIPPAGE_PCT / 100) * mark * left : 0;
    const pnl = booked + (mark - fill) * left - fees - slip;
    const ladder = { t1: T1, t2: T2, t1Hit, t2Hit, booked: r2(booked), qtyLeft: status === 'closed' ? 0 : left, stop: r2(stop), ...(t1Hit ? { t1T, t1Px } : {}) };
    return { ...base, status, entry: r2(fill), entryT: first.t, ...(status === 'closed' ? { exit: r2(mark), exitT, reason, left: 0, markKind: 'close' as const, stopGap: gap } : { left: Math.max(0, p.horizon - sessions), markKind: null }),
      sessions, mark: r2(mark), pnl: r2(pnl), r: r2(pnl / (risk * p.qty)), pct: r2((pnl / (fill * p.qty)) * 100), ladder };
  };
  let sessions = 0;
  for (let i = i0; i < bars.length; i++) {
    const b = bars[i]; sessions++;
    // THE difference from the live ladder: after Target 1, each session's stop trails at the prior session's low.
    if (t1Hit && i > i0) stop = Math.max(stop, bars[i - 1].l);
    const mkt = (px: number, why: string, gap = false) => {
      let reason = why;
      if (why.startsWith('Stop') && t1Hit) reason = stop > fill + 0.005 ? (gap ? 'Trailing stop (gapped through) after Target 1' : 'Trailing stop after Target 1') : 'Stopped at break-even after Target 1';
      return view('closed', px, b.t, reason, sessions, true, gap);
    };
    if (i !== i0 && b.o <= stop) return mkt(b.o, 'Stop (gapped through)', true);
    if (b.l <= stop) return mkt(stop, 'Stop');
    const justT1 = !t1Hit && b.h >= T1;
    if (justT1) { const px = Math.max(T1, b.o); if (q1 > 0) { booked += (px - fill) * q1; left -= q1; } t1Hit = true; t1T = b.t; t1Px = r2(px); stop = Math.max(stop, fill); }
    if (t1Hit && b.h >= T2 && (!justT1 || b.o >= T2)) { const px = Math.max(T2, b.o); booked += (px - fill) * left; t2Hit = true; left = 0; const pnl = booked - fees;
      return { ...base, status: 'closed', entry: r2(fill), entryT: first.t, exit: r2(px), exitT: b.t, reason: 'Target 2', sessions, left: 0, mark: r2(px), markKind: 'close', pnl: r2(pnl), r: r2(pnl / (risk * p.qty)), pct: r2((pnl / (fill * p.qty)) * 100), ladder: { t1: T1, t2: T2, t1Hit, t2Hit, booked: r2(booked), qtyLeft: 0, stop: r2(stop), t1T, t1Px, t2T: b.t, t2Px: r2(px) } }; }
    if (!b.forming && sessions >= p.horizon) return mkt(b.c, `Time exit after ${p.horizon} sessions`);
  }
  const last = bars[bars.length - 1];
  const v = view('open', last.c, undefined, '', sessions, true); v.markKind = 'close'; return v;
}
