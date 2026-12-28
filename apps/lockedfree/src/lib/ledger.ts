/** rulebook-ledger/1: the only source of every public number. buildNext(prev, inputs) -> next; history is append-only (assertAppendOnly), except that a same-session weekly run restates the latest day's book rows, with the replaced figures kept.
 *  Pick mechanics (ADR-006): a name first listed in a run opens a paper position of NOTIONAL rupees at the NEXT session's open; it exits at the
 *  next open after the first run where it no longer passes; initial risk (R) is measured to a fixed STOP_PCT below entry; a daily low at or under
 *  the stop exits at the stop, or at the open if it gapped through. Bars missing for a session leave the pick pending/open: nothing is invented. */
import { evaluate, type Fill, r2 } from './accounting.ts';
import { chargesFor, CHARGES_VERSION } from './charges.ts'; import { holdLimit, ruleFor, type ExitRule } from './exitrules.ts'; import { CAPITAL, MAX_OPEN, SECTOR_CAP, SIZE_FROM, TICKET, TICKET_BEFORE } from './book.ts'; import { PAUSED } from './screens.ts';
export const SCHEMA = 'rulebook-ledger/1';
export const NOTIONAL = 100000, STOP_PCT = 20, SMALL_N = 30;   // NOTIONAL is the legacy position size, used only when a ledger's config has no ticket
/** 'signal-close' (ADR-013, owner request): a pick fills at the CLOSE of the day it is listed, and a dropped pick exits at the close of the run that drops it. 'next-open' (ADR-006): the next session's open. */
export type EntryBasis = 'signal-close' | 'next-open';
export interface Bar { o: number; h: number; l: number; c: number }
export type Bars = Record<string, Record<string, Bar>>;       // symbol -> date -> bar (a missing date is missing)
export interface RunIn { screen_id: string; run_date: string; passed: string[]; /** the passers the book took as entries (ADR-014); absent = every passer is taken */ taken?: string[]; /** the screen's own list (its best passers); v2 */ listed?: string[]; skipped?: { symbol: string; why: string }[]; near_miss?: { symbol: string; failed_rule: string; gap: string }[]; refused?: string[]; universe_n: number; not_scorable_n: number; /** the screen's own post-filter universe, when the run recorded it (absent on earlier runs) */ judged_n?: number }
export interface Pick { id: string; screen_id: string; symbol: string; first_listed_run: string; status: 'pending' | 'open' | 'closed' | 'voided';
  fills: Fill[]; stop: number | null; exit_after: string | null; exit_reason: 'dropped' | 'stop' | 'gap-stop' | 'target' | 'gap-target' | 'time' | 'paused' | null; /** the exit rule in force (ADR-017); added to a pick when it is entered */ rule?: ExitRule; voided: { date: string; reason: string } | null }
/** One append-only row per screen (and 'all') per recorded day.
 *  NAMING WARNING (audit F3): `equity` is a legacy field name. Its value is the day's cumulative paper P&L (realised + unrealised),
 *  NOT the account value — for the 'all' row the account value is config.capital + equity, and BookState.equity in view.ts is the
 *  account value. The field name is written into every committed ledger and snapshot, so it is NOT renamed; read it via dayPnl(). */
export interface BookDay { date: string; screen_id: string; equity: number; committed: number; realised: number; unrealised: number; open_n: number; benchmark_close: number | null;
  /** Set only when a weekly run dated this same session landed after the session's row was first written (13 Dec 2026): the row is rebuilt to include that run's fills,
   *  and `was` keeps the figures it replaced so the change stays visible. Only the ledger's latest day can be restated, and only by that same-session build (assertAppendOnly). */
  restated?: { on: string; reason: string; was: BookFigures } }
