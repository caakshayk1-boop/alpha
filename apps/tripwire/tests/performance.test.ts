import test from 'node:test';
import assert from 'node:assert/strict';
import type { Lifecycle, LedgerView } from '../src/ledgerview.ts';
import type { Outcome } from '../src/ledger.ts';
import { engineScorecards, gateForDate } from '../src/performance.ts';

const day = '2026-11-25', next = '2026-11-26', later = '2026-11-27';
const basics = { asOf: day, observationIds: [], exitDay: null, basis: 'as-filed', rules: 'current', owner: 'engine', state: 'closed' } as const;
const lc = (id: string, engine: string, sym: string, extra: Partial<Lifecycle> = {}): Lifecycle =>
  ({ ...basics, observationIds: [], id, pickId: id, engine, sym, r: null, ...extra });
const view = (lifecycles: Lifecycle[], needed = 3): Pick<LedgerView, 'lifecycles' | 'validation'> =>
  ({ lifecycles, validation: { rules: 'current', needed, qualifying: 0, qualifyingTotalR: null, byBasis: { asFiled: 0, original: 0, restated: 0 } } });

test('gate uses exact archive dates, preserves false and never guesses missing or conflicting readings', () => {
  const feed = { gate: { date: next, on: true }, gate_history: [{ d: day, on: false }] };
  assert.equal(gateForDate(feed, day), false);
  assert.equal(gateForDate(feed, next), true);
  assert.equal(gateForDate(feed, later), undefined);
  assert.equal(gateForDate({ ...feed, gate_history: [...feed.gate_history, { d: next, on: false }] }, next), undefined);
});

test('counts only entered paper-book positions, using net R unchanged and independent gross/mark coverage', () => {
  const rows = [
    lc('a', 'MOM', 'ALPHA', { r: 1.5 }),
    lc('b', 'QLT', 'ALPHA', { r: -0.5 }),
    lc('c', 'QLT', 'BETA', { r: 0 }),
    lc('d', 'QLT', 'GAMMA', { state: 'open' }),
    lc('e', 'QLT', 'DELTA', { state: 'open' }),
    lc('f', 'MOM', 'ZETA', { state: 'open' }),
    lc('g', 'MOM', 'ETA', { state: 'open' }),
    lc('shadow', 'ST-TRAIL', 'OMEGA', { r: 44 }),
    lc('void', 'MOM', 'VOID', { r: 44 }),
    lc('desk', 'MOM', 'MINE', { owner: 'you', r: 44 }),
    lc('pending', 'QLT', 'WAIT', { state: 'awaiting' }),
    lc('skip', 'QLT', 'SKIP', { state: 'skipped' }),
  ];
  type Optional = Outcome & { rGross?: number; rOpenUnrealised?: number };
  const outcomes: Record<string, Optional> = {
    a: { status: 'closed', final: true, r: 1.5 },
    b: { status: 'closed', final: true, r: -0.5, rGross: -0.45 },
    c: { status: 'closed', final: true, r: 0, rGross: 0.1 },
    d: { status: 'open', final: false, r: 1, rOpenUnrealised: 0.3, t1Hit: true, markDay: next },
    e: { status: 'open', final: false, r: 1.2, t1Day: next, markDay: later },
    f: { status: 'open', final: false, r: 0, markDay: later },
    g: { status: 'open', final: false, r: 99 },
  };
  const ledger = { outcomes, voided: { void: 'fixture correction' } };
  const before = structuredClone(ledger);
  const [all, ...engines] = engineScorecards(ledger, view(rows));
  assert.equal(engines.length, 2);   // Momentum and Quality; Short-Term is retired (28 Dec 2026)
  assert.deepEqual(all, { id: 'ALL', name: 'Whole paper book', open: 4, closed: 3, symbols: 6,
    gross: { value: -0.35, n: 2, total: 3 }, net: { value: 1, n: 3, total: 3 },
    unrealised: { value: 0.3, n: 2, total: 4, first: next, last: later },
    qualifying: 3, needed: 3, winRate: 33.33, profitFactor: 3, noLosses: false });
  assert.deepEqual(ledger, before);
});

test('current-rule win rate and profit factor do not use cross-rule or restated closes to reach sample size', () => {
  const previous = lc('a', 'MOM', 'OLD', { rules: 'prior', r: 30 });
  const restated = lc('b', 'MOM', 'RESTATED', { basis: 'restated', r: 20 });
  const current = lc('c', 'MOM', 'CURRENT', { r: 1 });
  const [under] = engineScorecards({ outcomes: {} }, view([previous, restated, current], 2));
  assert.deepEqual(under.net, { value: 51, n: 3, total: 3 });
  assert.deepEqual([under.qualifying, under.winRate, under.profitFactor, under.noLosses], [1, null, null, false]);
  const [enough] = engineScorecards({ outcomes: {} }, view([previous, restated, current], 1));
  assert.deepEqual([enough.qualifying, enough.winRate, enough.profitFactor, enough.noLosses], [1, 100, null, true]);
  const [empty] = engineScorecards({ outcomes: {} }, view([]));
  assert.deepEqual([empty.net.value, empty.gross.value, empty.unrealised.value, empty.winRate], [null, null, null, null]);
});
