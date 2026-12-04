import test from 'node:test';
import assert from 'node:assert/strict';
import { evaluationSummary } from '../src/lib/evaluation.ts';

/* Method's evaluation figures are generated from the ledger: the observation universe (taken or not) and the
   book universe (lifecycles the book actually held) are counted separately, and only the stop itself — not a
   break-even stop after the first target — counts as a stop-out. */
const picks = [
  { id: 'a', sym: 'AAA', engine: 'MOM' }, { id: 'b', sym: 'AAA', engine: 'MOM' },
  { id: 'c', sym: 'BBB', engine: 'MOM' }, { id: 'd', sym: 'CCC', engine: 'QLT' },
  { id: 'e', sym: 'DDD', engine: 'QLT' },
];
const outcomes = {
  a: { status: 'closed', r: -1, reason: 'Stop' },
  b: { status: 'closed', r: -1.2, reason: 'Stop (gapped through)' },
  c: { status: 'closed', r: 2.5, reason: 'Target 2' },
  d: { status: 'closed', r: 0.4, reason: 'Stopped at break-even after Target 1' },
  e: { status: 'open' },
};
const lifecycles = [
  { pickId: 'a', sym: 'AAA', engine: 'MOM', owner: 'engine', state: 'closed', r: -1 },
  { pickId: 'c', sym: 'BBB', engine: 'MOM', owner: 'engine', state: 'closed', r: 2.5 },
  { pickId: 'e', sym: 'DDD', engine: 'QLT', owner: 'engine', state: 'open', r: null },
];

test('observed and book universes are counted apart, with wins and net R', () => {
  const s = evaluationSummary({ days: [{ asOf: '2026-12-01' }, { asOf: '2026-12-02' }], picks, outcomes, lifecycles, engines: ['MOM', 'QLT'] });
  assert.equal(s.through, '2026-12-02');
  assert.deepEqual(s.engines, [
    { engine: 'MOM', observedCloses: 3, observedWins: 1, observedNetR: 0.3, bookCloses: 2, bookNetR: 1.5 },
    { engine: 'QLT', observedCloses: 1, observedWins: 1, observedNetR: 0.4, bookCloses: 0, bookNetR: 0 },
  ]);
});

test('stop-outs count the stop itself in each universe, never a break-even stop', () => {
  const s = evaluationSummary({ days: [], picks, outcomes, lifecycles, engines: ['MOM', 'QLT'] });
  assert.deepEqual(s.stopOutsObserved, [{ sym: 'AAA', times: 2 }]);
  assert.deepEqual(s.stopOutsBook, [{ sym: 'AAA', times: 1 }]);
});