export type BookFigures = { equity: number; committed: number; realised: number; unrealised: number; open_n: number };
const FIGURES = ['equity', 'committed', 'realised', 'unrealised', 'open_n'] as const;
export const figuresOf = (d: BookFigures): BookFigures => ({ equity: d.equity, committed: d.committed, realised: d.realised, unrealised: d.unrealised, open_n: d.open_n });
export const SAME_DAY_RUN = 'A weekly run dated this session was applied after the session\'s first book row was written; the row now counts its entries and exits.';
/** A book day's cumulative paper P&L (realised + unrealised) — the value BookDay's legacy `equity` field carries. See the warning on BookDay. */
export const dayPnl = (d: BookDay): number => d.equity;
export interface Aggregate { screen_id: string; as_of: string; n_picks: number; n_open: number; n_closed: number; n_void: number; win_rate: number | null; expectancy_r: number | null;
  avg_win: number | null; avg_loss: number | null; max_drawdown: number; longest_losing_streak: number; honesty: string | null }
export interface Ledger { schema: string; as_of: string | null; built_on: string | null;
  config: { charges_version: string; stop_pct: number; notional: number; benchmark: string; entry_basis?: EntryBasis; capital?: number; ticket?: number; max_open?: number; sector_cap?: number; ticket_before?: number; size_from?: string };
  screens: { id: string; name: string; version: number; started_on: string }[]; runs: RunIn[]; picks: Pick[];
  voids: { pick_id: string; date: string; reason: string }[]; transitions: { screen_id: string; run_date: string; entered: string[]; exited: string[]; still_in: string[] }[];
  refusals: { screen_id: string; symbol: string; refused_on: string; price_at_refusal: number | null }[]; book_days: BookDay[]; aggregates: Aggregate[];
  /** The benchmark's close on the record's first book day, written ONCE (22 Nov 2026). The first night's build did not store it, and book_days are append-only, so it lives beside them: the chart's Nifty 500 line starts from it. Never changed once set (assertAppendOnly). */
  benchmark_start?: { date: string; close: number; source: string } }
export interface Inputs { as_of: string; built_on: string; runs: RunIn[]; bars: Bars; benchmark_close: number | null; screens?: Ledger['screens'] }

export const emptyLedger = (basis: EntryBasis = 'signal-close', ticket: number = TICKET): Ledger => ({ schema: SCHEMA, as_of: null, built_on: null, config: { charges_version: CHARGES_VERSION, stop_pct: STOP_PCT, notional: ticket, benchmark: '^CRSLDX (Nifty 500 price index, no dividends)', entry_basis: basis, capital: CAPITAL, ticket, max_open: MAX_OPEN, sector_cap: SECTOR_CAP, ...(ticket === TICKET ? { ticket_before: TICKET_BEFORE, size_from: SIZE_FROM } : {}) },
  screens: [], runs: [], picks: [], voids: [], transitions: [], refusals: [], book_days: [], aggregates: [] });

/** Honesty label for any statistic. */
export const honesty = (n: number): string | null => (n < SMALL_N ? `n = ${n} — too few to conclude anything` : null);

const clone = <T,>(x: T): T => JSON.parse(JSON.stringify(x));
const dates = (b: Record<string, Bar> | undefined, after: string) => Object.keys(b ?? {}).filter((d) => d > after).sort();
const buyFill = (date: string, px: number, ticket: number): Fill => { const qty = Math.floor(ticket / px); return { date, side: 'buy', qty, price: px, charges: chargesFor('buy', qty, px) }; };
const sellFill = (date: string, qty: number, px: number): Fill => ({ date, side: 'sell', qty, price: px, charges: chargesFor('sell', qty, px) });

/** One share costs more than the position size: the pick is voided with its reason (it stays on the record), never bought as an oversized single share. */
function unaffordable(p: Pick, px: number, date: string, ticket: number): boolean { if (Math.floor(ticket / px) >= 1) return false; p.status = 'voided'; p.voided = { date, reason: `one share costs ₹${px.toLocaleString('en-IN')}, more than the ₹${ticket.toLocaleString('en-IN')} position size, so no whole share could be bought` }; return true; }
/** Advance one pick through every bar it has not yet seen. Deterministic: depends only on the pick and the bars. */
/** The run dates on which a pick's screen listed its name (its top five; the passing list on runs that kept no listed list): what holdLimit reads to keep a
 *  still-listed name past one month. Not `taken`: a name already held is listed but not taken again, which is exactly the name to keep. */
