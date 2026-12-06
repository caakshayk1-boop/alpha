/* Phase 4 depth (DESIGN.md §8.4 addendum): the Concentration X-Ray's maths and the Capital
   Deployment Queue's ordering, on fixture books. The live figures come from
   lib/guardrail-facts.ts over the ledger; here every figure is worked by hand first. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { concentration, deploymentQueue, type ConcentrationPosition } from '../src/lib/concentration.ts';

const POLICY = { ticketInr: 100000, weights: { MOM: 0.25, QLT: 0.5, ST: 0.25 } };
const pos = (over: Partial<ConcentrationPosition> & { sym: string }): ConcentrationPosition => ({ engine: 'MOM', deployedInr: 0, sector: 'Industrials', ...over });

/* Total deployed ₹1,00,000: MOM ₹50,000 over two positions, QLT ₹40,000, ST ₹10,000. */
const book: ConcentrationPosition[] = [
  pos({ sym: 'AAA', engine: 'MOM', deployedInr: 30000, sector: 'Financial Services' }),
  pos({ sym: 'BBB', engine: 'MOM', deployedInr: 20000, sector: 'Financial Services' }),
  pos({ sym: 'CCC', engine: 'QLT', deployedInr: 40000, sector: 'Industrials' }),
  pos({ sym: 'DDD', engine: 'ST', deployedInr: 10000, sector: 'Industrials' }),
];

test('concentration: count and capital shares by engine, from the fixture book', () => {
  const c = concentration(book);
  assert.equal(c.complete, true);
  assert.equal(c.totalDeployedInr, 100000);
  const by = new Map(c.byEngine.map((e) => [e.engine, e]));
  assert.deepEqual([by.get('MOM')!.count, by.get('MOM')!.countSharePct, by.get('MOM')!.deployedInr, by.get('MOM')!.deployedSharePct], [2, 50, 50000, 50]);
  assert.deepEqual([by.get('QLT')!.countSharePct, by.get('QLT')!.deployedSharePct], [25, 40]);
  assert.deepEqual([by.get('ST')!.countSharePct, by.get('ST')!.deployedSharePct], [25, 10]);
});

test('concentration: the largest single position and its share of deployed capital', () => {
  const c = concentration(book);
  assert.deepEqual(c.largest, { sym: 'CCC', engine: 'QLT', deployedInr: 40000 });
  assert.equal(c.largestSharePct, 40);
});

test('concentration: by sector, from the sectors the ledger publishes', () => {
  const c = concentration(book);
  assert.deepEqual(c.bySector!.map((s) => [s.sector, s.count, s.deployedInr, s.deployedSharePct]), [
    ['Financial Services', 2, 50000, 50],
    ['Industrials', 2, 50000, 50],
  ]);
});

test('concentration: a sector the ledger does not publish makes the sector split not measurable', () => {
  const c = concentration([pos({ sym: 'AAA', deployedInr: 1000, sector: null }), pos({ sym: 'BBB', deployedInr: 1000 })]);
  assert.equal(c.bySector, null);
  assert.deepEqual(c.sectorMissing, ['AAA']);
});

test('concentration: an unmeasured position withholds the total and every share, never estimates', () => {
  const c = concentration([...book, pos({ sym: 'EEE', engine: 'ST', deployedInr: null })]);
  assert.equal(c.complete, false);
  assert.deepEqual(c.missing, ['EEE']);
  assert.equal(c.totalDeployedInr, null);
  assert.equal(c.largestSharePct, null); // the largest measured position stands; its share does not
  assert.deepEqual(c.largest, { sym: 'CCC', engine: 'QLT', deployedInr: 40000 });
  assert.equal(c.byEngine.find((e) => e.engine === 'ST')!.deployedInr, null);
  assert.equal(c.byEngine.find((e) => e.engine === 'MOM')!.deployedSharePct, null);
  assert.equal(c.byEngine.find((e) => e.engine === 'MOM')!.countSharePct, 40); // counts stay measurable
});

test('queue: deployed vs target per engine, furthest below target first, in ticket units', () => {
  const q = deploymentQueue(concentration(book), POLICY);
  assert.equal(q.determinate, true);
  assert.equal(q.totalDeployedInr, 100000);
  const line = new Map(q.lines.map((l) => [l.engine, l]));
  // Targets on ₹1,00,000 deployed: MOM ₹25,000 (25%), QLT ₹50,000 (50%), ST ₹25,000 (25%).
  assert.deepEqual([line.get('MOM')!.targetInr, line.get('MOM')!.gapInr], [25000, -25000]);
  assert.deepEqual([line.get('QLT')!.targetInr, line.get('QLT')!.gapInr, line.get('QLT')!.ticketUnits], [50000, 10000, 0.2]); // ₹10,000 ÷ ₹50,000 per QLT ticket
  assert.deepEqual([line.get('ST')!.targetInr, line.get('ST')!.gapInr, line.get('ST')!.ticketUnits], [25000, 15000, 0.6]); // ₹15,000 ÷ ₹25,000 per ST ticket
  assert.deepEqual(q.queue.map((l) => l.engine), ['ST', 'QLT']); // ST stands furthest below target
  assert.equal(q.queue[0].tied, false);
});

test('queue: a tie is ordered deterministically and marked as a tie', () => {
  const tied: ConcentrationPosition[] = [
    pos({ sym: 'AAA', engine: 'MOM', deployedInr: 20000 }),
    pos({ sym: 'BBB', engine: 'ST', deployedInr: 20000 }),
    pos({ sym: 'CCC', engine: 'QLT', deployedInr: 60000 }),
  ];
  const q = deploymentQueue(concentration(tied), POLICY);
  // MOM and ST each stand ₹5,000 below a ₹25,000 target; QLT stands above its ₹50,000 target.
  assert.deepEqual(q.queue.map((l) => [l.engine, l.gapInr, l.tied]), [['MOM', 5000, true], ['ST', 5000, true]]);
});

test('queue: no engine below target is a determinate, empty queue', () => {
  const even: ConcentrationPosition[] = [
    pos({ sym: 'AAA', engine: 'MOM', deployedInr: 25000 }),
    pos({ sym: 'BBB', engine: 'QLT', deployedInr: 50000 }),
    pos({ sym: 'CCC', engine: 'ST', deployedInr: 25000 }),
  ];
  const q = deploymentQueue(concentration(even), POLICY);
  assert.equal(q.determinate, true);
  assert.deepEqual(q.queue, []);
});

test('empty book: the X-Ray is empty and the queue is indeterminate, with the reason stated', () => {
  const c = concentration([]);
  assert.equal(c.empty, true);
  assert.equal(c.totalDeployedInr, null);
  assert.equal(c.largest, null);
  assert.equal(c.bySector, null);
  const q = deploymentQueue(c, POLICY);
  assert.equal(q.determinate, false);
  assert.match(q.reason!, /no open positions/);
  assert.deepEqual(q.lines, []);
});

test('unmeasured book: the queue is indeterminate and names the position it cannot measure', () => {
  const q = deploymentQueue(concentration([pos({ sym: 'EEE', deployedInr: null })]), POLICY);
  assert.equal(q.determinate, false);
  assert.match(q.reason!, /EEE/);
});
