/* The work queue (Ramp pattern, the build command's Phase 3 assignment for Tripwire Today): one night of the ledger read as
   a queue — what closed, what was taken, what was passed over and why, and what falls due at the next session. Every item is
   derived from the same modules the Book and Record read (planAutoBook's event log, buildLedgerView's lifecycles, the filed
   outcomes); nothing here computes a second version of a figure. Pure: the page passes the ledger pieces in. */
import { longDate, px } from './fmt.ts';

export interface QueuePick { id: string; sym: string; engine: string; asOf: string; ref: number; stop: number; horizon: number }
export interface QueueOutcome { status: string; exitDay?: string; reason?: string; r?: number | null; sessions?: number }
export interface QueueLifecycle { pickId: string; sym: string; engine: string; asOf: string; state: string; exitDay: string | null; r: number | null }
export interface QueueEvent { day: string; kind: string; sym: string; engine: string; text: string }
export interface QueueFunnelName { sym: string; name: string; kind: 'wide-stop' | 'not-picked'; detail: string }
export interface QueueDay { asOf: string; engines?: Record<string, { eligible: number; passed: number; picked: number; skippedWideStop: number }>; funnel?: Record<string, QueueFunnelName[]> }
export interface QueueItem { sym: string; engine: string; detail: string; r?: number | null }
export interface QueueGroup { id: 'closed' | 'taken' | 'skipped' | 'due'; title: string; items: QueueItem[]; notes: string[] }
export interface TodayQueue { asOf: string; nextDay: string; groups: QueueGroup[]; counts: { closed: number; taken: number; skipped: number; due: number; timeExits: number; entries: number; alreadyHeld: number; passedOver: number }; closedNetR: number | null }

const stripRefusal = (text: string) => text.replace(/^Not taken: \S+ \([^)]*\)\.\s*/, '');
const stripSkip = (text: string) => text.replace(/^Skipped at the open: \S+\.\s*/, '');

