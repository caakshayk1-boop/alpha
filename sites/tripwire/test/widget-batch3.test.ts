import assert from 'node:assert/strict';
import test from 'node:test';
import { parseReviewState, reviewItemKey, reviewProgress, toggleReviewKey } from '../src/lib/review-queue.ts';
import { binRs, distributionsOf, R_BIN_EDGES } from '../src/lib/r-distribution.ts';
import { sizePosition, TICKET, TICKET_WEIGHT } from '../src/lib/sizer.ts';
import { replayCoverage, replayFor, type ReplayOutcome, type ReplayPick } from '../src/lib/replay.ts';
import { composeBarometer } from '../src/lib/barometer.ts';

/* ── item 13: the review queue's saved state ── */

test('review state: a fresh night starts empty, and last night\u2019s marks never carry over', () => {
  const raw = JSON.stringify({ night: '2026-12-01', done: ['closed:0:AAA'] });
  assert.deepEqual(parseReviewState(raw, '2026-12-02'), { night: '2026-12-02', done: [] });
  assert.deepEqual(parseReviewState(raw, '2026-12-01'), { night: '2026-12-01', done: ['closed:0:AAA'] });
  assert.deepEqual(parseReviewState(null, '2026-12-02'), { night: '2026-12-02', done: [] });
  assert.deepEqual(parseReviewState('{broken', '2026-12-02'), { night: '2026-12-02', done: [] });
  assert.deepEqual(parseReviewState(JSON.stringify({ night: '2026-12-02', done: 'nope' }), '2026-12-02'), { night: '2026-12-02', done: [] });
});

test('review state: toggling a key marks and unmarks it; keys name group, place and symbol', () => {
  const key = reviewItemKey('taken', 2, 'RELIANCE');
  assert.equal(key, 'taken:2:RELIANCE');
  let s = parseReviewState(null, '2026-12-02');
  s = toggleReviewKey(s, key);
  assert.deepEqual(s.done, [key]);
  assert.deepEqual(reviewProgress(s, [key, 'due:0:TCS']), { done: 1, total: 2 });
  s = toggleReviewKey(s, key);
  assert.deepEqual(s.done, []);
});

/* ── item 15: the per-engine spread of results ── */

test('distribution bins use the Record\u2019s own edges: worse than −1R in the worst bucket, 0 opens the gain side', () => {
  const bins = binRs([-1.04, -1, -0.5, -0.01, 0, 0.49, 0.5, 1.99, 2, 3.4, null, 'x']);
  assert.equal(bins.length, R_BIN_EDGES.length);
  assert.deepEqual(bins.map((b) => b.n), [1, 1, 2, 2, 1, 1, 2]);
  assert.equal(bins.reduce((a, b) => a + b.n, 0), 10);
});

test('distributions count only closed, engine-owned lifecycles with a recorded R', () => {
  const rows = [
    { owner: 'engine', state: 'closed', engine: 'MOM', r: 1.2 },
    { owner: 'engine', state: 'closed', engine: 'MOM', r: null },
    { owner: 'engine', state: 'open', engine: 'MOM', r: 0.4 },
    { owner: 'observation', state: 'closed', engine: 'MOM', r: -2 },
    { owner: 'engine', state: 'closed', engine: 'ST', r: -1.04 },
  ];
  const [mom, st, qlt] = distributionsOf(rows, ['MOM', 'ST', 'QLT']);
  assert.equal(mom.n, 1); assert.equal(st.n, 1); assert.equal(qlt.n, 0);
  assert.equal(qlt.bins.every((b) => b.n === 0), true);
});

/* ── item 18: the book\u2019s sizing maths ── */

test('sizer mirrors the auto-book: ticket split by weight, shares floored at the reference price', () => {
  assert.equal(TICKET, 100000);
  assert.deepEqual([TICKET_WEIGHT.MOM, TICKET_WEIGHT.ST, TICKET_WEIGHT.QLT], [0.25, 0.25, 0.5]);
  const s = sizePosition({ ticket: 100000, engine: 'MOM', ref: 730.18, stop: 690 });
  assert.ok(s); assert.equal(s!.allocation, 25000);
  assert.equal(s!.shares, 34); // floor(25000 / 730.18)
  assert.equal(s!.deployed, 24826.12);
  assert.equal(s!.riskPerShare, 40.18);
  assert.equal(s!.plannedRisk, 1366.12);
  assert.equal(s!.riskPctOfTicket, 1.37);
  assert.equal(s!.tooDear, false);
});

