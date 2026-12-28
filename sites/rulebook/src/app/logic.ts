/* Rulebook app: pure rules over the baked ledger and the delayed live price. No DOM, no fetch: tested in
   test/app-logic.test.ts. The ledger's figures are after charges and stand as published; a live price only
   re-marks an open entry's price move, before charges, and the app says so. */

import { paperQuoteFor } from '@askakshay/ui/components/paper-pnl.mjs';
import { quoteStamp } from '@askakshay/ui/nse-quotes';

export interface Entry { closeMove?: number|null; id: string; sym: string; screen: string; entry: string | null; entryPx: number | null; qty: number | null; invested: number | null; last: number | null; markDay: string | null; lastFillDay: string | null; stop: number | null; target: number | null; exitBy: string | null; pnl: number | null; pct: number | null; href: string | null; isNew: boolean }
export interface Closed { sym: string; screen: string; exit: string; pnl: number; pct: number | null; reason: string; href: string | null }
export interface Waiting { sym: string; screen: string }
export interface ScreenCard { prices?: import('@askakshay/ui/components/price-list.ts').CloseRow[]; id: string; name: string; short: string; rule: string; open: number; net: number | null; listed: number | null; runDate: string | null }
export interface RbData {
  asOf: string | null; capital: number | null;
  /** The smart P&L's compact form (lib/pnl-smart.ts), the same figures /calls/ and /record/ render. */
  pnl?: import('@askakshay/ui/components/PnlBrief.tsx').Brief | null;
  account: { equity: number | null; exact: boolean; cash: number | null; shares: number | null; sinceStart: number | null; bench: number | null; bookedNet: number | null; openNet: number | null };
  curve: { d: string; ret: number | null; bench: number | null }[];
  screens: ScreenCard[]; open: Entry[]; waiting: Waiting[]; closed: Closed[];
  stats: { n: number; wins: number; best: number | null; worst: number | null; avgHold: number | null };
  /** The two-month review (lib/review.ts): live ledger figures plus a dated back-test. */
  review?: import('@askakshay/ui/components/ReviewCard.tsx').Review;
}
export interface Quote { px: number; t: number; pct?: number | null }
export interface QuoteState { checkedAt?: number; received?: number; phase: string; session: string; markSession: string; quotes: Map<string, Quote> }
export type EntryMark = { px: number | null; source: 'ledger'; day: string | null } | { px: number; source: 'delayed'; t: number; phase: string };
export type EntryMarks = Record<string, EntryMark>;

/** Use the same quote acceptance gates as the detailed position table. A later print can be
 *  diagnostic only: it never changes the dated ledger, a fill, or an exit rule. */
export function entryMark(e: Entry, state: QuoteState | null, now: number): EntryMark {
  const fallback = { px: e.last, source: 'ledger', day: e.markDay } as const;
  if (!state || !e.markDay || !e.lastFillDay || e.last == null || e.last <= 0 ||
      !Number.isFinite(e.last) || e.lastFillDay >= state.markSession) return fallback;
  const q = paperQuoteFor(state, { sym: e.sym, entryDay: e.entry, markDay: e.markDay }, now) as Quote | null;
  if (!q || Math.abs(q.px / e.last - 1) > 0.25) return fallback;
  return { px: q.px, source: 'delayed', t: q.t, phase: state.phase };
}

/** Two marks read on one basis: the same ledger day, or trades within five minutes of each other. */
export function sameBasis(a: EntryMark, b: EntryMark | null | undefined): boolean {
  if (!b || a.px == null || a.source !== b.source) return false;
  return a.source === 'ledger' && b.source === 'ledger' ? a.day === b.day
    : a.source === 'delayed' && b.source === 'delayed' && a.phase === b.phase && Math.abs(a.t - b.t) <= 300;
}
export function markLabel(m: EntryMark): string {
  if (m.px == null) return 'No priced mark';
  if (m.source === 'ledger') return m.day ? `Published ledger mark · ${dmy(m.day)}` : 'Published ledger mark · date unavailable';
  return `${m.phase === 'closed' ? 'Delayed last trade' : 'Delayed quote'} · ${quoteStamp(m.t)}`;
}