export function buildTodayQueue(args: {
  day: QueueDay; nextDay: string;
  log: QueueEvent[]; lifecycles: QueueLifecycle[]; outcomes: Record<string, QueueOutcome>;
  picksById: Map<string, QueuePick>; taken: { pick: QueuePick; qty: number }[];
  engineName: (id: string) => string;
}): TodayQueue {
  const { day, nextDay, log, lifecycles, outcomes, picksById, taken, engineName } = args;
  const asOf = day.asOf;

  const closedLc = lifecycles.filter((x) => x.state === 'closed' && x.exitDay === asOf).sort((a, b) => a.sym.localeCompare(b.sym));
  const closed: QueueItem[] = closedLc.map((x) => ({ sym: x.sym, engine: x.engine, detail: outcomes[x.pickId]?.reason ?? 'Closed', r: x.r }));
  const closedNetR = closed.length > 0 && closed.every((i) => typeof i.r === 'number' && Number.isFinite(i.r))
    ? Math.round(closed.reduce((a, i) => a + (i.r as number), 0) * 100) / 100 : null;

  const takenItems: QueueItem[] = taken.filter((t) => t.pick.asOf === asOf).sort((a, b) => a.pick.sym.localeCompare(b.pick.sym))
    .map((t) => ({ sym: t.pick.sym, engine: t.pick.engine, detail: `${t.qty.toLocaleString('en-IN')} shares · enters at the next open, ${longDate(nextDay)} · stop ₹${px(t.pick.stop)}` }));

  const skipped: QueueItem[] = [];
  for (const e of log) {
    if (e.day !== asOf) continue;
    if (e.kind === 'refused') skipped.push({ sym: e.sym, engine: e.engine, detail: stripRefusal(e.text) });
    else if (e.kind === 'skipped') skipped.push({ sym: e.sym, engine: e.engine, detail: stripSkip(e.text) });
  }
  /* A name the book already holds, or has already picked, signalling again is not a skip (28 Dec 2026: 21 of the 50
     "skipped" on 24 Dec were names already in the book). They are counted in a note, not in the list. */
  let held = 0;
  for (const [engine, names] of Object.entries(day.funnel ?? {})) for (const f of names) { if (/Already open or awaiting entry/i.test(f.detail)) { held++; continue; } skipped.push({ sym: f.sym, engine, detail: f.detail }); }
  skipped.sort((a, b) => a.sym.localeCompare(b.sym));
  const notes: string[] = [];
  if (held) notes.push(`${held} more ${held === 1 ? 'name' : 'names'} passed the rules but ${held === 1 ? 'is' : 'are'} already in the book, so ${held === 1 ? 'it is' : 'they are'} not counted as skipped.`);
  for (const [engine, f] of Object.entries(day.engines ?? {})) {
    const named = (day.funnel?.[engine] ?? []);
    const unnamedNotPicked = Math.max(0, f.passed - f.picked) - named.filter((n) => n.kind === 'not-picked').length;
    const unnamedWide = Math.max(0, f.skippedWideStop) - named.filter((n) => n.kind === 'wide-stop').length;
    const parts: string[] = [];
    if (unnamedNotPicked > 0) parts.push(`${unnamedNotPicked} more passed and ${unnamedNotPicked === 1 ? 'was' : 'were'} not picked`);
    if (unnamedWide > 0) parts.push(`${unnamedWide} more ${unnamedWide === 1 ? 'was' : 'were'} set aside by the wide-stop rule`);
    if (parts.length) notes.push(`${engineName(engine)}: ${parts.join('; ')} — the names were not recorded for this night; the counts are the record.`);
  }

  /* Due: names picked on an EARLIER night still waiting for their open, and positions whose time limit falls at the next close.
     Tonight's picks are listed once, under Taken (28 Dec 2026: AEGISLOG was counted both as entered and as pending). */
  const due: QueueItem[] = [];
  const tonight = new Set(takenItems.map((t) => t.sym + '|' + t.engine));
  for (const x of lifecycles.filter((x) => x.state === 'awaiting' && !tonight.has(x.sym + '|' + x.engine)).sort((a, b) => a.sym.localeCompare(b.sym))) {
    const p = picksById.get(x.pickId);
    due.push({ sym: x.sym, engine: x.engine, detail: `Taken on ${p ? longDate(p.asOf) : 'an earlier night'} · enters at the next open, ${longDate(nextDay)}, if the entry gap rule allows` });
  }
  for (const x of lifecycles.filter((x) => x.state === 'open')) {
    const p = picksById.get(x.pickId); const o = outcomes[x.pickId];
    if (!p || !o || typeof o.sessions !== 'number') continue;
    if (p.horizon - o.sessions === 1) due.push({ sym: x.sym, engine: x.engine, detail: `Session ${o.sessions} of ${p.horizon} held · the written time exit falls at the next close, ${longDate(nextDay)}, unless the stop or a target ends it first` });
  }
  due.sort((a, b) => a.sym.localeCompare(b.sym));

  const groups: QueueGroup[] = [
    { id: 'closed', title: 'Closed at this close', items: closed, notes: [] },
    { id: 'taken', title: 'Taken tonight', items: takenItems, notes: [] },
    { id: 'skipped', title: 'Passed over, with reasons', items: skipped, notes },
    { id: 'due', title: 'Due at the next session', items: due, notes: [] },
  ];
  /* Passed over, counted the Edition's way: from the same filed per-rule funnel (passed minus picked, floored
     at 0, summed over rules), never from the named items below — the named list is only the ones with a recorded
     reason, so the two counts answer different questions and are labelled differently wherever they appear. */
  const passedOver = Object.values(day.engines ?? {}).reduce((a, f) => a + Math.max(0, f.passed - f.picked), 0);
  const timeExits = due.filter((d) => /time exit/.test(d.detail)).length;
  return { asOf, nextDay, groups, counts: { closed: closed.length, taken: takenItems.length, skipped: skipped.length, due: due.length, timeExits, entries: due.length - timeExits, alreadyHeld: held, passedOver }, closedNetR };
}

/** Whether one recorded night has fully run its course: nothing from it still open, awaiting entry, or waiting on an
 *  outcome. The calm-completion state for the edition index (Things 3 pattern). */
export function nightState(asOf: string, lifecycles: QueueLifecycle[], outcomes: Record<string, QueueOutcome>, pickIds: string[]): { open: number; awaiting: number; pending: number; settled: boolean } {
  const open = lifecycles.filter((x) => x.asOf === asOf && x.state === 'open').length;
  const awaiting = lifecycles.filter((x) => x.asOf === asOf && x.state === 'awaiting').length;
  /* A taken pick's outcome reads pending until its entry replays, but that pick is already counted above as awaiting:
     pending here counts only the night's other observations still waiting on an outcome, so the three never double-count. */
  const covered = new Set(lifecycles.filter((x) => x.asOf === asOf && (x.state === 'open' || x.state === 'awaiting')).map((x) => x.pickId));
  const pending = pickIds.filter((id) => outcomes[id]?.status === 'pending' && !covered.has(id)).length;
  return { open, awaiting, pending, settled: open + awaiting + pending === 0 };
}
