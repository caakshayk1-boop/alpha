import assert from 'node:assert/strict';
import test from 'node:test';
import { buildTodayQueue, nightState, type QueueDay, type QueueEvent, type QueueLifecycle, type QueueOutcome, type QueuePick } from '../src/lib/today-queue.ts';

const name = (id: string) => ({ MOM: 'Momentum', QLT: 'Quality', ST: 'Short-Term' } as Record<string, string>)[id] ?? id;
const pick = (id: string, sym: string, engine: string, asOf: string, extra: Partial<QueuePick> = {}): QueuePick => ({ id, sym, engine, asOf, ref: 100, stop: 90, horizon: 20, ...extra });
const day: QueueDay = { asOf: '2026-12-02', engines: { MOM: { eligible: 425, passed: 36, picked: 5, skippedWideStop: 0 }, QLT: { eligible: 425, passed: 17, picked: 5, skippedWideStop: 2 } } };

test('the queue reads one night: closes with their reasons and R, takes, refusals, dues', () => {
  const picks = [pick('a', 'AAA', 'MOM', '2026-12-02'), pick('b', 'BBB', 'QLT', '2026-12-01', { horizon: 60 }), pick('c', 'CCC', 'ST', '2026-12-02')];
  const picksById = new Map(picks.map((p) => [p.id, p]));
  const lifecycles: QueueLifecycle[] = [
    { pickId: 'a', sym: 'AAA', engine: 'MOM', asOf: '2026-12-02', state: 'awaiting', exitDay: null, r: null },
    { pickId: 'b', sym: 'BBB', engine: 'QLT', asOf: '2026-12-01', state: 'open', exitDay: null, r: -0.2 },
    { pickId: 'x', sym: 'OLD', engine: 'MOM', asOf: '2026-11-20', state: 'closed', exitDay: '2026-12-02', r: 1.7 },
    { pickId: 'y', sym: 'OLD2', engine: 'ST', asOf: '2026-11-21', state: 'closed', exitDay: '2026-12-01', r: -1 },
  ];
  const outcomes: Record<string, QueueOutcome> = {
    b: { status: 'open', sessions: 59 },
    x: { status: 'closed', reason: 'Time exit after 20 sessions' },
    y: { status: 'closed', reason: 'Stop' },
  };
  const log: QueueEvent[] = [
    { day: '2026-12-02', kind: 'refused', sym: 'NOPE', engine: 'MOM', text: 'Not taken: NOPE (MOM). The book is full: 50 positions are running.' },
    { day: '2026-12-02', kind: 'taken', sym: 'CCC', engine: 'ST', text: 'Taken: CCC (ST), 10 shares.' },
    { day: '2026-12-01', kind: 'refused', sym: 'PAST', engine: 'MOM', text: 'Not taken: PAST (MOM). The same name is already held.' },
  ];
  const q = buildTodayQueue({ day, nextDay: '2026-12-03', log, lifecycles, outcomes, picksById, taken: [{ pick: picks[2], qty: 10 }, { pick: picks[0], qty: 5 }], engineName: name });
  const g = Object.fromEntries(q.groups.map((x) => [x.id, x]));
  assert.deepEqual(g.closed.items.map((i) => i.sym), ['OLD']);
  assert.equal(g.closed.items[0].detail, 'Time exit after 20 sessions');
  assert.equal(q.closedNetR, 1.7);
  assert.deepEqual(g.taken.items.map((i) => i.sym), ['AAA', 'CCC']);
  assert.match(g.taken.items[0].detail, /next open, 3 Dec 2026/);
  assert.deepEqual(g.skipped.items.map((i) => i.sym), ['NOPE']);
  assert.equal(g.skipped.items[0].detail, 'The book is full: 50 positions are running.');
  /* BBB: 59 of 60 held — the time exit falls at the next close. AAA awaits entry, but it was picked tonight, so it is listed
     once, under taken (28 Dec 2026: a name picked that night was counted as both entered and pending). */
  assert.deepEqual(g.due.items.map((i) => i.sym), ['BBB']);
  assert.match(g.due.items[0].detail, /Session 59 of 60 held/);
  /* Nights before the funnel record kept counts only: the notes say so, with no invented names. */
  assert.equal(g.skipped.notes.length, 2);
  assert.match(g.skipped.notes[0], /Momentum: 31 more passed and were not picked/);
  assert.match(g.skipped.notes[1], /Quality: 12 more passed and were not picked; 2 more were set aside by the wide-stop rule/);
  assert.deepEqual(q.counts, { closed: 1, taken: 2, skipped: 1, due: 1, timeExits: 1, entries: 0, alreadyHeld: 0, passedOver: 43 });
});