export function estimatedOpenMove(open: Entry[], marks: EntryMarks) {
  let covered = 0, sum = 0, since = 0, first = Infinity, last = 0;
  for (const e of open) {
    const m = marks[e.id];
    if (m?.source !== 'delayed') continue;
    const move = liveMove(e, m.px);
    if (!move || !Number.isFinite(move.rs) || e.qty==null || !Number.isFinite(e.qty) || e.qty<=0 || e.last==null || !Number.isFinite(e.last) || e.last<=0) continue;
    covered++; sum += Math.round(move.rs * 100);
    since += Math.round(e.qty * (m.px - e.last) * 100);
    first = Math.min(first, m.t); last = Math.max(last, m.t);
  }
  return {
    covered, total: open.length, value: covered > 0 && covered === open.length ? sum / 100 : null,
    /** 21 Dec 2026: the same full coverage, measured from each entry's ledger mark: how far the book has moved since the
        published close whose open P&L the hero shows, so the two figures add up instead of competing. */
    sinceClose: covered > 0 && covered === open.length ? since / 100 : null,
    stamp: covered === 0 ? null : first === last ? quoteStamp(last) : `${quoteStamp(first)} – ${quoteStamp(last)}`,
  };
}

/** Cash, realised results and charged amounts stay as filed. A quote changes only
 * the marked value of the remaining shares. Never sum partial coverage. */
export function markedPortfolio(d:Pick<RbData,'account'|'open'>, marks:EntryMarks) {
  const estimate=estimatedOpenMove(d.open,marks);
  const {equity,openNet}=d.account;
  const add=(base:number|null)=>base!=null && Number.isFinite(base) && estimate.sinceClose!=null
    ? Math.round((base+estimate.sinceClose)*100)/100:null;
  return {...estimate,equity:add(equity),openNet:add(openNet)};
}

