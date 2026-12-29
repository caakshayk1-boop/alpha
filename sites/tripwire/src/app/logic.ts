import { positionTick } from './freshness.ts';
import { marketActiveNow } from '../../../../apps/tripwire/src/calendar.ts';

/* Tripwire app: pure rules over the baked data and the live tick. No DOM, no fetch: tested in test/app-logic.test.ts.
   Every figure is the nightly ledger's; live prices only re-mark open positions between closes, and say so. */

export interface OpenPos { closeMove?: number|null; qty?:number|null; net?:number|null; id: string; sym: string; name: string; engine: string; asOf: string; entryDay?: string | null; entry: number; stop: number; horizon: number; left: number | null; mark: number | null; markDay: string | null; r: number | null; t1Hit: boolean; /** the profit ladder in R (exits.ts): null when the pick trades without one */ t1R: number | null; t2R: number | null }
export interface ClosedPos { sym: string; engine: string; exitDay: string; r: number }
export interface QItem { sym: string; engine: string; detail: string; r?: number | null }
export interface QGroup { id: 'closed' | 'taken' | 'skipped' | 'due'; title: string; items: QItem[]; notes?: string[] }
export interface EngineCard { id: string; name: string; line: string; horizon: number; queued: number; n: number; totalR: number | null; winRate: number | null; avgR: number | null }
export interface TwData {
  prices?:(import('@askakshay/ui/components/price-list.ts').CloseRow & {engine:string})[];
  asOf: string | null; nextDay: string | null; ledgerUpdated?: string | null; gateUpdated?: string | null;
  gate: { on: boolean; date: string; passed: number; checks: { rule: string; ok: boolean; value: string }[] } | null;
  book: { totalR: number | null; closes: number; closedN: number; decided: number; open: number; awaiting: number; deployedInr: number | null; winRate: number | null; expectancy: number | null; needed: number };
  engines: EngineCard[]; queue: QGroup[]; open: OpenPos[]; closed: ClosedPos[]; curve: { d: string; r: number }[];
  /** The two-month review (lib/review.ts): live book and record figures plus a dated back-test. */
  review?: import('@askakshay/ui/components/ReviewCard.tsx').Review;
  /** The smart P&L brief (lib/pnl-smart.ts): the ledger's rupee total at the close, the same figures /data/pnl.json publishes. */
  pnl?: import('@askakshay/ui/components/PnlBrief.tsx').Brief | null;
  /** Each active rule's book in rupees (lib/review.ts facts). */
  race?: { id: string; name: string; closed: number; wins: number; realisedInr: number; openInr: number; open: number; deployedInr: number }[];
  sizeInr?: number | null; slots?: number | null;
}
export interface Tick { px: number; prev: number | null; t: number | null }

/** Live R of an open position, price only, before costs: (price − entry) / (entry − stop). After the first target fills,
 *  half the shares were sold there (exits.ts), so the position's R is half the first target plus half the live move.
 *  Null when the stop is not below the entry or the price is missing. */
export function liveR(p: Pick<OpenPos, 'entry' | 'stop'> & Partial<Pick<OpenPos, 't1Hit' | 't1R'>>, px: number | null | undefined): number | null {
  if (typeof px !== 'number' || !Number.isFinite(px) || px <= 0) return null;
  const risk = p.entry - p.stop;
  if (!(risk > 0)) return null;
  const raw = (px - p.entry) / risk;
  const r = p.t1Hit && p.t1R != null ? 0.5 * p.t1R + 0.5 * raw : raw;
  return Math.round(r * 100) / 100;
}

/** Where the price stands between the stop (0) and the second target (1; two R above entry without a ladder), clamped: the position bar. */
export function track(p: Pick<OpenPos, 'entry' | 'stop' | 't2R'>, px: number | null | undefined): number | null {
  if (typeof px !== 'number' || !Number.isFinite(px)) return null;
  const risk = p.entry - p.stop; if (!(risk > 0)) return null;
  const top = p.entry + (p.t2R ?? 2) * risk;
  return Math.min(1, Math.max(0, (px - p.stop) / (top - p.stop)));
}

