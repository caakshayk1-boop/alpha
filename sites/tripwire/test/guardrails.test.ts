/* The personal layer's judgement (blueprint Phase 2): the visitor's limits against fabricated book
   facts — every state the board can show, the since-when dates, and the parsing that keeps a corrupt
   saved value from ever becoming a number. The facts here are fixtures; the live figures come from
   lib/guardrail-facts.ts over the ledger, traced separately in the Phase 2 report. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  parseSettings, parseBreaches, breachFor, evaluateGuardrails, boardVerdict, stackCounts,
  emptySettings, type BookFacts, type GuardrailSettings,
} from '../src/lib/guardrails.ts';

const facts = (over: Partial<BookFacts> = {}): BookFacts => ({
  asOf: '2026-12-04',
  openCount: 2,
  openPositions: [
    { sym: 'AAA', engine: 'MOM', entryDay: '2026-11-20', riskInr: 4000 },
    { sym: 'BBB', engine: 'QLT', entryDay: '2026-12-01', riskInr: 9000 },
  ],
  riskComplete: true,
  riskMissing: [],
  largestRisk: { sym: 'BBB', engine: 'QLT', entryDay: '2026-12-01', riskInr: 9000 },
  totalOpenRiskInr: 13000,
  lastDay: { day: '2026-12-04', inr: -3000, r: -1.5, closes: [{ sym: 'CCC', engine: 'ST', r: -1.5, inr: -3000 }] },
  weekFrom: '2026-11-30',
  week: [
    { day: '2026-11-30', inr: -2000, r: -1, closes: [] },
    { day: '2026-12-02', inr: -4500, r: -2, closes: [] },
    { day: '2026-12-04', inr: -3000, r: -1.5, closes: [] },
  ],
  weekInr: -9500,
  weekR: -4.5,
  ...over,
});
const settings = (over: Partial<GuardrailSettings> = {}): GuardrailSettings => ({ ...emptySettings(), ...over });
const byRule = (s: GuardrailSettings, f: BookFacts) => new Map(evaluateGuardrails(s, f).map((x) => [x.rule, x]));

test('parseSettings: nothing saved and garbage both mean not set', () => {
  assert.deepEqual(parseSettings(null), emptySettings());
  assert.deepEqual(parseSettings('{not json'), emptySettings());
  assert.deepEqual(parseSettings('{"capital":"lots"}'), emptySettings());
});

test('parseSettings: good fields survive, bad fields fall alone', () => {
  const s = parseSettings(JSON.stringify({ capital: 500000, riskPct: 250, maxOpen: 5, dayStop: { mode: 'pct', value: 2 }, engines: ['MOM', 'XXX', 'ST'] }));
  assert.equal(s.capital, 500000);
  assert.equal(s.riskPct, null); // over 100% is not a percentage, it is a typo — not set, never clamped
  assert.equal(s.maxOpen, 5);
  assert.deepEqual(s.dayStop, { mode: 'pct', value: 2 });
  assert.deepEqual(s.engines, ['MOM', 'ST']);
});

test('risk: within, near within a tenth of the line, tripped past it', () => {
  const base = settings({ capital: 1000000 });
  assert.equal(byRule({ ...base, riskPct: 2 }, facts()).get('risk')!.state, 'within'); // line ₹20,000, risk ₹9,000
  assert.equal(byRule({ ...base, riskPct: 1 }, facts()).get('risk')!.state, 'near'); // line ₹10,000, ₹1,000 of room
  const tripped = byRule({ ...base, riskPct: 0.5 }, facts()).get('risk')!;
  assert.equal(tripped.state, 'tripped');
  assert.equal(tripped.trippedOn, '2026-12-01'); // the largest position's own entry day
  assert.equal(tripped.headroom, -4000);
});

test('risk: a percentage without capital is unset, and an unmeasurable book is unmeasurable', () => {
  assert.equal(byRule(settings({ riskPct: 1 }), facts()).get('risk')!.state, 'unset');
  const r = byRule(settings({ capital: 100000, riskPct: 1 }), facts({ riskComplete: false, riskMissing: ['BBB'], largestRisk: null })) .get('risk')!;
  assert.equal(r.state, 'unmeasurable');
  assert.match(r.reason!, /BBB/);
});

test('positions: the trip began when the position past the cap entered', () => {
  const f = facts({
    openCount: 3,
    openPositions: [
      { sym: 'AAA', engine: 'MOM', entryDay: '2026-11-10', riskInr: 100 },
      { sym: 'BBB', engine: 'MOM', entryDay: '2026-11-20', riskInr: 100 },
      { sym: 'CCC', engine: 'ST', entryDay: '2026-12-02', riskInr: 100 },
    ],
  });
  const r = byRule(settings({ maxOpen: 2 }), f).get('positions')!;
  assert.equal(r.state, 'tripped');
  assert.equal(r.trippedOn, '2026-12-02');
  assert.equal(byRule(settings({ maxOpen: 3 }), f).get('positions')!.state, 'near'); // at the cap: no room, not over
  assert.equal(byRule(settings({ maxOpen: 6 }), f).get('positions')!.state, 'within');
});

test('day stop: a profitable day loses nothing; the loss reaching the line trips it, dated that day', () => {
  const win = byRule(settings({ dayStop: { mode: 'inr', value: 2000 } }), facts({ lastDay: { day: '2026-12-04', inr: 5000, r: 2, closes: [] } })).get('daystop')!;
  assert.equal(win.state, 'within');
  assert.equal(win.measure, 0);
  const trip = byRule(settings({ dayStop: { mode: 'inr', value: 3000 } }), facts()).get('daystop')!;
  assert.equal(trip.state, 'tripped'); // loss ₹3,000 reaches a ₹3,000 stop
  assert.equal(trip.trippedOn, '2026-12-04');
  const pct = byRule(settings({ capital: 200000, dayStop: { mode: 'pct', value: 1 } }), facts()).get('daystop')!;
  assert.equal(pct.limitInr, 2000);
  assert.equal(pct.state, 'tripped');
});

test('week stop: since-when walks the week to the day the running loss reached the line', () => {
  const r = byRule(settings({ weekStop: { mode: 'inr', value: 6000 } }), facts()).get('weekstop')!;
  assert.equal(r.state, 'tripped'); // 2000 + 4500 crosses 6000 on the second day
  assert.equal(r.trippedOn, '2026-12-02');
  assert.equal(r.measure, 9500);
});

test('loss stops: a close with no rupee value on file makes the window unmeasurable, never zero', () => {
  const r = byRule(settings({ dayStop: { mode: 'inr', value: 100 } }), facts({ lastDay: { day: '2026-12-04', inr: null, r: -1, closes: [] } })).get('daystop')!;
  assert.equal(r.state, 'unmeasurable');
});

test('breaches: an acknowledgement answers only for its own trip date', () => {
  const map = parseBreaches(JSON.stringify({ daystop: { trippedOn: '2026-12-04', acknowledgedAt: '2026-12-05T10:00:00.000Z', cooloffUntil: null } }));
  assert.equal(breachFor(map, 'daystop', '2026-12-04')?.acknowledgedAt, '2026-12-05T10:00:00.000Z');
  assert.equal(breachFor(map, 'daystop', '2026-12-07'), null); // a new trip starts unacknowledged
  assert.equal(breachFor(map, 'risk', '2026-12-04'), null);
});

test('stackCounts: set counts the judged limits; a trip is open until its own record acknowledges it', () => {
  const now = Date.parse('2026-12-06T00:00:00.000Z');
  // Day stop 100 against a −3,000 day and week stop 100 against a −9,500 week: both tripped.
  const res = evaluateGuardrails(settings({ dayStop: { mode: 'inr', value: 100 }, weekStop: { mode: 'inr', value: 100 } }), facts());
  const dayTrip = res.find((x) => x.rule === 'daystop')!;
  assert.deepEqual(stackCounts(res, {}, '2026-12-04', now), { set: 2, total: 4, openBreaches: 2, acknowledged: 0, cooling: 0 });
  const acked = parseBreaches(JSON.stringify({ daystop: { trippedOn: dayTrip.trippedOn, acknowledgedAt: '2026-12-05T10:00:00.000Z', cooloffUntil: '2026-12-07T10:00:00.000Z' } }));
  assert.deepEqual(stackCounts(res, acked, '2026-12-04', now), { set: 2, total: 4, openBreaches: 1, acknowledged: 1, cooling: 1 });
  const lapsed = parseBreaches(JSON.stringify({ daystop: { trippedOn: dayTrip.trippedOn, acknowledgedAt: '2026-12-05T10:00:00.000Z', cooloffUntil: '2026-12-05T22:00:00.000Z' } }));
  assert.equal(stackCounts(res, lapsed, '2026-12-04', now).cooling, 0, 'a cool-off that has ended is not running');
  assert.deepEqual(stackCounts(evaluateGuardrails(emptySettings(), facts()), {}, '2026-12-04', now), { set: 0, total: 4, openBreaches: 0, acknowledged: 0, cooling: 0 });
});

test('boardVerdict: tripped outranks near, near outranks within, all-unset is unset', () => {
  const all = evaluateGuardrails(settings({ capital: 1000000, riskPct: 2, maxOpen: 9, dayStop: { mode: 'inr', value: 99999 }, weekStop: { mode: 'inr', value: 99999 } }), facts());
  assert.equal(boardVerdict(all), 'within');
  assert.equal(boardVerdict(evaluateGuardrails(emptySettings(), facts())), 'unset');
  assert.equal(boardVerdict(evaluateGuardrails(settings({ maxOpen: 2 }), facts({ openCount: 3 }))), 'tripped');
});