const DAY = 86_400_000;
/** A ledger date (YYYY-MM-DD) as people read it: 17 Nov 2026. */
export const dmy = (d: string | null | undefined) => (d ? new Date(d + 'T00:00:00Z').toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' }) : '—');
export const daysTo = (from: string | null, to: string | null) => (from && to ? Math.round((Date.parse(to) - Date.parse(from)) / DAY) : null);

/** An open entry's price move at a live price, before charges: rupees on its shares and % on its entry. */
export function liveMove(e: Pick<Entry, 'entryPx' | 'qty'>, px: number | null | undefined): { rs: number; pct: number } | null {
  if (typeof px !== 'number' || !Number.isFinite(px) || px <= 0 || e.entryPx == null || !(e.entryPx > 0) || e.qty == null) return null;
  return { rs: Math.round(e.qty * (px - e.entryPx) * 100) / 100, pct: Math.round((px / e.entryPx - 1) * 1e4) / 100 };
}

/** Where the price stands between the stop (0) and the target (1), clamped: the entry's bar. */
export function track(e: Pick<Entry, 'stop' | 'target'>, px: number | null | undefined): number | null {
  if (typeof px !== 'number' || !Number.isFinite(px) || e.stop == null || e.target == null || !(e.target > e.stop)) return null;
  return Math.min(1, Math.max(0, (px - e.stop) / (e.target - e.stop)));
}

/** The home page's own attention rules, kept: an entry within 5% above its stop, an exit whose one-month limit
 *  falls within seven days. At a live price a stop already crossed is stated as that, never softened. */
export type Flag = 'below-stop' | 'near-stop' | 'due' | null;
export function flag(e: Entry, px: number | null | undefined, asOf: string | null): Flag {
  const p = typeof px === 'number' && Number.isFinite(px) ? px : e.last;
  if (p != null && e.stop != null) {
    if (p <= e.stop) return 'below-stop';
    if (((p - e.stop) / p) * 100 <= 5) return 'near-stop';
  }
  const d = daysTo(asOf, e.exitBy);
  if (d != null && d >= 0 && d <= 7) return 'due';
  return null;
}

export interface Card { key: string; kind: 'alert' | 'due' | 'new' | 'closed' | 'waiting'; score: number; sym: string; screen: string; title: string; detail: string; flag?: 'below-stop' | 'near-stop' }
export function feed(d: RbData, marks: EntryMarks): Card[] {
  const out: Card[] = [];
  for (const e of d.open) {
    const mark = marks[e.id] ?? entryMark(e, null, 0);
    const f = flag(e, mark.px, d.asOf);
    const basis = markLabel(mark);
    const source = mark.source === 'delayed' ? ' (Yahoo Finance, unofficial)' : '';
    if (f === 'below-stop') out.push({ key: 'b' + e.id, kind: 'alert', flag: f, score: 120, sym: e.sym, screen: e.screen,
      title: `${e.sym} is at or below its stop`, detail: `Stop ₹${n2(e.stop)} · ${basis}${source}. Price warning only; no exit recorded.` });
    else if (f === 'near-stop') { const p = mark.px!; out.push({ key: 'n' + e.id, kind: 'alert', flag: f, score: 100, sym: e.sym, screen: e.screen,
      title: `${e.sym} is ${(((p - e.stop!) / p) * 100).toFixed(1)}% above its stop`, detail: `Stop ₹${n2(e.stop)} · ${basis}${source}` }); }
    else if (f === 'due') { const n = daysTo(d.asOf, e.exitBy)!; out.push({ key: 'd' + e.id, kind: 'due', score: 80 - n, sym: e.sym, screen: e.screen, title: n === 0 ? `${e.sym}'s one-month limit ends at this close` : `${e.sym} must be out by ${dmy(e.exitBy)}`, detail: `The one-month limit ends ${dmy(e.exitBy)}, ${n} ${n === 1 ? 'day' : 'days'} after the ${dmy(d.asOf)} ledger close` }); }
    if (e.isNew) out.push({ key: 'w' + e.id, kind: 'new', score: 50, sym: e.sym, screen: e.screen, title: `${e.sym} entered the book`, detail: `₹${n2(e.entryPx)} on ${dmy(e.entry)} · ${e.qty ?? '—'} shares` });
  }
  for (const w of d.waiting) out.push({ key: 'p' + w.sym + w.screen, kind: 'waiting', score: 45, sym: w.sym, screen: w.screen, title: `${w.sym} enters at the next session open`, detail: 'Listed by the latest run; waiting for its first fill' });
  for (const c of d.closed.filter((c) => c.exit === d.asOf)) out.push({ key: 'c' + c.sym + c.exit + c.screen, kind: 'closed', score: 60, sym: c.sym, screen: c.screen, title: `${c.sym} closed · ${rs(c.pnl, true)}`, detail: c.reason });
  // Drop mirrored feed events, keeping separate entries, screens and outcomes.
  const unique = new Map<string, Card>();
  for (const c of out) {
    const key = JSON.stringify([c.key, c.title, c.detail]);
    if (!unique.has(key)) unique.set(key, c);
  }
  return [...unique.values()].sort((a, b) => b.score - a.score);
}

const n2 = (v: number | null | undefined) => (v == null ? '—' : v.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 }));
/** Rupees, Indian grouping; signed shows + or −. */
export function rs(v: number | null | undefined, signed = false, dp = 0): string {
  if (v == null || !Number.isFinite(v)) return '—';
  const s = Math.abs(v).toLocaleString('en-IN', { minimumFractionDigits: dp, maximumFractionDigits: dp });
  return `${signed ? (v > 0 ? '+' : v < 0 ? '−' : '') : v < 0 ? '−' : ''}₹${s}`;
}
export const tone = (v: number | null | undefined) => (v == null || !Number.isFinite(v) ? 'flat' : v > 0 ? 'up' : v < 0 ? 'down' : 'flat');