export const listedRuns = (L: { runs: { screen_id: string; run_date: string; listed?: string[]; passed: string[] }[] }, p: { screen_id: string; symbol: string }): string[] =>
  L.runs.filter((r) => r.screen_id === p.screen_id && (r.listed ?? r.passed).includes(p.symbol)).map((r) => r.run_date).sort();
/** The ticket a buy on `date` takes: positions bought from the ledger's size_from take its ticket, earlier ones its ticket_before (28 Dec 2026: ₹5 lakh from 29 Dec, ₹3.3 lakh before). */
const sizeFor = (date: string, ticket: number, before: { from?: string; ticket?: number }): number => (before.from && before.ticket && date < before.from ? before.ticket : ticket);
function advance(p: Pick, bars: Record<string, Bar> | undefined, asOf: string, basis: EntryBasis, ticket: number, before: { from?: string; ticket?: number } = {}, listed: readonly string[] = []): void {
  if (p.status === 'closed' || p.status === 'voided') return;
  const close = basis === 'signal-close', paused = PAUSED[p.screen_id];
  if (p.status === 'pending' && paused && p.first_listed_run >= paused.on) { p.status = 'voided'; p.voided = { date: paused.on, reason: 'its screen was paused before the entry fill' }; return; }
  if (p.status === 'pending') {
    if (close) { const d = p.first_listed_run, b = bars?.[d]; if (!b || d > asOf || !(b.c > 0)) return; const t = sizeFor(d, ticket, before); if (unaffordable(p, b.c, d, t)) return; p.fills.push(buyFill(d, b.c, t)); p.rule = ruleFor(p.screen_id); p.stop = r2(b.c * (1 - p.rule.stop_pct / 100)); p.status = 'open'; }
    else { const d = dates(bars, p.first_listed_run)[0]; if (!d || d > asOf) return; const px = bars![d].o; if (!(px > 0)) return; const t = sizeFor(d, ticket, before); if (unaffordable(p, px, d, t)) return; p.fills.push(buyFill(d, px, t)); p.rule = ruleFor(p.screen_id); p.stop = r2(px * (1 - p.rule.stop_pct / 100)); p.status = 'open'; }
  }
  const entryDate = p.fills[0].date; const qty = p.fills.reduce((a, f) => a + (f.side === 'buy' ? f.qty : -f.qty), 0); const entryPx = p.fills[0].price;
  // Calls entered before ADR-017 get the rule of their screen once, before any of them had exited (n closed was 0); the fills are untouched
  if (!p.rule) { p.rule = ruleFor(p.screen_id); p.stop = r2(entryPx * (1 - p.rule.stop_pct / 100)); }
  const rule = p.rule, target = r2(entryPx * (1 + rule.target_pct / 100)), limit = holdLimit(entryDate, listed); let peak = entryPx;
  // signal-close: the entry day itself cannot hit the stop (filled at its close); next-open: from the entry day (filled at its open, so its low can breach)
  for (const d of Object.keys(bars ?? {}).filter((x) => (close ? x > entryDate : x >= entryDate)).sort()) {
    if (d > asOf) break; const b = bars![d];
    const level = rule.trailing ? Math.max(p.stop!, r2(peak * (1 - rule.stop_pct / 100))) : p.stop!;     // trailing: from the highest close up to the PREVIOUS session
    if (b.l <= level) { p.fills.push(sellFill(d, qty, Math.min(level, b.o))); p.status = 'closed'; p.exit_reason = b.o <= level ? 'gap-stop' : 'stop'; return; }
    if (b.h >= target) { p.fills.push(sellFill(d, qty, Math.max(target, b.o))); p.status = 'closed'; p.exit_reason = b.o >= target ? 'gap-target' : 'target'; return; }
    if (p.exit_after && (close ? d >= p.exit_after : d > p.exit_after)) { p.fills.push(sellFill(d, qty, close ? b.c : b.o)); p.status = 'closed'; p.exit_reason = 'dropped'; return; }
    if (d >= limit) { p.fills.push(sellFill(d, qty, b.c)); p.status = 'closed'; p.exit_reason = 'time'; return; }
    if (paused && d >= paused.on) { p.fills.push(sellFill(d, qty, b.c)); p.status = 'closed'; p.exit_reason = 'paused'; return; }   // the screen is paused: close at this session's close
    peak = Math.max(peak, b.c);
  }
}
/** The bar the position is marked on: its latest close on or before as_of; null if none. */
const markOf = (bars: Record<string, Bar> | undefined, asOf: string) => { const d = Object.keys(bars ?? {}).filter((x) => x <= asOf).sort().pop(); return d ? bars![d].c : null; };