test('sizer: one share dearer than the allocation is the book\u2019s refusal; a stop at the price plans no risk', () => {
  const dear = sizePosition({ ticket: 100000, engine: 'ST', ref: 26000, stop: 25000 });
  assert.equal(dear!.shares, 0); assert.equal(dear!.tooDear, true); assert.equal(dear!.plannedRisk, null);
  const flat = sizePosition({ ticket: 100000, engine: 'QLT', ref: 100, stop: 100 });
  assert.equal(flat!.riskPerShare, null); assert.equal(flat!.plannedRisk, null);
  assert.equal(sizePosition({ ticket: 0, engine: 'MOM', ref: 100, stop: 90 }), null);
  assert.equal(sizePosition({ ticket: 100000, engine: 'MOM', ref: 0, stop: 0 }), null);
});

/* ── item 17: setup replay waypoints ── */

const pick: ReplayPick = { id: 'p1', sym: 'AAA', engine: 'MOM', asOf: '2026-10-23', ref: 720, stop: 690, horizon: 20 };
const closedOutcome: ReplayOutcome = {
  status: 'closed', entry: 730.18, entryDay: '2026-10-26', exit: 849.3, exitDay: '2026-11-23',
  t1Hit: true, t1Day: '2026-11-13', t1Px: 812.39, r: 1.8, reason: 'Time exit after 20 sessions', sessions: 20,
};

test('replay draws only the recorded waypoints, in order, with the stop kept beside them', () => {
  const rep = replayFor(pick, closedOutcome);
  assert.ok(rep);
  assert.deepEqual(rep!.waypoints.map((w) => w.label), ['Signal close', 'Entry', 'Target 1 reached', 'Exit']);
  assert.deepEqual(rep!.waypoints.map((w) => w.price), [720, 730.18, 812.39, 849.3]);
  assert.equal(rep!.stop, 690); assert.equal(rep!.r, 1.8);
  const noT1 = replayFor(pick, { ...closedOutcome, t1Hit: false, t1Day: null, t1Px: null });
  assert.deepEqual(noT1!.waypoints.map((w) => w.label), ['Signal close', 'Entry', 'Exit']);
  assert.equal(replayFor(pick, { ...closedOutcome, r: -1.04 })!.r, -1.04);
});

test('replay is withheld where the recorded prices are incomplete, and coverage counts honestly', () => {
  assert.equal(replayFor(pick, { ...closedOutcome, exit: null }), null);
  assert.equal(replayFor(pick, { ...closedOutcome, status: 'open' }), null);
  assert.equal(replayFor(pick, undefined), null);
  assert.deepEqual(replayCoverage([replayFor(pick, closedOutcome), null]), { withReplay: 1, total: 2 });
});

/* ── item 16: the market barometer ── */

test('barometer composes the gate\u2019s own checks and its published history, conflicts read unknown', () => {
  const feed = {
    gate: { date: '2026-12-02', on: false, passed: 2, checks: [
      { rule: 'Nifty above its 200-day average', ok: false, value: 'Nifty 25,670 · 200-day 24,006' },
      { rule: 'India VIX at or below 20', ok: true, value: 'VIX 16.1' },
    ] },
    gate_history: [
      { d: '2026-12-01', on: true }, { d: '2026-12-01', on: false }, { d: '2026-11-30', on: true },
    ],
    data_through: '2026-12-02',
  };
  const b = composeBarometer(feed);
  assert.ok(b); assert.equal(b!.on, false); assert.equal(b!.passed, 1); assert.equal(b!.total, 2);
  assert.deepEqual(b!.history, [
    { d: '2026-11-30', on: true }, { d: '2026-12-01', on: null }, { d: '2026-12-02', on: false },
  ]);
  assert.equal(b!.historyOn, 1); assert.equal(b!.historyKnown, 2);
  assert.equal(composeBarometer(null), null);
  assert.equal(composeBarometer({ gate: { on: true } }), null);
});
