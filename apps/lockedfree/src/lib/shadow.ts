/** The Rulebook's shadow exits (28 Dec 2026, owner: "do all" after the two-month review). Recorded beside the live rules, never traded:
 *  every entry the active screens open from SHADOW_FROM on is replayed on its daily closes under one changed exit, and its result is set
 *  beside the live result of the same entry.
 *    target-10  the profit target is 10% for every screen; the stop, the drop exit and the one-month limit are the live rule's
 *    trail-12   the stop trails 12% below the highest close for every screen; the target, the drop exit and the limit are the live rule's
 *    no-drop    the position is kept when the screen drops it; the live stop, target and one-month limit still end it (added the same day)
 *    target-10-trail-12  both of the above, and the position is kept when the screen drops it (the stop, target and one-month limit still end it)
 *  Close-based (a stop or a target counts on a close at or past it), with about 0.12% for charges, as in the dated back-test. Pure. */
import type { Ledger, Pick } from './ledger.ts';
import { holdLimit, ruleFor } from './exitrules.ts';
import { listedRuns } from './ledger.ts';

export const SHADOW_FROM = '2026-12-28';
export const SHADOW_EXITS: readonly { id: string; title: string; target?: number; trail?: number; noDrop?: boolean }[] = [
  { id: 'target-10', title: '10% profit target', target: 10 },
  { id: 'trail-12', title: '12% trailing stop', trail: 12 },
  /* 28 Dec 2026, the trade-rules comparison (owner: "which one can use from either to make them even better"): on the two months to 24 Dec,
     replayed on closes, the 10% target with a 12% trailing stop and no screen-drop exit came out best of the variants tried (+₹1.75 lakh against
     +₹0.97 lakh for the live rules). Best of several on 36 entries is a hindsight pick, so it is recorded forward here before anything changes. */
  { id: 'no-drop', title: 'Held when the screen drops it', noDrop: true },
  { id: 'target-10-trail-12', title: '10% target, 12% trailing stop, held when the screen drops it', target: 10, trail: 12, noDrop: true },
];
const CHARGES_PCT = 0.12;
export interface ShadowResult { id: string; title: string; entries: number; closed: number; open: number; pnl: number; livePnl: number }
type Closes = { date: string; c: number }[];

function replay(p: Pick, closes: Closes, asOf: string, v: { target?: number; trail?: number; noDrop?: boolean }, listed: readonly string[] = []): { pct: number; closed: boolean } | null {
  const f0 = p.fills[0]; if (!f0) return null;
  const rule = p.rule ?? ruleFor(p.screen_id), entry = f0.price, limit = holdLimit(f0.date, listed);   // the live holding limit (28 Dec 2026: kept while the screen lists it), so only the tested exit differs
  const target = entry * (1 + (v.target ?? rule.target_pct) / 100);
  const liveDrop = !v.noDrop && p.exit_reason === 'dropped' ? p.fills.at(-1)?.date ?? null : null;
  let peak = entry, last = entry;
  for (const x of closes.filter((x) => x.date > f0.date && x.date <= asOf).sort((a, b) => a.date.localeCompare(b.date))) {
    const stopPct = v.trail ?? rule.stop_pct, trails = v.trail != null || rule.trailing;
    const level = trails ? Math.max(entry, peak) * (1 - stopPct / 100) : entry * (1 - stopPct / 100);
    last = x.c;
    const out = x.c <= level || x.c >= target || (liveDrop != null && x.date >= liveDrop) || x.date >= limit;
    if (out) return { pct: (x.c / entry - 1) * 100 - CHARGES_PCT, closed: true };
    peak = Math.max(peak, x.c);
  }
  return { pct: (last / entry - 1) * 100 - CHARGES_PCT, closed: false };
}

/** Each shadow's record so far, against the live record of the same entries. `closes` reads a symbol's stored daily closes. */
export function shadowResults(L: Ledger, closes: (sym: string) => Closes | null, livePnl: (p: Pick) => number | null): ShadowResult[] {
  const asOf = L.as_of ?? '';
  const ps = L.picks.filter((p) => (p.status === 'open' || p.status === 'closed') && p.fills[0] && p.fills[0].date >= SHADOW_FROM);
  return SHADOW_EXITS.map((v) => {
    let pnl = 0, live = 0, closed = 0, open = 0, entries = 0;
    for (const p of ps) {
      const r = replay(p, closes(p.symbol) ?? [], asOf, v, listedRuns(L, p)), lp = livePnl(p); if (!r || lp == null) continue;
      entries++; if (r.closed) closed++; else open++;
      pnl += (r.pct / 100) * p.fills[0].price * p.fills[0].qty; live += lp;
    }
    return { id: v.id, title: v.title, entries, closed, open, pnl: Math.round(pnl), livePnl: Math.round(live) };
  });
}