/** One book row: every entered pick of the screen (or all screens), marked on its latest close on or before asOf. */
export function bookRow(L: Ledger, sid: string, asOf: string, mark: (symbol: string) => number | null, benchmark_close: number | null): BookDay {
  let realised = 0, unrealised = 0, open = 0, committed = 0;
  for (const p of L.picks) { if (p.status === 'voided' || p.status === 'pending' || (sid !== 'all' && p.screen_id !== sid)) continue;
    const r = evaluate(p.fills, p.stop!, p.status === 'open' ? mark(p.symbol) : null);
    realised += r.realised; unrealised += r.unrealised; committed += p.fills[0].qty * p.fills[0].price; if (p.status === 'open') open++; }
  // BookDay.equity (legacy name) is the cumulative P&L: realised + unrealised. It is not the account value — see BookDay.
  return { date: asOf, screen_id: sid, equity: r2(realised + unrealised), committed: r2(committed), realised: r2(realised), unrealised: r2(unrealised), open_n: open, benchmark_close };
}
/** The rebuilt row for the same day, keeping the figures it replaces; the old row unchanged when nothing differs. */
export function restate(old: BookDay, now: BookDay, on: string): BookDay {
  if (FIGURES.every((k) => old[k] === now[k])) return old;
  return { ...now, benchmark_close: old.benchmark_close, restated: { on, reason: SAME_DAY_RUN, was: figuresOf(old) } };
}
export function buildNext(prev: Ledger, inp: Inputs): Ledger {
  const L = clone(prev); L.as_of = inp.as_of; L.built_on = inp.built_on;
  for (const s of inp.screens ?? []) if (!L.screens.find((x) => x.id === s.id)) L.screens.push(s);
  for (const run of inp.runs) {
    if (L.runs.find((r) => r.screen_id === run.screen_id && r.run_date === run.run_date)) continue;    // a repeated run is a no-op, never a rewrite
    L.runs.push(clone(run));
    const priorRun = L.runs.filter((r) => r.screen_id === run.screen_id && r.run_date < run.run_date).pop();
    const before = new Set(priorRun?.passed ?? []), now = new Set(run.passed);
    L.transitions.push({ screen_id: run.screen_id, run_date: run.run_date, entered: [...now].filter((s) => !before.has(s)).sort(), exited: [...before].filter((s) => !now.has(s)).sort(), still_in: [...now].filter((s) => before.has(s)).sort() });
    const pausedRun = PAUSED[run.screen_id] && run.run_date >= PAUSED[run.screen_id].on;   // a paused screen opens nothing new
    for (const sym of pausedRun ? [] : run.taken ?? run.passed) {
      const live = L.picks.find((p) => p.screen_id === run.screen_id && p.symbol === sym && (p.status === 'pending' || p.status === 'open'));
      if (live) { live.exit_after = null; continue; }
      L.picks.push({ id: `${run.screen_id}:${sym}:${run.run_date}`, screen_id: run.screen_id, symbol: sym, first_listed_run: run.run_date, status: 'pending', fills: [], stop: null, exit_after: null, exit_reason: null, voided: null });
    }
    for (const p of L.picks) if (p.screen_id === run.screen_id && (p.status === 'open' || p.status === 'pending') && !now.has(p.symbol) && !p.exit_after) {
      if (p.status === 'pending') { p.status = 'voided'; p.voided = { date: run.run_date, reason: 'dropped from the list before the entry fill' }; L.voids.push({ pick_id: p.id, date: run.run_date, reason: p.voided.reason }); }
      else if (p.rule?.exit_on_drop ?? ruleFor(p.screen_id).exit_on_drop) p.exit_after = run.run_date;
    }
    for (const sym of run.refused ?? []) L.refusals.push({ screen_id: run.screen_id, symbol: sym, refused_on: run.run_date, price_at_refusal: inp.bars[sym]?.[run.run_date]?.c ?? null });
  }
  const basis = L.config.entry_basis ?? 'next-open', ticket = L.config.ticket ?? NOTIONAL, before = { from: L.config.size_from, ticket: L.config.ticket_before }; for (const p of L.picks) { advance(p, inp.bars[p.symbol], inp.as_of, basis, ticket, before, listedRuns(L, p)); if (p.status === 'voided' && p.voided && !L.voids.find((v) => v.pick_id === p.id)) L.voids.push({ pick_id: p.id, date: p.voided.date, reason: p.voided.reason }); }
  // book day: one append-only row per screen and for "all", for this as_of. A same-session rebuild that applied a new weekly run (the Friday nightly writes the
  // Friday row, then Friday's weekly run lands on Saturday and fills at Friday's close) restates that day's rows; any other existing row is never replaced.
  const ids = [...new Set(L.picks.map((p) => p.screen_id).concat(L.screens.map((s) => s.id)))].sort();
  const mark = (sym: string) => markOf(inp.bars[sym], inp.as_of), sameDayRun = prev.as_of === inp.as_of && L.runs.length > prev.runs.length;
  for (const sid of [...ids, 'all']) {
    const now = bookRow(L, sid, inp.as_of, mark, inp.benchmark_close), i = L.book_days.findIndex((b) => b.date === inp.as_of && b.screen_id === sid);
    if (i < 0) L.book_days.push(now); else if (sameDayRun) L.book_days[i] = restate(L.book_days[i], now, inp.built_on);
  }
  L.aggregates = [...ids, 'all'].map((sid) => aggregate(L, sid, inp));
  return L;
}

