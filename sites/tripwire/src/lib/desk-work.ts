// My Desk's work, as pure functions (2 Jan 2027): one guarded write for every change, the watch-rule check that remembers what it
// saw, the paper trade's size, and the rehearsal of a stop on past sessions. Nothing here reads the page or the network.
import { checkBackup, VERSION, type State } from '../../../../apps/tripwire/src/store.ts';
import { DEFAULT_COST, evaluatePaper, type Bar, type Paper, type View } from '../../../../apps/tripwire/src/tracker.ts';
import { checkWatchRules, type WatchRule } from '../../../../apps/tripwire/src/watchrules.ts';
import { DESK_KEY } from './desk-restore.ts';
import { verifyStored } from '../../../packages/ui/src/storage.mjs';

type Store = Pick<Storage, 'getItem' | 'setItem'>;
type Part = 'follows' | 'watchRules' | 'entries' | 'plans' | 'paper';
export const SYMBOL = /^[A-Z0-9&-]{1,20}$/;
export const HORIZON = 20;                       // sessions, the Momentum rule's own limit
export const TARGETS = { t1R: 1, t2R: 2 };
const BLOCKED = 'This browser is blocking access to your local Desk.';

/** Applies one change to the saved Desk. Only the named part is rewritten: everything else in the save, known or not, stays as it was. */
export function updateDesk(store: Store, part: Part, change: (s: State) => State): { ok: true; state: State } | { ok: false; reason: string } {
  let raw: string | null;
  try { raw = store.getItem(DESK_KEY); } catch { return { ok: false, reason: BLOCKED }; }
  const base = raw ?? JSON.stringify({ v: VERSION, follows: [], entries: [], plans: [] });
  const checked = checkBackup(base);
  if (!checked.ok) return { ok: false, reason: 'Saved Desk data could not be read. It was not changed; download a recovery copy first.' };
  const state = change(checked.state);
  const next = JSON.stringify({ ...JSON.parse(base), [part]: state[part] });
  if (!checkBackup(next).ok) return { ok: false, reason: 'That change is not valid, so nothing was saved.' };
  try {
    if (store.getItem(DESK_KEY) !== raw) return { ok: false, reason: 'Your Desk just changed in another view. Try again.' };
    store.setItem(DESK_KEY, next);
  } catch { return { ok: false, reason: 'This browser would not save the change.' }; }
  return verifyStored(DESK_KEY, next, store) ? { ok: true, state } : { ok: false, reason: 'This change could not be verified. Reopen My Desk to check what is saved.' };
}

/** A cross needs two dated closes, so the first one has to be kept. Returns the checked rules and whether there is anything new to save. */
export function checkRules(rules: readonly WatchRule[], rows: readonly any[]): { rules: WatchRule[]; changed: boolean } {
  const next = checkWatchRules(rules, rows);
  return { rules: next, changed: next.some((r, i) => r !== rules[i]) };
}

/** Whole shares whose loss at the stop is at most the money put at risk, and never more than the money available. */
export function paperSize(price: number, stop: number, risk: number, most = Infinity): number {
  if (![price, stop, risk].every((x) => Number.isFinite(x) && x > 0) || stop >= price) return 0;
  return Math.max(0, Math.min(Math.floor(risk / (price - stop)), Math.floor(most / price)));
}

type Columns = { t: number[]; o: number[]; h: number[]; l: number[]; c: number[]; forming?: boolean; live?: { px: number; t: number } | null };
export function toBars(x: Columns | undefined | null): Bar[] {
  if (!x || !Array.isArray(x.t)) return [];
  return x.t.map((t, i) => ({ t, o: x.o?.[i], h: x.h?.[i], l: x.l?.[i], c: x.c?.[i], forming: !!x.forming && i === x.t.length - 1 }))
    .filter((b) => [b.t, b.o, b.h, b.l, b.c].every((n) => Number.isFinite(n) && n > 0));
}

/** What one paper trade has done so far. With no bars the last saved view stands, marked as such, rather than an invented state. */
export function paperView(p: Paper, x: Columns | undefined | null): View {
  const last = p.lastView;
  if (last && (last.status === 'closed' || last.status === 'skipped')) return last;      // a finished trade keeps the result it finished with
  const bars = toBars(x);
  /* the history served is about six months: once it starts after the trade did, its first bar is not this trade's entry */
  if (bars.length && bars[0].t > p.takenAt) return { ...(last ?? evaluatePaper(p, null, null, DEFAULT_COST)), dataNote: 'The price history here starts after this trade did, so it can no longer be replayed.' };
  if (!bars.length) return p.lastView ? { ...p.lastView, dataNote: 'Prices are not available now; this is the last state seen here.' } : evaluatePaper(p, null, null, DEFAULT_COST);
  return evaluatePaper(p, bars, x?.live ?? null, DEFAULT_COST);
}

export interface Rehearsal { starts: number; runs: { day: number; r: number; reason: string }[]; stopped: number; median: number | null; worst: number | null; best: number | null }
/** The same stop distance and time limit, started every few sessions through the past, each replayed by the tracker that runs real paper
 *  trades (next open, slippage, costs). Starts overlap and share one stock's history, so this describes a past, never odds. */
export function rehearse(bars: readonly Bar[], stopPct: number, { step = 5, horizon = HORIZON, targets = true } = {}): Rehearsal {
  const full = bars.filter((b) => !b.forming), runs: Rehearsal['runs'] = [];
  let starts = 0;
  if (stopPct > 0 && stopPct < 60) for (let i = full.length - 1 - horizon; i >= 0; i -= step) {
    const ref = full[i].c; starts++;
    const v = evaluatePaper({ id: 'r', sym: 'R', engine: 'rehearsal', asOf: '', ref, stop: ref * (1 - stopPct / 100), horizon, qty: 1000, takenAt: full[i].t, targets: targets ? TARGETS : null }, full.slice(i), null, DEFAULT_COST);
    if (v.status === 'closed' && v.r != null) runs.unshift({ day: full[i].t, r: v.r, reason: v.reason ?? '' });
  }
  const sorted = runs.map((x) => x.r).sort((a, b) => a - b), n = sorted.length;
  return { starts, runs, stopped: runs.filter((x) => /^Stop \(|^Stop$/.test(x.reason)).length,
    median: n ? (sorted[(n - 1) >> 1] + sorted[n >> 1]) / 2 : null, worst: n ? sorted[0] : null, best: n ? sorted[n - 1] : null };
}

/** The Desk's own scoreboard: finished trades first, because only those are results. */
export function deskScore(views: readonly View[]) {
  const done = views.filter((v) => v.status === 'closed' && v.r != null), open = views.filter((v) => v.status === 'open');
  const sum = (a: readonly View[]) => Math.round(a.reduce((n, v) => n + (v.r ?? 0), 0) * 100) / 100;
  return { open: open.length, waiting: views.filter((v) => v.status === 'pending' || v.status === 'waiting').length, done: done.length, won: done.filter((v) => v.r! > 0).length, openR: sum(open), doneR: sum(done) };
}