/* The passed-over total is the Edition funnel's own arithmetic (passed minus picked per rule, summed),
   never the count of named items — the two answer different questions. */
test('passedOver comes from the funnel record, not from the named items', () => {
  const q = buildTodayQueue({ day, nextDay: '2026-12-03', log: [], lifecycles: [], outcomes: {}, picksById: new Map(), taken: [], engineName: name });
  assert.equal(q.counts.passedOver, (36 - 5) + (17 - 5));
  assert.equal(q.counts.skipped, 0);
});

test('funnel names join the skipped group, and the unnamed remainder shrinks to zero', () => {
  const d2: QueueDay = { asOf: '2026-12-04', engines: { MOM: { eligible: 10, passed: 4, picked: 2, skippedWideStop: 1 } }, funnel: { MOM: [
    { sym: 'WIDE', name: 'Wide Co', kind: 'wide-stop', detail: 'The stop would sit 20.0% below the close.' },
    { sym: 'LEFT', name: 'Left Co', kind: 'not-picked', detail: 'Book full.' },
    { sym: 'HELD', name: 'Held Co', kind: 'not-picked', detail: 'Already open.' },
  ] } };
  const q = buildTodayQueue({ day: d2, nextDay: '2026-12-05', log: [], lifecycles: [], outcomes: {}, picksById: new Map(), taken: [], engineName: name });
  const skipped = q.groups.find((x) => x.id === 'skipped')!;
  assert.deepEqual(skipped.items.map((i) => i.sym), ['HELD', 'LEFT', 'WIDE']);
  assert.deepEqual(skipped.notes, []);
  assert.equal(q.counts.skipped, 3);
});

test('closed net R is withheld when any close lacks a recorded R', () => {
  const lifecycles: QueueLifecycle[] = [{ pickId: 'x', sym: 'OLD', engine: 'MOM', asOf: '2026-11-20', state: 'closed', exitDay: '2026-12-02', r: null }];
  const q = buildTodayQueue({ day, nextDay: '2026-12-03', log: [], lifecycles, outcomes: { x: { status: 'closed', reason: 'Stop' } }, picksById: new Map(), taken: [], engineName: name });
  assert.equal(q.counts.closed, 1);
  assert.equal(q.closedNetR, null);
});

test('nightState: settled only when nothing from the night is open, awaiting or pending', () => {
  const lifecycles: QueueLifecycle[] = [
    { pickId: 'a', sym: 'A', engine: 'MOM', asOf: '2026-12-01', state: 'closed', exitDay: '2026-12-02', r: 1 },
    { pickId: 'b', sym: 'B', engine: 'MOM', asOf: '2026-12-01', state: 'open', exitDay: null, r: null },
  ];
  const outcomes: Record<string, QueueOutcome> = { a: { status: 'closed' }, b: { status: 'open' }, c: { status: 'pending' } };
  assert.deepEqual(nightState('2026-12-01', lifecycles, outcomes, ['a', 'b']), { open: 1, awaiting: 0, pending: 0, settled: false });
  assert.deepEqual(nightState('2026-12-01', lifecycles, outcomes, ['a', 'b', 'c']), { open: 1, awaiting: 0, pending: 1, settled: false });
  /* an awaiting pick whose outcome still reads pending is counted once, as awaiting */
  const lc2: QueueLifecycle[] = [{ pickId: 't', sym: 'T', engine: 'MOM', asOf: '2026-12-01', state: 'awaiting', exitDay: null, r: null }];
  assert.deepEqual(nightState('2026-12-01', lc2, { t: { status: 'pending' } }, ['t']), { open: 0, awaiting: 1, pending: 0, settled: false });
  assert.deepEqual(nightState('2026-11-01', lifecycles, outcomes, ['a']), { open: 0, awaiting: 0, pending: 0, settled: true });
});

test('a name the book already holds, signalling again, is not counted as skipped (28 Dec 2026)', () => {
  const held = { ...day, funnel: { MOM: [{ sym: 'HELD', name: 'Held', kind: 'not-picked' as const, detail: 'Already open or awaiting entry. No duplicate entry signal.' }, { sym: 'LOW', name: 'Low', kind: 'not-picked' as const, detail: 'Score 85 of 100 — below the 90 threshold.' }] } };
  const q = buildTodayQueue({ day: held, nextDay: '2026-12-03', log: [], lifecycles: [], outcomes: {}, picksById: new Map(), taken: [], engineName: name });
  const g = Object.fromEntries(q.groups.map((x) => [x.id, x]));
  assert.deepEqual(g.skipped.items.map((i) => i.sym), ['LOW']);
  assert.equal(q.counts.alreadyHeld, 1);
  assert.match(g.skipped.notes[0], /1 more name passed the rules but is already in the book/);
});