/** The sessions a night must record: every NSE session after the ledger's last day, up to and including `asOf`, that the benchmark traded; the last is always `asOf`.
 *  27 Nov 2026: the ledger used to take only the benchmark's newest day, and Yahoo posts that bar late on some nights (timely on 25 Nov, late on 24 and 26 Nov), so a night that saw
 *  a late benchmark recorded nothing new and the next night jumped over the missing session for good (book days 17, 18, 20, 23, 25 Nov, with 19, 24 and 26 missing).
 *  A first-ever ledger (no last day) and a same-day rerun record just `asOf`. */
export function sessionsToRecord(prevAsOf: string | null, asOf: string, benchmark: Record<string, number>, isSession: (d: string) => boolean): string[] {
  if (!prevAsOf || asOf <= prevAsOf) return [asOf];
  const days = Object.keys(benchmark).filter((d) => d > prevAsOf && d < asOf && isSession(d)).sort();
  return [...days, asOf];
}

export interface CatchUpInputs { as_of: string; built_on: string; runs: RunIn[]; bars: Bars; benchmark: Record<string, number>; screens?: Ledger['screens'] }
/** Records every missed session in order, exactly as an on-time night would have: each day advances the positions only as far as that day (so a stop hit on the 26th never touches the 25th's equity),
 *  gets its own book day with that day's benchmark close, and the weekly runs dated on or before it are applied first. Runs dated after the last day still apply on the last, as before.
 *  Returns every step, oldest first, so each day's file can be written; the last step is the new ledger. */
export function buildCatchUp(prev: Ledger, inp: CatchUpInputs, isSession: (d: string) => boolean): { date: string; ledger: Ledger }[] {
  const days = sessionsToRecord(prev.as_of, inp.as_of, inp.benchmark, isSession), steps: { date: string; ledger: Ledger }[] = [];
  let L = prev; const pending = [...inp.runs];
  days.forEach((d, i) => {
    const last = i === days.length - 1, take = pending.filter((r) => last || r.run_date <= d);
    for (const r of take) pending.splice(pending.indexOf(r), 1);
    L = buildNext(L, { as_of: d, built_on: inp.built_on, runs: take, bars: inp.bars, benchmark_close: inp.benchmark[d] ?? null, screens: inp.screens });
    steps.push({ date: d, ledger: L });
  });
  return steps;
}

