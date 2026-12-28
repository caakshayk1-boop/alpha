/** Every paper position in one share, as facts for the summary under its chart (packages/ui position.ts) and for the other apps
 *  (/data/positions.json). The book's own modules decide everything: which picks were bought (planAutoBook), each position's state
 *  and result (buildLedgerView), its stop and targets (exits.ts). This file only gathers them. A pick from the latest edition that
 *  the book did not buy is listed with the reason; older ones are on the Record page. */
import type { PaperPosition } from '@askakshay/ui/position';
import { SHADOW_ENGINES } from '@tw/ledger.ts';
import { ladderPrices, targetsFor } from '@tw/exits.ts';
import { lastSession, nextSession } from '@tw/calendar.ts';
import { GAP_SKIP_PCT } from '@tw/tracker.ts';
import { readingText } from './readings.ts';
import { engineDef, type EngineId } from '@tw/quant.ts';
import { realised } from '@tw/autobook.ts';
import { tw, lastDay } from './load.ts';
import { paperPnl } from './paper-pnl.ts';

type Outcome = { status: string; final?: boolean; entry?: number; entryDay?: string; exit?: number; exitDay?: string; reason?: string; pct?: number; mark?: number; markDay?: string; sessions?: number; t1Hit?: boolean; t1Day?: string; t1Px?: number; t2Px?: number; t2Hit?: boolean; t2Day?: string; skipReason?: string };
type Reading = { name: string; vote?: boolean; rationale?: string };
const fin = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);
const symSlug = (s: string) => s.toUpperCase().replace(/&/g, '_');
let cache: Map<string, PaperPosition[]> | null = null;
function build(): Map<string, PaperPosition[]> {
  const { L, plan, lv } = tw(), out = new Map<string, PaperPosition[]>(), pickOf = new Map(L.picks.map((p) => [p.id, p])), taken = new Map(plan.taken.map((t) => [t.pick.id, t]));
  const outcomes = L.outcomes as Record<string, Outcome>, { openRows } = paperPnl(), used = new Set<string>(), day = lastDay()?.asOf ?? null;
  const push = (sym: string, p: PaperPosition) => { const a = out.get(sym); if (a) a.push(p); else out.set(sym, [p]); };
  const why = (id: string): [string, string][] => {
    const p = pickOf.get(id)! as unknown as { engine: string; score: number; rank: number; agreement?: { models?: Reading[] } }, rows = (p.agreement?.models ?? []).filter((m) => m.vote !== false && m.rationale).map((m): [string, string] => [m.name, readingText(m.rationale!, (p as unknown as { asOf: string }).asOf)]);
    return [...(rows.length ? rows : [['The rule', engineDef(p.engine as EngineId)?.line ?? p.engine] as [string, string]]), ['Rank that night', `Number ${p.rank} in its rule, with a score of ${p.score} out of 100`]];
  };
  const base = (id: string) => { const p = pickOf.get(id)!; return { id, book: 'Tripwire' as const, rule: engineDef(p.engine as EngineId)?.name ?? p.engine, signal: p.asOf, signalPx: p.ref, why: why(id), href: `/book/${symSlug(p.sym)}/` }; };
  for (const x of lv.lifecycles) {
    if (x.owner !== 'engine' || SHADOW_ENGINES.has(x.engine)) continue;
    const p = pickOf.get(x.pickId); if (!p) continue; for (const id of x.observationIds) used.add(id);
    const o = outcomes[x.pickId], t = taken.get(x.pickId), entry = fin(o?.entry) && o.entryDay ? { day: o.entryDay, px: o.entry } : null;
    if (x.state === 'closed' && entry && x.exitDay) {
      const money = o && t ? realised(o as never, t.qty) : null;
      push(p.sym, { ...base(p.id), state: 'closed', entry, exit: { day: x.exitDay, px: fin(o.exit) ? o.exit : null, why: o.reason ?? 'Closed' }, targets: o.t1Hit && o.t1Day ? ladder(p, entry.px, o) : [], qty: t?.qty ?? null, put: t ? Math.round(t.qty * entry.px) : null, result: { pct: fin(o.pct) ? o.pct : null, r: x.r, money: fin(money) ? money : null } });
    } else if (x.state === 'open' && entry) {
      const row = openRows.get(x.pickId), end = lastSession(entry.day, p.horizon);
      push(p.sym, { ...base(p.id), state: 'open', entry, stop: o.t1Hit ? entry.px : p.stop, stopNote: o.t1Hit ? 'Half was sold at the first target, and the stop on the rest moved up to the entry price' : null,
        targets: ladder(p, entry.px, o), lastDay: end, left: fin(o.sessions) ? Math.max(0, p.horizon - o.sessions) : null, of: p.horizon, mark: fin(o.mark) && o.markDay ? { px: o.mark, day: o.markDay } : null, qty: t?.qty ?? null, put: t ? Math.round(t.qty * entry.px) : null, ...(o.t1Hit && fin(row?.qty) ? { held: row.qty } : {}) });
    } else if (x.state === 'awaiting') push(p.sym, { ...base(p.id), state: 'waiting', enterOn: nextSession(p.asOf), entryRule: `skipped if it opens more than ${GAP_SKIP_PCT}% above the ₹${p.ref.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} signal close, or at or below the stop` });
    else if (x.state === 'skipped' && p.asOf === day) push(p.sym, { ...base(p.id), state: 'missed', note: o?.skipReason ?? null });
  }
  for (const r of plan.refused) { const p = r.pick; if (p.asOf === day && !used.has(p.id) && !SHADOW_ENGINES.has(p.engine) && !L.voided?.[p.id]) push(p.sym, { ...base(p.id), state: 'missed', note: r.why }); }
  return out;
}
function ladder(p: { asOf: string; stop: number; horizon: number; targets?: { t1R: number; t2R: number } | null }, entry: number, o: Outcome) {
  const t = targetsFor(p); if (!t) return []; const x = ladderPrices(entry, p.stop, t.t1R, t.t2R);
  return [{ px: o.t1Hit && fin(o.t1Px) ? o.t1Px : x.t1, hit: o.t1Hit ? o.t1Day ?? null : null }, { px: o.t2Hit && fin(o.t2Px) ? o.t2Px : x.t2, hit: o.t2Hit ? o.t2Day ?? null : null }];
}
export const allPositions = () => (cache ??= build());
export const symPositions = (sym: string): PaperPosition[] => allPositions().get(sym) ?? [];
