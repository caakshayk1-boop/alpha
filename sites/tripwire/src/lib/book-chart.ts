/** The per-name book page's stance (5 Dec 2026; the chart's lines, fills and summary moved to positions.ts on 23 Dec): which
 *  lifecycles hold the name, which picks watched it without the book taking it, and what closed on it. Nothing is computed here
 *  that the book does not already publish elsewhere; a name the book never touched is not in this module's page set at all. */
import { tw, universe } from './load.ts';
import { outcomeView } from '@tw/positionstate.ts';
import { ENGINES } from '@tw/quant.ts';
import type { LedgerPick } from '@tw/ledger.ts';

export const symSlug = (s: string) => s.toUpperCase().replace(/&/g, '_');
export const bookChartHref = (sym: string) => `/book/${symSlug(sym)}/`;
export const engineName = (id: string) => ENGINES.find((e) => e.id === id)?.name ?? id;

export interface HeldRow { engine: string; state: string; asOf: string; entry: number | null; entryDay: string | null; stop: number; t1: number | null; t2: number | null; score: number; rank: number }
export interface WatchRow { engine: string; asOf: string; score: number; rank: number; note: string }
export interface ClosedRow { engine: string; asOf: string; entryDay: string | null; exitDay: string | null; exit: number | null; r: number | null; reason: string | null }
export interface SymBook {
  sym: string; name: string | null; sector: string | null;
  held: HeldRow[]; watching: WatchRow[]; closed: ClosedRow[];
  stance: 'held' | 'watched' | 'closed-only';
}

type Outcome = { status: string; final?: boolean; entry?: number; entryDay?: string; exit?: number; exitDay?: string; reason?: string; r?: number; t1Hit?: boolean; t1Day?: string; t1Px?: number; skipReason?: string };

const fin = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);

export function bookSymbols(): string[] {
  const { L } = tw();
  const syms = new Set<string>();
  for (const p of L.picks) if (!L.voided?.[p.id]) syms.add(p.sym);
  return [...syms].sort();
}

export function symBook(sym: string): SymBook | null {
  const { L, plan, lv } = tw();
  const picks = L.picks.filter((p) => p.sym === sym && !L.voided?.[p.id]);
  if (!picks.length) return null;
  const out = L.outcomes as Record<string, Outcome>;
  const pickOf = new Map(L.picks.map((p) => [p.id, p]));
  const takenQty = new Map(plan.taken.map((t) => [t.pick.id, t]));
  const companies = new Map((universe()?.rows ?? []).map(([symbol, sector, company]) => [symbol, { sector, company }]));

  const lifecycles = lv.lifecycles.filter((x) => x.owner === 'engine' && x.sym === sym);
  const held: HeldRow[] = [], closed: ClosedRow[] = [];
  const inLifecycle = new Set<string>();
  for (const lc of lifecycles) {
    for (const id of lc.observationIds) inLifecycle.add(id);
    const p = pickOf.get(lc.pickId); if (!p) continue;
    const o = out[lc.pickId];
    const t = takenQty.get(lc.pickId);
    const view = t ? outcomeView({ ...p, qty: t.qty, takenAt: t.takenAt }, L.outcomes[lc.pickId] as never) : undefined;
    if (lc.state === 'closed') {
      closed.push({ engine: p.engine, asOf: p.asOf, entryDay: o?.entryDay ?? null, exitDay: lc.exitDay, exit: fin(o?.exit) ? o.exit : null, r: lc.r, reason: o?.reason ?? null });
    } else if (lc.state === 'open' || lc.state === 'awaiting') {
      held.push({
        engine: p.engine, state: lc.state, asOf: p.asOf,
        entry: view?.entry ?? (fin(o?.entry) ? o.entry : null), entryDay: o?.entryDay ?? null,
        stop: p.stop, t1: view?.ladder?.t1 ?? null, t2: view?.ladder?.t2 ?? null, score: p.score, rank: p.rank,
      });
    }
  }
  const takenIds = new Set(plan.taken.map((t) => t.pick.id));
  const refusedWhy = new Map(plan.refused.map((x) => [x.pick.id, x.why]));
  const watching: WatchRow[] = picks
    .filter((p) => !takenIds.has(p.id) && !inLifecycle.has(p.id))
    .sort((a, b) => b.asOf.localeCompare(a.asOf))
    .map((p) => ({
      engine: p.engine, asOf: p.asOf, score: p.score, rank: p.rank,
      note: refusedWhy.has(p.id) ? `Not taken — ${refusedWhy.get(p.id)}` : out[p.id]?.status === 'skipped' ? 'Skipped at the open' : 'Picked by the engine; the book did not take it',
    }));
  const info = companies.get(sym);
  const firstPick = [...picks].sort((a, b) => b.asOf.localeCompare(a.asOf))[0];
  return {
    sym, name: info?.company ?? null, sector: info?.sector ?? firstPick?.sector ?? null,
    held, watching, closed,
    stance: held.length ? 'held' : watching.length ? 'watched' : 'closed-only',
  };
}

export type { LedgerPick };