export function aggregate(L: Ledger, sid: string, inp: { bars: Bars; as_of: string }): Aggregate {
  const ps = L.picks.filter((p) => sid === 'all' || p.screen_id === sid), closed = ps.filter((p) => p.status === 'closed');
  const res = closed.map((p) => ({ p, r: evaluate(p.fills, p.stop!, null), exit: p.fills[p.fills.length - 1].date })).sort((a, b) => a.exit.localeCompare(b.exit));
  const wins = res.filter((x) => x.r.total > 0), losses = res.filter((x) => x.r.total <= 0), n = res.length;
  const mean = (a: number[]) => (a.length ? r2(a.reduce((x, y) => x + y, 0) / a.length) : null);
  let streak = 0, longest = 0; for (const x of res) { if (x.r.total <= 0) { streak++; longest = Math.max(longest, streak); } else streak = 0; }
  const curve = L.book_days.filter((b) => b.screen_id === sid).sort((a, b) => a.date.localeCompare(b.date)).map(dayPnl);
  let peak = 0, dd = 0; for (const e of curve) { peak = Math.max(peak, e); dd = Math.min(dd, e - peak); }
  return { screen_id: sid, as_of: inp.as_of, n_picks: ps.length, n_open: ps.filter((p) => p.status === 'open' || p.status === 'pending').length, n_closed: n, n_void: ps.filter((p) => p.status === 'voided').length,
    win_rate: n ? r2(wins.length / n) : null, expectancy_r: mean(res.map((x) => x.r.r ?? 0)), avg_win: mean(wins.map((x) => x.r.total)), avg_loss: mean(losses.map((x) => x.r.total)),
    max_drawdown: r2(dd), longest_losing_streak: longest, honesty: honesty(n) };
}

/** Structural validation. Returns reasons; empty means valid. */
export function validate(L: Ledger): string[] {
  const bad: string[] = [];
  if (L.schema !== SCHEMA) bad.push(`schema is ${L.schema}`);
  const ids = L.picks.map((p) => p.id); if (new Set(ids).size !== ids.length) bad.push('duplicate pick ids');
  for (const p of L.picks) {
    if (p.status === 'voided' && !(p.voided && p.voided.reason)) bad.push(`${p.id} voided without a reason`);
    if ((p.status === 'open' || p.status === 'closed') && (p.stop == null || p.fills.length === 0)) bad.push(`${p.id} ${p.status} without fills or stop`);
    if (p.status === 'closed' && p.fills.filter((f) => f.side === 'sell').length === 0) bad.push(`${p.id} closed without an exit`);
    if (p.rule && p.fills.length && p.stop != null && Math.abs(p.stop - r2(p.fills[0].price * (1 - p.rule.stop_pct / 100))) > 0.011) bad.push(`${p.id} initial stop does not match its recorded exit rule`);
    for (const f of p.fills) if (!(f.qty > 0 && f.price > 0)) bad.push(`${p.id} has a bad fill`);
  }
  for (const v of L.voids) if (!v.reason) bad.push(`void ${v.pick_id} has no reason`);
  const keys = L.book_days.map((b) => `${b.date}|${b.screen_id}`); if (new Set(keys).size !== keys.length) bad.push('duplicate book days');
  for (const a of L.aggregates) if (a.n_closed < SMALL_N && !a.honesty) bad.push(`aggregate ${a.screen_id} lacks its small-n label`);
  return bad;
}
/** The one rewrite the guard accepts: the latest day's row, rebuilt by a build on that same day, carrying the figures it replaced. */
function restatedLatest(prev: Ledger, old: BookDay, now: BookDay | undefined, nextAsOf: string | null): boolean {
  if (!now?.restated || !prev.as_of || old.date !== prev.as_of || nextAsOf !== prev.as_of) return false;
  return now.date === old.date && now.screen_id === old.screen_id && now.benchmark_close === old.benchmark_close && !!now.restated.on && now.restated.reason === SAME_DAY_RUN
    && FIGURES.every((k) => now.restated!.was[k] === old[k] && Number.isFinite(now[k]));
}
/** History may only grow. Returns the violations; empty means next extends prev without rewriting it. */
export function assertAppendOnly(prev: Ledger, next: Ledger): string[] {
  const bad: string[] = [], same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);
  for (const k of ['runs', 'transitions', 'voids', 'book_days', 'refusals'] as const) {
    if (next[k].length < prev[k].length) bad.push(`${k} shrank`);
    prev[k].forEach((row, i) => { if (!same(row, next[k][i]) && !(k === 'book_days' && restatedLatest(prev, row as BookDay, next.book_days[i], next.as_of))) bad.push(`${k}[${i}] was rewritten`); });
  }
  if (prev.benchmark_start && !same(prev.benchmark_start, next.benchmark_start)) bad.push('benchmark_start was rewritten');
  for (const p of prev.picks) {
    const n = next.picks.find((x) => x.id === p.id); if (!n) { bad.push(`pick ${p.id} was deleted`); continue; }
    p.fills.forEach((f, i) => { if (!same(f, n.fills[i])) bad.push(`pick ${p.id} fill ${i} was rewritten`); });
    if (p.status === 'voided' && !same(p.voided, n.voided)) bad.push(`void on ${p.id} was changed`);
    if ((p.status === 'closed' || p.status === 'voided') && n.status !== p.status) bad.push(`pick ${p.id} left ${p.status}`);
  }
  return bad;
}

