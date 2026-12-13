/* The one decision ledger (decision-ledger/1): the public seam of the user's own paper record. Written before the code (SLICES.md, app slice 1).
   Never edit an assertion to make it pass. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  SCHEMA, emptyLedger, rulebookFrom, checkLock, lockDecision, addOutcome, verifyChain, discipline, openDecisions, validateLedger,
  type Draft,
} from '../src/lib/ledger/schema.ts';

const NOW = '2026-12-14T03:30:00.000Z';
const at = (d: string, h = '03:30') => `${d}T${h}:00.000Z`;
const rb = () => rulebookFrom({ maxOpen: 3, riskPct: 1, checkIn: 'both' }, NOW);
const fullCheck = { ruleFired: true, withinLimits: true, reasonWritten: true, exitLevelSet: true };
const draft = (o: Partial<Draft> = {}): Draft => ({ symbol: 'SUNPHARMA', source: 'board', action: 'paper-take', reason: 'Rule fired at the close; level holds.', level: 1866.3, riskPct: 1, checklist: fullCheck, ...o });

test('an empty ledger carries the schema and nothing else', () => {
  const L = emptyLedger(NOW);
  assert.equal(L.schema, SCHEMA);
  assert.equal(L.rulebook, null);
  assert.deepEqual(L.decisions, []);
  assert.deepEqual(L.outcomes, []);
  assert.deepEqual(validateLedger(L), []);
});

test('onboarding answers set only limits and routine, never names, engines or amounts', () => {
  const r = rb();
  assert.equal(r.version, 1);
  assert.deepEqual(Object.keys(r).sort(), ['checkIn', 'createdAt', 'maxOpen', 'riskPct', 'rules', 'version']);
  assert.equal(r.rules.length, 4);
  for (const line of r.rules) assert.doesNotMatch(line, /buy|sell|target|return|profit|tip/i);
  assert.throws(() => rulebookFrom({ maxOpen: 0, riskPct: 1, checkIn: 'both' }, NOW));
  assert.throws(() => rulebookFrom({ maxOpen: 3, riskPct: 5 as never, checkIn: 'both' }, NOW));
});

test('no rulebook trips the lock with the action that fixes it', () => {
  const res = checkLock(emptyLedger(NOW), draft());
  assert.equal(res.ok, false);
  assert.equal(res.trips[0].rule, 'rulebook');
  assert.match(res.trips[0].action, /rulebook/i);
});

test('each guardrail trips on its own and names its rule', () => {
  const L = { ...emptyLedger(NOW), rulebook: rb() };
  assert.equal(checkLock(L, draft()).ok, true);
  const ids = (d: Draft) => checkLock(L, d).trips.map((t) => t.rule);
  assert.deepEqual(ids(draft({ riskPct: 2 })), ['risk']);
  assert.deepEqual(ids(draft({ level: null })), ['level']);
  assert.deepEqual(ids(draft({ reason: 'gut' })), ['reason']);
  assert.deepEqual(ids(draft({ checklist: { ...fullCheck, withinLimits: false } })), ['checklist']);
  assert.deepEqual(ids(draft({ symbol: '  ' })), ['symbol']);
  // sitting out needs no level and risks nothing
  assert.equal(checkLock(L, draft({ action: 'sit-out', level: null, riskPct: 0 })).ok, true);
});

test('the open limit counts paper-takes without a closing outcome', async () => {
  let L = { ...emptyLedger(NOW), rulebook: rulebookFrom({ maxOpen: 2, riskPct: 1, checkIn: 'both' }, NOW) };
  L = await lockDecision(L, draft({ symbol: 'A' }), at('2026-12-14'));
  L = await lockDecision(L, draft({ symbol: 'B' }), at('2026-12-14', '03:31'));
  assert.deepEqual(checkLock(L, draft({ symbol: 'C' })).trips.map((t) => t.rule), ['open-limit']);
  assert.deepEqual(checkLock(L, draft({ symbol: 'A' })).trips.map((t) => t.rule).sort(), ['duplicate', 'open-limit']);
  L = addOutcome(L, { decisionId: L.decisions[0].id, followed: true, closed: true, note: 'Exit level reached; closed on paper.' }, at('2026-12-14', '12:00'));
  assert.equal(openDecisions(L).length, 1);
  assert.equal(checkLock(L, draft({ symbol: 'C' })).ok, true);
});

test('a locked decision is hashed, chained and cannot be changed unseen', async () => {
  let L = { ...emptyLedger(NOW), rulebook: rb() };
  L = await lockDecision(L, draft({ symbol: 'A' }), at('2026-12-14'));
  L = await lockDecision(L, draft({ symbol: 'B', action: 'sit-out', level: null, riskPct: 0 }), at('2026-12-14', '03:40'));
  const [a, b] = L.decisions;
  assert.match(a.hash, /^[0-9a-f]{64}$/);
  assert.equal(a.prev, null);
  assert.equal(b.prev, a.hash);
  assert.equal(a.day, '2026-12-14');
  assert.equal((await verifyChain(L)).ok, true);
  const tampered = { ...L, decisions: [{ ...a, reason: 'edited after the fact' }, b] };
  const v = await verifyChain(tampered);
  assert.equal(v.ok, false);
  assert.equal(v.at, 0);
});

test('locking refuses when a guardrail trips, and leaves the ledger as it was', async () => {
  const L = { ...emptyLedger(NOW), rulebook: rb() };
  await assert.rejects(() => lockDecision(L, draft({ reason: 'x' }), NOW), /reason/);
  assert.equal(L.decisions.length, 0);
});

test('outcomes attach only to locked decisions, once closed stays closed', async () => {
  let L = { ...emptyLedger(NOW), rulebook: rb() };
  L = await lockDecision(L, draft(), at('2026-12-14'));
  assert.throws(() => addOutcome(L, { decisionId: 'nope', followed: true, closed: false, note: 'n' }, NOW), /unknown decision/);
  L = addOutcome(L, { decisionId: L.decisions[0].id, followed: true, closed: true, note: 'Closed at my level.' }, at('2026-12-14', '12:00'));
  assert.throws(() => addOutcome(L, { decisionId: L.decisions[0].id, followed: true, closed: false, note: 'again' }, NOW), /already closed/);
});

test('discipline is about following your rules, never about profit', async () => {
  let L = { ...emptyLedger(NOW), rulebook: rb() };
  assert.deepEqual(discipline(L, '2026-12-14'), { locked: 0, outcomes: 0, followed: 0, broken: 0, pending: 0, score: null, streak: 0, needed: 5 });
  const days = ['2026-12-08', '2026-12-09', '2026-12-10', '2026-12-11', '2026-12-14'];
  for (const d of days) {
    L = await lockDecision(L, draft({ symbol: 'S' + d.slice(-2), action: 'sit-out', level: null, riskPct: 0 }), at(d));
    L = addOutcome(L, { decisionId: L.decisions.at(-1)!.id, followed: d !== '2026-12-09', closed: true, note: 'Evening check.' }, at(d, '12:00'));
  }
  const s = discipline(L, '2026-12-14');
  assert.equal(s.locked, 5); assert.equal(s.outcomes, 5); assert.equal(s.followed, 4); assert.equal(s.broken, 1);
  assert.equal(s.score, 80);
  assert.equal(s.streak, 3); // 10, 11, 14 Dec: consecutive days with outcomes, all followed; 9 Dec broke it
  assert.equal(Object.keys(s).some((k) => /pnl|profit|return/i.test(k)), false);
});

test('a score is withheld below five outcomes', async () => {
  let L = { ...emptyLedger(NOW), rulebook: rb() };
  L = await lockDecision(L, draft({ action: 'sit-out', level: null, riskPct: 0 }), at('2026-12-14'));
  L = addOutcome(L, { decisionId: L.decisions[0].id, followed: true, closed: true, note: 'ok' }, at('2026-12-14', '12:00'));
  const s = discipline(L, '2026-12-14');
  assert.equal(s.score, null); assert.equal(s.streak, 1); assert.equal(s.needed, 5);
});

test('validation names what is wrong in a foreign file', () => {
  assert.ok(validateLedger({}).length > 0);
  assert.ok(validateLedger({ ...emptyLedger(NOW), schema: 'other/1' }).some((e) => /schema/.test(e)));
  assert.ok(validateLedger({ ...emptyLedger(NOW), decisions: [{ id: 1 }] }).some((e) => /decision 0/.test(e)));
});
