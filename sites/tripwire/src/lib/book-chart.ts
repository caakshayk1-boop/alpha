/** The per-name book chart's model (5 Dec 2026): for one symbol, everything the paper book itself
 *  published about that name — the levels a chart may draw (levelsFor in @tw/levels.ts is the one
 *  definition: the latest pick's entry or signal close, its stop and its two ladder targets, with
 *  the basis stated), the dated events a chart may mark (fills, target hits, exits, from the
 *  ledger's outcomes), and the engines' stance (which lifecycles hold it, which picks watched it
 *  without the book taking it, what closed on it). Nothing is computed here that the book does not
 *  already publish elsewhere; a name the book never touched is not in this module's page set at
 *  all, and a name only watched carries no levels — levelsFor returns none for it and the page
 *  says "not held" instead of inventing any. */
import { tw, universe } from './load.ts';
import { levelsFor, type Level } from '@tw/levels.ts';
import { targetBasis, REFERENCE_ONLY } from '@tw/exits.ts';
import { outcomeView } from '@tw/positionstate.ts';
import { ENGINES } from '@tw/quant.ts';
import type { LedgerPick } from '@tw/ledger.ts';

export const symSlug = (s: string) => s.toUpperCase().replace(/&/g, '_');
export const bookChartHref = (sym: string) => `/book/${symSlug(sym)}/`;
export const engineName = (id: string) => ENGINES.find((e) => e.id === id)?.name ?? id;

export interface ChartLevelOut { value: number; label: string; tone: 'entry' | 'stop' | 'target' }
export interface ChartMarkerOut { date: string; label: string; tone: 'entry' | 'exit' | 'info' }
export interface HeldRow { engine: string; state: string; asOf: string; entry: number | null; entryDay: string | null; stop: number; t1: number | null; t2: number | null; score: number; rank: number }
export interface WatchRow { engine: string; asOf: string; score: number; rank: number; note: string }
export interface ClosedRow { engine: string; asOf: string; entryDay: string | null; exitDay: string | null; exit: number | null; r: number | null; reason: string | null }
export interface SymBook {
  sym: string; name: string | null; sector: string | null;
  levels: ChartLevelOut[]; levelDate: string | null; levelNote: string;
  markers: ChartMarkerOut[];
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

  /* The drawn levels: levelsFor over every pick of the name, enriched with its outcome's fill and
   * finality — exactly the module the app chart reads, so the lines here are the book's lines. */
  const enriched = picks.map((p) => {
    const o = out[p.id];
    return { ...p, entry: o && fin(o.entry) ? o.entry : null, final: o?.final === true };
  });
  const rawLevels: Level[] = levelsFor(sym, enriched);
  const levelPick = [...enriched].filter((x) => x.ref > x.stop && x.stop > 0).sort((a, b) => (a.asOf < b.asOf ? 1 : -1))[0] ?? null;
  const levels: ChartLevelOut[] = rawLevels.map((l) => ({
    value: l.v, label: l.label, tone: l.kind === 'stop' ? 'stop' : l.kind === 'target' ? 'target' : 'entry',
  }));
  let levelNote = '';
  if (levelPick && rawLevels.length) {
    const basis = targetBasis(levelPick, levelPick.final);
    const head = rawLevels[0];
    const parts: string[] = [];
    if (basis === 'reference') parts.push(REFERENCE_ONLY[0].toUpperCase() + REFERENCE_ONLY.slice(1) + '.');
    else if (basis === 'backfilled') parts.push('This pick was filed before target tracking began; the book has traded it under this ladder from its entry.');
    else parts.push('Levels as filed by the engine, from the night of the pick.');
    if (head && head.label === 'Signal close') parts.push('No fill is recorded yet, so the targets are worked from the signal close; they move by the gap between that close and the entry.');
    levelNote = parts.join(' ');
  }

  const lifecycles = lv.lifecycles.filter((x) => x.owner === 'engine' && x.sym === sym);
  const held: HeldRow[] = [], closed: ClosedRow[] = [];
  const markers: ChartMarkerOut[] = [];
  const inLifecycle = new Set<string>();
  for (const lc of lifecycles) {
    for (const id of lc.observationIds) inLifecycle.add(id);
    const p = pickOf.get(lc.pickId); if (!p) continue;
    const o = out[lc.pickId];
    const t = takenQty.get(lc.pickId);
    const view = t ? outcomeView({ ...p, qty: t.qty, takenAt: t.takenAt }, L.outcomes[lc.pickId] as never) : undefined;
    if (o && fin(o.entry) && o.entryDay) markers.push({ date: o.entryDay, label: `Entry ${engineName(p.engine)}`, tone: 'entry' });
    if (o?.t1Hit && o.t1Day) markers.push({ date: o.t1Day, label: `Target 1 reached ${engineName(p.engine)}`, tone: 'info' });
    if (lc.state === 'closed') {
      if (lc.exitDay) markers.push({ date: lc.exitDay, label: `Exit ${engineName(p.engine)}`, tone: 'exit' });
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
  const seen = new Set<string>();
  const dedupMarkers = markers.filter((m) => { const k = `${m.date}|${m.label}`; if (seen.has(k)) return false; seen.add(k); return true; })
    .sort((a, b) => a.date.localeCompare(b.date));
  const info = companies.get(sym);
  const firstPick = [...picks].sort((a, b) => b.asOf.localeCompare(a.asOf))[0];
  return {
    sym, name: info?.company ?? null, sector: info?.sector ?? firstPick?.sector ?? null,
    levels, levelDate: levelPick?.asOf ?? null, levelNote,
    markers: dedupMarkers, held, watching, closed,
    stance: held.length ? 'held' : watching.length ? 'watched' : 'closed-only',
  };
}

export type { LedgerPick };