/** The ledger as the site shows it (28 Dec 2026, owner: "remove from all the previous histories, imagining they did not exist"): a paused
 *  screen's calls, runs, transitions, refusals, voids, book rows and aggregates are taken out of view, and the book's 'all' rows are rebuilt as
 *  the sum of the screens that remain — the same sum bookRow makes, so the book reads as if the paused screen never ran. The stored file is
 *  untouched and stays the full record. Pure and idempotent. */
export function withoutPaused(L: Ledger): Ledger {
  const gone = (sid: string) => !!PAUSED[sid];
  if (!L.picks.some((p) => gone(p.screen_id)) && !L.runs.some((r) => gone(r.screen_id)) && !L.book_days.some((b) => gone(b.screen_id))) return L;
  const goneIds = new Set(L.picks.filter((p) => gone(p.screen_id)).map((p) => p.id));
  const rows = L.book_days.filter((b) => b.screen_id !== 'all' && !gone(b.screen_id));
  const all = L.book_days.filter((b) => b.screen_id === 'all').map((a) => {
    const same = rows.filter((b) => b.date === a.date), sum = (k: 'equity' | 'committed' | 'realised' | 'unrealised') => r2(same.reduce((x, b) => x + b[k], 0));
    return { date: a.date, screen_id: 'all', equity: sum('equity'), committed: sum('committed'), realised: sum('realised'), unrealised: sum('unrealised'), open_n: same.reduce((x, b) => x + b.open_n, 0), benchmark_close: a.benchmark_close } as BookDay;
  });
  const V: Ledger = { ...L, screens: L.screens.filter((s) => !gone(s.id)), runs: L.runs.filter((r) => !gone(r.screen_id)), picks: L.picks.filter((p) => !gone(p.screen_id)),
    voids: L.voids.filter((v) => !goneIds.has(v.pick_id)), transitions: L.transitions.filter((t) => !gone(t.screen_id)), refusals: L.refusals.filter((r) => !gone(r.screen_id)),
    book_days: L.book_days.filter((b) => !gone(b.screen_id)).map((b) => (b.screen_id === 'all' ? all.find((a) => a.date === b.date)! : b)) };
  V.aggregates = L.aggregates.filter((a) => !gone(a.screen_id)).map((a) => (a.screen_id === 'all' ? aggregate(V, 'all', { bars: {}, as_of: a.as_of }) : a));
  return V;
}