export type Near = 'stop' | 'target' | null;
/** A position is near its stop within 0.25R of it, and near its first target within 0.25R below it. After the first
 *  target fills the stop moves to the entry (exits.ts), so the original stop no longer applies: no alert then. */
export function near(r: number | null, p: Pick<OpenPos, 't1R' | 't1Hit'>): Near {
  if (r == null || p.t1Hit) return null;
  if (r <= -0.75) return 'stop';
  if (p.t1R != null && r >= p.t1R - 0.25 && r < p.t1R) return 'target';
  return null;
}

/** The open book re-marked live: the sum of live R where a price exists, the published mark otherwise. */
export function bookLive(open: OpenPos[], ticks: Record<string, Tick | undefined>): { r: number | null; live: number; of: number } {
  let sum = 0, any = false, live = 0;
  for (const p of open) {
    const lr = liveR(p, ticks[p.sym]?.px);
    const v = lr ?? p.r;
    if (lr != null) live++;
    if (v != null) { sum += v; any = true; }
  }
  return { r: any ? Math.round(sum * 100) / 100 : null, live, of: open.length };
}

/** The Today feed: what needs a look first. Positions near a stop or target, then the queue due next session, then the night's closes. */
export interface Card { key: string; kind: 'alert' | 'due' | 'closed' | 'taken'; score: number; sym: string; engine: string; title: string; detail: string; r: number | null; attention?: Near }
export function feed(d: TwData, ticks: Record<string, Tick | undefined>): Card[] {
  const out: Card[] = [];
  for (const p of d.open) {
    const delayed = positionTick(p, ticks[p.sym]);
    const px = delayed?.px ?? p.mark;
    const r = liveR(p, delayed?.px) ?? p.r; const n = near(r, p);
    if (n) out.push({ key: 'a:' + p.id, kind: 'alert', score: 100 + Math.abs(r ?? 0) * 10, sym: p.sym, engine: p.engine, title: n === 'stop' ? (px != null && px <= p.stop ? `${p.sym} is at or below its stop` : `${p.sym} is near its stop`) : `${p.sym} is near its first target`, detail: `${p.name} · ${fmtR(r)} on the position`, r, attention: n });
  }
  const g = (id: QGroup['id']) => d.queue.find((x) => x.id === id)?.items ?? [];
  g('due').forEach((it, i) => out.push({ key: 'd:' + it.sym + it.engine, kind: 'due', score: 60 - i * 0.1, sym: it.sym, engine: it.engine, title: /time exit/.test(it.detail) ? `${it.sym} reaches its time limit at the next close` : `${it.sym} waits for the next open`, detail: it.detail, r: null }));
  g('closed').forEach((it, i) => out.push({ key: 'c:' + it.sym + it.engine, kind: 'closed', score: 50 + Math.abs(it.r ?? 0) - i * 0.1, sym: it.sym, engine: it.engine, title: `${it.sym} closed ${fmtR(it.r ?? null)}`, detail: it.detail, r: it.r ?? null }));
  g('taken').forEach((it, i) => out.push({ key: 't:' + it.sym + it.engine, kind: 'taken', score: 40 - i * 0.1, sym: it.sym, engine: it.engine, title: `${it.sym} was picked for the next open`, detail: it.detail, r: null }));
  // Drop mirrored feed events, keeping separate entries, screens and outcomes.
  const unique = new Map<string, Card>();
  for (const c of out) {
    const key = JSON.stringify([c.key, c.title, c.detail]);
    if (!unique.has(key)) unique.set(key, c);
  }
  return [...unique.values()].sort((a, b) => b.score - a.score);
}

export function fmtR(r: number | null | undefined): string {
  if (r == null || !Number.isFinite(r)) return '—';
  return (r > 0 ? '+' : r < 0 ? '−' : '') + Math.abs(r).toFixed(2) + 'R';
}
export const toneR = (r: number | null | undefined) => (r == null ? 'flat' : r > 0 ? 'up' : r < 0 ? 'down' : 'flat');

/** The app shares the published NSE calendar, including holidays and auction boundary. */
export function marketOpen(now: number): boolean {
  return marketActiveNow(now);
}
