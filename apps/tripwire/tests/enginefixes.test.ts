/** Item 0r — Tripwire engine fixes, tested at the public seams (item 0u protocol).
 *  S4 entry filter · S1 engine run · S2 ledger · S3 trail replay · S5 record figures. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { emptyLedger, pickId, record, type Ledger, type Outcome } from '../src/ledger.ts';
import type { Run } from '../src/quant.ts';
import { entryBlocks } from '../src/entryfilter.ts';
import { nextSession, sessionsBetween } from '../src/calendar.ts';

/** A ledger built the way the nightly job builds it: record() writes the picks, outcomes are then set as the replay wrote them. */
const run = (engine: string, syms: string[]): Run => ({
  id: engine as Run['id'],
  picks: syms.map((s, i) => ({ engine: engine as never, sym: s, name: s, sector: 'T', asOf: '', ref: 100, stop: 95, stopPct: 5, horizon: 10, score: 95 - i, rank: i + 1, why: [] })),
  funnel: { universe: 900, eligible: 700, passed: 30, skippedWideStop: 0, picked: syms.length },
});
function night(l: Ledger, asOf: string, runs: Run[]): Ledger {
  return record(l, runs.map((r) => ({ ...r, picks: r.picks.map((p) => ({ ...p, asOf })) })), asOf, `${asOf}T12:00:00Z`).ledger;
}
const stopOut = (l: Ledger, asOf: string, engine: string, sym: string, exitDay: string, reason = 'Stop'): Ledger => ({
  ...l, outcomes: { ...l.outcomes, [pickId(asOf, engine, sym)]: { status: 'closed', final: true, entry: 100, entryDay: asOf, exit: 95, exitDay, reason, r: -1, pct: -5, sessions: 1 } },
});
/** The date n sessions after d, on the calendar the ledger itself uses. */
const plusSessions = (d: string, n: number): string => { let x = d; for (let i = 0; i < n; i++) x = nextSession(x); return x; };

test('a symbol that stopped out is ineligible in every engine for the next 10 sessions, then free again', () => {
  let l = emptyLedger('2026-10-25T00:00:00Z');
  l = night(l, '2026-10-26', [run('QLT', ['ECLERX'])]);
  l = stopOut(l, '2026-10-26', 'QLT', 'ECLERX', '2026-10-27');
  for (const asOf of ['2026-10-27', '2026-10-28', plusSessions('2026-10-27', 10)]) {
    assert.ok(entryBlocks(l, asOf).cooldown.has('ECLERX'), `ECLERX should be cooling down on ${asOf}`);
  }
  const free = plusSessions('2026-10-27', 11);
  assert.equal(sessionsBetween('2026-10-27', free), 11);
  assert.ok(!entryBlocks(l, free).cooldown.has('ECLERX'), `ECLERX should be free again on ${free}`);
});

test('the ECLERX replay: four consecutive nights of re-picks collapse to the first one (26–29 Oct 2026)', () => {
  // The audit's pattern: picked Mon 26 Oct, in at the 27 Oct open and stopped that same session;
  // the outcome is on the record before the 27 Oct night is written, so 27/28/29 Oct are all blocked.
  let l = emptyLedger('2026-10-25T00:00:00Z');
  l = night(l, '2026-10-26', [run('QLT', ['ECLERX'])]);
  l = stopOut(l, '2026-10-26', 'QLT', 'ECLERX', '2026-10-27');
  for (const asOf of ['2026-10-27', '2026-10-28', '2026-10-29']) {
    assert.ok(entryBlocks(l, asOf).cooldown.has('ECLERX'), `the ${asOf} re-pick must be suppressed`);
  }
});

test('a break-even stop exit starts a cooldown; a target exit does not', () => {
  let l = emptyLedger('2026-10-25T00:00:00Z');
  l = night(l, '2026-10-26', [run('MOM', ['BE']), run('MOM', ['TGT'])]);
  l = stopOut(l, '2026-10-26', 'MOM', 'BE', '2026-10-28', 'Stopped at break-even after Target 1');
  l = stopOut(l, '2026-10-26', 'MOM', 'TGT', '2026-10-28', 'Target 2');
  const b = entryBlocks(l, '2026-10-29');
  assert.ok(b.cooldown.has('BE')); assert.ok(!b.cooldown.has('TGT'));
});

test('the APLAPOLLO cap: a third entry in one engine inside 30 days is capped; other engines and later windows are not', () => {
  let l = emptyLedger('2026-10-01T00:00:00Z');
  l = night(l, '2026-10-05', [run('MOM', ['APLAPOLLO'])]);
  l = night(l, '2026-10-20', [run('MOM', ['APLAPOLLO'])]);
  const b = entryBlocks(l, '2026-10-28');
  assert.ok(b.capped.get('MOM')?.has('APLAPOLLO'), 'two MOM entries inside 30 days cap the third');
  assert.ok(!b.capped.get('QLT')?.has('APLAPOLLO'), 'the cap is per engine');
  assert.ok(!entryBlocks(l, '2026-11-05').capped.get('MOM')?.has('APLAPOLLO'), 'once the first entry is more than 30 days old the window holds only one');
});

/* ---- S1/S2: the blocks at the live run and in the recorded night ---- */
import { runSignalEngines } from '../src/signalengine.ts';
import type { Q } from '../src/quant.ts';
const sday = '2026-11-03';
const srow = (extra: Partial<Q> = {}): Q => ({ sym: 'X', name: 'Example', sector: 'Technology', tier: 'large', liquid: true, turnover_cr: 50, price: 100, sma20: 99, sma50: 90, sma200: 80, atr_pct: 2, rsi: 55, rs3m: 5, r1d: 1, r1w: 4, r1y: 40, r1m: 5, from_high: -3, r6m: 20, sd1y: 20, piotroski: 8, roce_med: 25, de: .3, mf: { rank: 5, of: 100 }, last_date: sday, ...extra });
/** Percentile fodder: nine names below every average with falling returns and poor accounts, so X alone can pass any
 *  engine and X's ranks are real — including Quality's, where X must clear the score threshold on genuine percentiles
 *  (Fix 3 made a tied-percentile fixture score ~50, which the threshold rightly refuses). */
const suniverse = (): Q[] => [srow(), ...Array.from({ length: 9 }, (_, i) => srow({ sym: `W${i}`, name: `Weak ${i}`, price: 100, sma20: 120, sma50: 110, sma200: 150, r1y: -20 - i, r1m: 0, from_high: -40, rs3m: -5, r6m: -10, piotroski: 2, roce_med: 5, mf: { rank: 90, of: 100 } }))];

test('a cooling-down symbol is picked by no engine, and each run that would have picked it counts the suppression', () => {
  const blocks = { cooldown: new Map([['X', { exitDay: '2026-11-02', sessionsLeft: 9 }]]), capped: new Map() };
  const out = runSignalEngines(suniverse(), sday, sday, { MOM: 1, QLT: 1, ST: 1 }, new Set(), blocks);
  assert.equal(out.picks.length, 0);
  for (const r of out.runs) {
    assert.equal(r.funnel.skippedCooldown, 1, `${r.id} should count the suppressed pick`);
    const c = r.candidates.find((x) => x.sym === 'X')!;
    assert.equal(c.status, 'watch'); assert.match(c.reason, /cooldown/i);
  }
  const clean = runSignalEngines(suniverse(), sday, sday, { MOM: 1, QLT: 1, ST: 1 });
  assert.ok(clean.picks.length > 0, 'the same row is picked when no block is supplied');
  assert.equal(clean.runs[0].funnel.skippedCooldown, undefined, 'no block, no funnel field: old runs keep their exact shape');
});

test('a capped symbol is refused by its own engine only, and the refusal is counted there', () => {
  const blocks = { cooldown: new Map(), capped: new Map([['MOM', new Set(['X'])]]) };
  const out = runSignalEngines(suniverse(), sday, sday, { MOM: 1, QLT: 1, ST: 1 }, new Set(), blocks);
  const mom = out.runs.find((r) => r.id === 'MOM')!, qlt = out.runs.find((r) => r.id === 'QLT')!;
  assert.equal(mom.picks.length, 0); assert.equal(mom.funnel.skippedCap, 1);
  assert.match(mom.candidates.find((x) => x.sym === 'X')!.reason, /cap/i);
  assert.equal(qlt.picks.filter((p) => p.sym === 'X').length, 1, 'QLT is not bound by MOM\u2019s cap');
  assert.equal(qlt.funnel.skippedCap, 0);
});

test('the recorded night keeps the suppression counts beside the wide-stop count', () => {
  const funnelRun: Run = { id: 'MOM' as Run['id'], picks: [], funnel: { universe: 900, eligible: 700, passed: 30, skippedWideStop: 1, picked: 0, skippedCooldown: 2, skippedCap: 1 } };
  const l = record(emptyLedger('2026-11-03T00:00:00Z'), [funnelRun], '2026-11-03', 'n').ledger;
  assert.deepEqual(l.days[0].engines.MOM, { eligible: 700, passed: 30, picked: 0, skippedWideStop: 1, skippedCooldown: 2, skippedCap: 1 });
  const plain: Run = { id: 'MOM' as Run['id'], picks: [], funnel: { universe: 900, eligible: 700, passed: 30, skippedWideStop: 1, picked: 0 } };
  const l2 = record(emptyLedger('2026-11-03T00:00:00Z'), [plain], '2026-11-03', 'n').ledger;
  assert.deepEqual(l2.days[0].engines.MOM, { eligible: 700, passed: 30, picked: 0, skippedWideStop: 1 }, 'a run without the new counts writes the old day shape');
});

/* ---- S2: Fix 5a — rNet, the 0.25% cost expressed in R ---- */
import { evaluateLedger, fillRNet, rNetOf } from '../src/ledger.ts';
import type { Bar } from '../src/tracker.ts';
const T_OPEN = 9 * 3600 + 15 * 60;
const bday = (iso: string) => Date.UTC(+iso.slice(0, 4), +iso.slice(5, 7) - 1, +iso.slice(8, 10)) / 1000 - 19800 + T_OPEN;
const bar = (iso: string, o: number, h: number, l: number, c: number): Bar => ({ t: bday(iso), o, h, l, c });

test('rNet is the price-only R less the 0.25% cost in R: cost in R = 0.25 / stop-width-%', () => {
  const pick = { ref: 100, stop: 95 };   // stop width 5% → the cost is 0.25/5 = 0.05R on every outcome
  assert.equal(rNetOf(pick, { entry: 100, exit: 110 }, 0.25), 1.95);   // price R +2.00, less 0.05
  assert.equal(rNetOf(pick, { entry: 100, exit: 95 }, 0.25), -1.05);   // price R −1.00, less 0.05
  assert.equal(rNetOf(pick, { entry: 100, mark: 105 }, 0.25), 0.95);   // an open mark is priced the same way
  assert.equal(rNetOf({ ref: 100, stop: 75 }, { entry: 100, exit: 110 }, 0.25), 0.39);   // stop width 25% → cost 0.01R; price R +0.40
  assert.equal(rNetOf(pick, { entry: 100, t1Hit: true, t1Px: 105, exit: 110 }, 0.25), 1.45);   // ladder: half at T1 (+1R), half at the exit (+2R) → price R +1.50, less 0.05
  assert.equal(rNetOf(pick, { status: 'pending' } as never, 0.25), null, 'no entry, no figure');
});

test('a replayed outcome gains rNet and keeps its stored r exactly as the tracker wrote it', () => {
  const h3: Run = { id: 'MOM' as Run['id'], picks: [{ engine: 'MOM' as never, sym: 'N', name: 'N', sector: 'T', asOf: '2026-10-23', ref: 100, stop: 95, stopPct: 5, horizon: 3, score: 90, rank: 1, why: [] }], funnel: { universe: 1, eligible: 1, passed: 1, skippedWideStop: 0, picked: 1 } };
  let l = record(emptyLedger('2026-10-25T00:00:00Z'), [h3], '2026-10-23', 'n').ledger;
  const bars = { N: [bar('2026-10-23', 99, 101, 98, 100), bar('2026-10-26', 101, 102, 100, 101), bar('2026-10-27', 101, 103, 100, 102), bar('2026-10-28', 102, 104, 101, 103)] };
  l = evaluateLedger(l, bars, null, 'now');
  const o = l.outcomes['2026-10-23|MOM|N'];
  assert.equal(o.status, 'closed'); assert.equal(o.r, 0.25, 'the tracker P&L basis, unchanged');
  // price-only R = (103 − 101.10) / (101.10 − 95) = 0.3115; less the 0.05R cost → 0.26
  assert.equal(o.rNet, 0.26);
});

test('an old final outcome gains rNet additively from the writer fill; its r is never rewritten', () => {
  const h3: Run = { id: 'MOM' as Run['id'], picks: [{ engine: 'MOM' as never, sym: 'N', name: 'N', sector: 'T', asOf: '2026-10-23', ref: 100, stop: 95, stopPct: 5, horizon: 3, score: 90, rank: 1, why: [] }], funnel: { universe: 1, eligible: 1, passed: 1, skippedWideStop: 0, picked: 1 } };
  let l = record(emptyLedger('2026-10-25T00:00:00Z'), [h3], '2026-10-23', 'n').ledger;
  l = { ...l, outcomes: { '2026-10-23|MOM|N': { status: 'closed', final: true, entry: 100, entryDay: '2026-10-26', exit: 110, exitDay: '2026-10-28', reason: 'Time exit after 3 sessions', r: 1.9, pct: 9.5, sessions: 3 } } };
  const once = fillRNet(l);
  assert.equal(once.outcomes['2026-10-23|MOM|N'].r, 1.9, 'stored r untouched');
  assert.equal(once.outcomes['2026-10-23|MOM|N'].rNet, 1.95, 'price R +2.00 less the 0.05R cost');
  assert.equal(fillRNet(once), once, 'the fill is idempotent: a ledger already filled comes back as itself');
  assert.equal(evaluateLedger(l, {}, null, 'now').outcomes['2026-10-23|MOM|N'].rNet, undefined, 'the replay itself never migrates: with no bars an outcome is left exactly as recorded');
});

/* ---- S2: Fix 5b — gateOn, the market-gate state on the pick date ---- */
import { stampGateOn } from '../src/ledger.ts';

test('a night recorded with a gate state stamps it on every pick; without one, picks keep the old shape', () => {
  const r = run('MOM', ['G1', 'G2']);
  const on = record(emptyLedger('2026-10-25T00:00:00Z'), [r], '2026-10-23', 'n', undefined, true).ledger;
  assert.deepEqual(on.picks.map((p) => p.gateOn), [true, true]);
  const off = record(emptyLedger('2026-10-25T00:00:00Z'), [r], '2026-10-23', 'n', undefined, false).ledger;
  assert.deepEqual(off.picks.map((p) => p.gateOn), [false, false]);
  const unknown = record(emptyLedger('2026-10-25T00:00:00Z'), [r], '2026-10-23', 'n').ledger;
  assert.ok(unknown.picks.every((p) => !('gateOn' in p)), 'no gate state read, no field invented');
});

test('the gate backfill stamps exact dates from the published history, never guesses a missing date, never overwrites a stamp', () => {
  let l = record(emptyLedger('2026-10-25T00:00:00Z'), [run('MOM', ['A'])], '2026-10-23', 'n').ledger;
  l = record(l, [run('MOM', ['B'])], '2026-10-26', 'n').ledger;
  l = record(l, [run('MOM', ['C'])], '2026-10-27', 'n', undefined, true).ledger;   // already stamped at record time
  const history = [{ d: '2026-10-23', on: true }, { d: '2026-10-27', on: false }];   // 2026-10-26 was never published
  const stamped = stampGateOn(l, history);
  assert.equal(stamped.picks.find((p) => p.sym === 'A')!.gateOn, true);
  assert.equal(stamped.picks.find((p) => p.sym === 'B')!.gateOn, undefined, 'a date the history does not carry stays unstamped');
  assert.equal(stamped.picks.find((p) => p.sym === 'C')!.gateOn, true, 'the record-time stamp stands over the history');
  assert.equal(stampGateOn(stamped, history), stamped, 'idempotent');
});

/* ---- S1: Fix 2 — the Quality trend floor ---- */
import { buildCtx, evaluate, QLT_FLOOR_LABEL } from '../src/quant.ts';
import { rulesFor } from '../src/rules.ts';

/** A Quality-shaped name Momentum cannot take (behind the Nifty over 3 months — a Momentum criterion Quality never
 *  looks at), so the QLT assertions are QLT's own. Percentile scores are relative, so return-based separation fails:
 *  in a weak universe this name is second-best and Momentum's top-fifth test passes it anyway. */
const qltRow = (extra: Partial<Q> = {}): Q => srow({ sym: 'Q', rs3m: -5, ...extra });
const qctx = (rows: Q[]) => buildCtx(rows, rulesFor(sday));

test('the floor: a Quality name below its 50-day average fails the engine, however good the accounts are', () => {
  const below = evaluate('QLT', qltRow({ sma50: 110 }), qctx([qltRow({ sma50: 110 })]));   // still above the 200-day average, still fine accounts
  assert.equal(below.pass, false);
  assert.equal(below.criteria.find((c) => c.label === QLT_FLOOR_LABEL)?.pass, false);
  const above = evaluate('QLT', qltRow(), qctx([qltRow()]));
  assert.equal(above.criteria.find((c) => c.label === QLT_FLOOR_LABEL)?.pass, true);
  assert.equal(above.pass, true);
  const unmeasured = evaluate('QLT', qltRow({ sma50: null }), qctx([qltRow({ sma50: null })]));
  assert.equal(unmeasured.criteria.find((c) => c.label === QLT_FLOOR_LABEL)?.pass, null, 'an unmeasured average is not a pass');
  assert.equal(unmeasured.pass, false);
  assert.match(below.criteria.find((c) => c.label === QLT_FLOOR_LABEL)!.value, /not published/, 'the criterion says on its face that the basing alternative cannot be measured from the published screen');
});

test('the run counts the names the floor alone turned away, and Quality does not pick them', () => {
  const out = runSignalEngines([qltRow({ sma50: 110 }), ...suniverse()], sday, sday, { MOM: 1, QLT: 1, ST: 1 });
  const q = out.runs.find((r) => r.id === 'QLT')!;
  assert.equal(q.picks.some((p) => p.sym === 'Q'), false);
  assert.equal(q.funnel.skippedTrendFloor, 1);
  const clean = runSignalEngines([qltRow(), ...suniverse()], sday, sday, { MOM: 1, QLT: 1, ST: 1 }).runs.find((r) => r.id === 'QLT')!;
  assert.equal(clean.picks.some((p) => p.sym === 'Q'), true, 'the same name above its 50-day average is picked');
  assert.equal(clean.funnel.skippedTrendFloor, 0);
});

/* ---- S1: Fix 3 — the score threshold and the eight-name cap (Momentum and Quality) ---- */
const weakRow = (i: number): Q => srow({ sym: `W${i}`, name: `Weak ${i}`, price: 100, sma20: 120, sma50: 110, sma200: 150, r1y: -20 - i, r1m: 0, from_high: -40, rs3m: -5, r6m: -10 });

test('a Momentum name that passes everything but scores under 90 is a watch, not a pick', () => {
  // Nine rows: X tops both percentile ranks (score 94), B is second in both (score 83 — inside the old top fifth,
  // under the new threshold), seven weak names fill the ranks below.
  const rows = [srow(), srow({ sym: 'B', r1y: 30, from_high: -5 }), ...Array.from({ length: 7 }, (_, i) => weakRow(i))];
  const mom = runSignalEngines(rows, sday, sday, { MOM: 1, QLT: 1, ST: 1 }).runs.find((r) => r.id === 'MOM')!;
  assert.deepEqual(mom.picks.map((p) => p.sym), ['X']);
  const b = mom.candidates.find((c) => c.sym === 'B')!;
  assert.equal(b.status, 'watch'); assert.match(b.reason, /90/);
  assert.equal(mom.funnel.qualifying, 1, 'only X both passed and cleared the threshold');
});

test('with ten names over the threshold, Momentum takes eight and reports ten qualifying', () => {
  // 80 weak + 15 strong with aligned ranks: the strong names' rounded scores run 85..99, so exactly S5..S14 clear 90.
  const strong = (i: number): Q => srow({ sym: `S${i}`, name: `Strong ${i}`, sector: `Sec${i}`, r1y: 50 + i, from_high: -1 - (14 - i) * 0.1 });
  const rows = [...Array.from({ length: 80 }, (_, i) => weakRow(i)), ...Array.from({ length: 15 }, (_, i) => strong(i))];
  const mom = runSignalEngines(rows, sday, sday, { MOM: 1, QLT: 1, ST: 1 }).runs.find((r) => r.id === 'MOM')!;
  assert.equal(mom.funnel.qualifying, 10);
  assert.equal(mom.picks.length, 8);
  assert.deepEqual(mom.picks.map((p) => p.score), [99, 98, 97, 96, 95, 94, 93, 92], 'the eight highest scores, in order');
  const ninth = mom.candidates.find((c) => c.sym === 'S6')!;
  assert.equal(ninth.status, 'watch'); assert.match(ninth.reason, /shortlist|sector limit/);
});

test('Short-Term keeps its own top-five cut and gains no qualifying count', () => {
  const rows = Array.from({ length: 7 }, (_, i) => srow({ sym: `T${i}`, name: `Turn ${i}`, sector: `TSec${i}`, rs3m: -5, piotroski: 3, r1w: 1 + i }));
  const st = runSignalEngines(rows, sday, sday, { MOM: 1, QLT: 1, ST: 1 }).runs.find((r) => r.id === 'ST')!;
  assert.equal(st.picks.length, 5);
  assert.equal(st.funnel.qualifying, undefined);
});

/* ---- S3: Fix 4a — the trailing-stop replay (shadow variant of the Short-Term ladder) ---- */
import { evaluateTrail } from '../src/trail.ts';
import { evaluatePaper, type Paper } from '../src/tracker.ts';
import { takenAtFor } from '../src/ledger.ts';

const IST_OPEN = 9 * 3600 + 15 * 60;
const tday = (iso: string) => Date.UTC(+iso.slice(0, 4), +iso.slice(5, 7) - 1, +iso.slice(8, 10)) / 1000 - 19800 + IST_OPEN;
const tbar = (iso: string, o: number, h: number, l: number, c: number): Bar => ({ t: tday(iso), o, h, l, c });
const tpaper = (o: Partial<Paper> = {}): Paper => ({ id: 't', sym: 'T', engine: 'ST', asOf: '2026-10-23', ref: 100, stop: 95, horizon: 10, qty: 100, takenAt: takenAtFor('2026-10-23'), targets: { t1R: 1, t2R: 2 }, ...o });
const tsig = tbar('2026-10-23', 99, 101, 98, 100);
// Fill on the 26 Oct open: 101 x 1.001 = 101.10. Risk 6.10, so Target 1 = 107.20 and Target 2 = 113.30.
const tBars: Bar[] = [tsig, tbar('2026-10-26', 101, 103, 100, 102),
  tbar('2026-10-27', 102, 108, 101, 107),   // Target 1 fills at 107.20; half banked; stop to the fill (101.10); the bar's low is 101
  tbar('2026-10-28', 103, 106, 102, 105),   // trail stop for this bar: max(101.10, 101) = 101.10; the bar's low is 102
  tbar('2026-10-29', 104, 105, 101.5, 102)]; // trail stop: max(101.10, 102) = 102; the low 101.5 crosses it

test('after Target 1 the shadow stop trails at the prior session low, and exits there', () => {
  const v = evaluateTrail(tpaper(), tBars, 0.25);
  assert.equal(v.status, 'closed'); assert.equal(v.exit, 102); assert.equal(v.sessions, 4);
  assert.equal(v.reason, 'Trailing stop after Target 1');
  assert.equal(v.ladder?.stop, 102); assert.equal(v.ladder?.t1Hit, true); assert.equal(v.ladder?.t1Px, 107.2);
  // booked (107.20 - 101.10) x 50 = 305 ; rest (102 - 101.10) x 50 = 45 ; fees 25.275 ; exit slippage 5.10 -> R = 319.6 / 610
  assert.equal(v.r, 0.52);
  const live = evaluatePaper(tpaper(), tBars, null, 0.25);
  assert.equal(live.status, 'open', 'the live ladder, whose stop only reaches break-even, is still holding the same bars');
});

test('a gap through the trailed stop exits at the open, and says so', () => {
  const bars = [tsig, tbar('2026-10-26', 101, 103, 100, 102), tbar('2026-10-27', 102, 108, 101, 107),
    tbar('2026-10-28', 103, 106, 104, 105),   // low 104: the trail stop for the next bar is 104
    tbar('2026-10-29', 103, 104, 102, 103)];  // opens at 103, under the trailed stop
  const v = evaluateTrail(tpaper(), bars, 0.25);
  assert.equal(v.status, 'closed'); assert.equal(v.exit, 103); assert.equal(v.stopGap, true);
  assert.equal(v.reason, 'Trailing stop (gapped through) after Target 1');
});

test('before Target 1 the shadow replay is the live replay, bar for bar', () => {
  const bars = [tsig, tbar('2026-10-26', 101, 102, 100, 101), tbar('2026-10-27', 100, 100.5, 94, 96)];
  const shadow = evaluateTrail(tpaper(), bars, 0.25), live = evaluatePaper(tpaper(), bars, null, 0.25);
  assert.equal(shadow.status, 'closed'); assert.equal(shadow.exit, 95); assert.equal(shadow.reason, 'Stop');
  assert.equal(shadow.r, live.r); assert.equal(shadow.exit, live.exit);
  const noTargets = tpaper({ targets: null });
  assert.deepEqual(evaluateTrail(noTargets, tBars, 0.25), evaluatePaper(noTargets, tBars, null, 0.25), 'no ladder, no variant: the plain replay answers');
});

test('Target 2 still ends the trade when the trail never crosses', () => {
  const bars = [tsig, tbar('2026-10-26', 101, 103, 100, 102), tbar('2026-10-27', 102, 108, 101, 107),
    tbar('2026-10-28', 108, 114, 107, 113)];   // low 107 stays over the 101.10 trail; high reaches Target 2 (113.30)
  const v = evaluateTrail(tpaper(), bars, 0.25);
  assert.equal(v.status, 'closed'); assert.equal(v.reason, 'Target 2'); assert.equal(v.exit, 113.3);
});

/* ---- S2: Fix 4b — the ST-TRAIL mirror in the ledger, and its exclusion from every headline ---- */
import { mirrorShadowPicks, summarizeLedger } from '../src/ledger.ts';
import { planAutoBook } from '../src/autobook.ts';
import { snapshotOf } from '../src/booksnap.ts';
import { observationsOf } from '../src/observations.ts';
import { closedItems } from '../src/recordview.ts';

test('each live Momentum and Quality pick gains its shadow twin; a retired engine is not mirrored', () => {
  let l = emptyLedger('2026-10-25T00:00:00Z');
  l = night(l, '2026-10-23', [run('ST', ['T']), run('MOM', ['M']), run('QLT', ['Q'])]);
  const mirrored = mirrorShadowPicks(l, '2026-10-23');
  assert.equal(mirrored.picks.some((p) => p.engine === 'ST-TRAIL'), false, 'Short-Term is retired, so its trailing-stop shadow writes nothing new');
  const mh = mirrored.picks.find((p) => p.engine === 'MOM-HOLD')!, qh = mirrored.picks.find((p) => p.engine === 'QLT-HOLD')!;
  assert.equal(mh.id, '2026-10-23|MOM-HOLD|M'); assert.equal(mh.ref, 100); assert.equal(mh.stop, 95); assert.equal(mh.targets, null, 'no profit booking: no targets');
  assert.equal(qh.id, '2026-10-23|QLT-HOLD|Q'); assert.equal(qh.stop, 93.75, 'the stop sits 1.25 times as far below the signal close'); assert.equal(qh.targets, null);
  assert.equal(mirrorShadowPicks(mirrored, '2026-10-23'), mirrored, 'mirroring twice writes nothing new');
  const voided = { ...l, voided: { '2026-10-23|MOM|M': 'struck' } };
  assert.equal(mirrorShadowPicks(voided, '2026-10-23').picks.some((p) => p.engine === 'MOM-HOLD'), false, 'a voided pick is not mirrored');
});

test('the shadow twin replays with no ladder, the live pick books at Target 1, and the headlines count only the live one', () => {
  let l = emptyLedger('2026-10-25T00:00:00Z');
  l = night(l, '2026-10-23', [run('MOM', ['T'])]);
  l = { ...l, picks: l.picks.map((p) => ({ ...p, horizon: 10, targets: { t1R: 1, t2R: 2 } })) };
  l = mirrorShadowPicks(l, '2026-10-23');
  const out = evaluateLedger(l, { T: tBars }, null, '2026-10-30T00:00:00Z');
  const live = out.outcomes['2026-10-23|MOM|T'], shadow = out.outcomes['2026-10-23|MOM-HOLD|T'];
  assert.equal(live.t1Hit, true, 'the live ladder books half at Target 1');
  assert.ok(!shadow.t1Hit, 'the shadow books nothing'); assert.equal(shadow.status, 'open');
  const s = summarizeLedger(out);
  assert.equal(s.all.picks, 1);
  const sh = s.shadows.find((x) => x.engine === 'MOM-HOLD')!; assert.equal(sh.picks, 1); assert.ok(/shadow/i.test(sh.title));
  assert.equal(s.shadows.some((x) => x.engine === 'ST-TRAIL'), false, 'the retired engine\'s shadow is not reported');
  assert.ok(planAutoBook(out).taken.every((t) => t.pick.engine !== 'MOM-HOLD'), 'the book never takes a shadow pick');
  assert.ok(!JSON.stringify(snapshotOf(out)).includes('MOM-HOLD'));
  assert.ok(!JSON.stringify(observationsOf(out, planAutoBook(out))).includes('MOM-HOLD'), 'no observation is written for a shadow pick');
  assert.ok(!JSON.stringify(closedItems(out)).includes('MOM-HOLD'), 'the record page never lists a shadow pick');
});

test('a shadow or retired stop-out never blocks a live entry', () => {
  let l = emptyLedger('2026-10-25T00:00:00Z');
  l = night(l, '2026-10-26', [run('ST', ['RET']), run('MOM', ['SH'])]);
  l = mirrorShadowPicks(l, '2026-10-26');
  l = stopOut(l, '2026-10-26', 'ST', 'RET', '2026-10-27'); l = stopOut(l, '2026-10-26', 'MOM-HOLD', 'SH', '2026-10-27');
  const b = entryBlocks(l, '2026-10-28');
  assert.ok(!b.cooldown.has('RET') && !b.cooldown.has('SH'));
});

/* ---- S5: Fix 6 — per-engine scoreboard cards ---- */
import { scorecardsOf } from '../src/recordview.ts';

test('scorecards carry profit factor, net-of-cost R, open unrealised R and the company count, per engine and for the book', () => {
  let l = emptyLedger('2026-10-25T00:00:00Z');
  l = night(l, '2026-10-23', [run('MOM', ['A', 'B']), run('QLT', ['C'])]);
  l = night(l, '2026-10-26', [run('MOM', ['A'])]);
  const closed = (o: Partial<Outcome>): Outcome => ({ status: 'closed', final: true, sessions: 3, ...o });
  l = { ...l, outcomes: {
    '2026-10-23|MOM|A': closed({ entry: 100, entryDay: '2026-10-26', exit: 110, exitDay: '2026-10-28', reason: 'Target 2', r: 2, rNet: 1.9, pct: 10 }),
    '2026-10-23|MOM|B': closed({ entry: 100, entryDay: '2026-10-26', exit: 95, exitDay: '2026-10-28', reason: 'Stop', r: -1, rNet: -1.05, pct: -5 }),
    '2026-10-26|MOM|A': { status: 'open', final: false, entry: 100, entryDay: '2026-10-27', mark: 103, r: 0.5, pct: 3, sessions: 2 },
    // No rNet stored: the card derives it from the pick's own prices — price R (95-100)/(100-95) = -1.00, less the cost in R (0.25 over a 5% stop = 0.05) = -1.05.
    '2026-10-23|QLT|C': closed({ entry: 100, entryDay: '2026-10-26', exit: 95, exitDay: '2026-10-28', reason: 'Stop', r: -0.63, pct: -5 }),
  } };
  const cards = scorecardsOf(l);
  const book = cards.find((c) => c.engine === 'ALL')!, mom = cards.find((c) => c.engine === 'MOM')!, qlt = cards.find((c) => c.engine === 'QLT')!, st = cards.find((c) => c.engine === 'ST')!;
  assert.equal(mom.profitFactor, 2, 'gross wins 2.0 over gross losses 1.0');
  assert.equal(mom.totalRNet, 0.85); assert.equal(mom.openUnrealisedR, 0.5); assert.equal(mom.uniqueSymbols, 2);
  assert.equal(qlt.profitFactor, 0); assert.equal(qlt.totalRNet, -1.05);
  assert.equal(book.totalRNet, -0.2); assert.equal(book.uniqueSymbols, 3); assert.equal(book.openUnrealisedR, 0.5);
  assert.equal(st, undefined, 'Short-Term is retired: no card');
  assert.equal(cards.find((c) => c.engine === 'MOM-HOLD')!.profitFactor, null, 'no closes, no factor — not zero, not invented');
  assert.equal(book.winRate, null, 'the house withholding stands: under 30 closes the win rate is not shown');
  assert.ok(cards.some((c) => c.engine === 'MOM-HOLD' && /shadow/i.test(c.title)) && cards.some((c) => c.engine === 'QLT-HOLD' && /shadow/i.test(c.title)), 'each shadow book gets its own labelled card');
  assert.ok(!cards.some((c) => c.engine === 'ST-TRAIL'), 'a retired engine\'s shadow gets none');
});

test('a voided pick neither starts a cooldown nor counts toward the cap', () => {
  let l = emptyLedger('2026-10-01T00:00:00Z');
  l = night(l, '2026-10-05', [run('MOM', ['VOIDCO'])]);
  l = night(l, '2026-10-06', [run('MOM', ['VOIDCO'])]);
  l = stopOut(l, '2026-10-05', 'MOM', 'VOIDCO', '2026-10-07');
  l = { ...l, voided: { [pickId('2026-10-05', 'MOM', 'VOIDCO')]: 'rule bug', [pickId('2026-10-06', 'MOM', 'VOIDCO')]: 'rule bug' } };
  const b = entryBlocks(l, '2026-10-08');
  assert.ok(!b.cooldown.has('VOIDCO')); assert.ok(!b.capped.get('MOM')?.has('VOIDCO'));
});

/* ---- 28 Dec 2026: the site's view without the retired engines ---- */
import { readFileSync as readFile } from 'node:fs';
import { applyCorrections, entryTiming, voidOutcomes, withoutRetired, RETIRED, type Correction } from '../src/ledger.ts';
test('withoutRetired: no retired pick is left in view, every sealed night still verifies, and the book is unchanged', () => {
  const raw = JSON.parse(readFile(new URL('../ledger/ledger.json', import.meta.url), 'utf8')) as Ledger;
  const fixes = JSON.parse(readFile(new URL('../ledger/corrections.json', import.meta.url), 'utf8')) as Correction[];
  const full = voidOutcomes(applyCorrections(raw, fixes)), view = withoutRetired(full);
  assert.ok(view.picks.length < full.picks.length && !view.picks.some((p) => RETIRED.has(p.engine)));
  assert.ok(view.days.every((d) => !Object.keys(d.engines).some((k) => RETIRED.has(k))));
  for (const d of full.days) assert.deepEqual(entryTiming(view, d.asOf), entryTiming(full, d.asOf), `night ${d.asOf} reads the same`);
  assert.deepEqual(planAutoBook(view).taken.map((t) => t.pick.id), planAutoBook(full).taken.map((t) => t.pick.id));
  assert.equal(withoutRetired(view), view, 'idempotent');
  assert.equal(raw.picks.length, JSON.parse(readFile(new URL('../ledger/ledger.json', import.meta.url), 'utf8')).picks.length, 'the stored file is untouched');
});

/* ---- 28 Dec 2026: profit booking switched off on the owner's yes; the old ladder kept as a shadow ---- */
test('a night written from 28 Dec 2026 records its live picks with no targets; earlier nights keep their ladder', () => {
  let l = emptyLedger('2026-12-20T00:00:00Z');
  l = night(l, '2026-12-24', [run('MOM', ['A'])]);
  l = night(l, '2026-12-28', [run('MOM', ['B']), run('QLT', ['C'])]);
  const a = l.picks.find((p) => p.sym === 'A')!, b = l.picks.find((p) => p.sym === 'B')!, c = l.picks.find((p) => p.sym === 'C')!;
  assert.ok(a.targets && a.targets.t1R > 0, 'a pick written before the switch keeps the ladder it was sealed with');
  assert.equal(b.targets, null, 'no profit booking: the stop and the time limit end the trade'); assert.equal(c.targets, null);
});
test('from 28 Dec 2026 the old booking runs as MOM-BOOK and QLT-BOOK, QLT-HOLD tests the wider stop alone, and MOM-HOLD takes no new nights', () => {
  let l = emptyLedger('2026-12-20T00:00:00Z');
  l = night(l, '2026-12-24', [run('MOM', ['A'])]);
  l = mirrorShadowPicks(l, '2026-12-24');
  assert.ok(l.picks.some((p) => p.engine === 'MOM-HOLD' && p.sym === 'A')); assert.equal(l.picks.some((p) => p.engine === 'MOM-BOOK'), false, 'the booking shadow starts on the switch night');
  l = night(l, '2026-12-28', [run('MOM', ['B']), run('QLT', ['C'])]);
  l = mirrorShadowPicks(l, '2026-12-28');
  const mb = l.picks.find((p) => p.engine === 'MOM-BOOK')!, qb = l.picks.find((p) => p.engine === 'QLT-BOOK')!, qh = l.picks.find((p) => p.engine === 'QLT-HOLD' && p.sym === 'C')!;
  for (const x of [mb, qb]) { const d = styleDef(styleOf(x.horizon)); assert.deepEqual([x.targets?.t1R, x.targets?.t2R], [d.t1, d.t2], 'the old ladder for the pick\'s holding period'); }
  assert.equal(qh.targets, null); assert.ok(qh.stop < l.picks.find((p) => p.engine === 'QLT' && p.sym === 'C')!.stop, 'the wider stop sits further below');
  assert.equal(l.picks.some((p) => p.engine === 'MOM-HOLD' && p.sym === 'B'), false, 'no booking is now the live rule, so its shadow would only copy it');
});
import { styleDef, styleOf } from '../src/exits.ts';

/* ---- 28 Dec 2026: risk-based sizing runs on paper beside the live book ---- */
import { DEFAULT_CFG, PAPER_SIZING } from '../src/autobook.ts';
test('the paper sizing sizes a pick from its night on by the rupees at its stop, capped at ₹5 lakh, and leaves earlier nights and the live book alone', () => {
  // nights before the entry-proof requirement, so the book takes them; the sizing's start is moved to the second night
  let l = emptyLedger('2026-10-20T00:00:00Z');
  l = night(l, '2026-10-23', [run('MOM', ['A'])]);
  l = night(l, '2026-10-27', [run('MOM', ['B']), run('QLT', ['C'])]);
  const live = planAutoBook(l), paper = planAutoBook(l, { ...DEFAULT_CFG, sizing: { ...PAPER_SIZING, from: '2026-10-27' } });
  assert.equal(PAPER_SIZING.from, '2026-12-28'); assert.deepEqual(PAPER_SIZING.risk, { MOM: 20000, QLT: 10000 });
  const q = (pl: typeof live, s: string) => pl.taken.find((t) => t.pick.sym === s)!;
  assert.equal(q(paper, 'A').qty, q(live, 'A').qty, 'a night before the paper sizing begins is sized as it was');
  const b = q(paper, 'B').pick; assert.equal(q(paper, 'B').qty, Math.floor(Math.min(20000 / (b.ref - b.stop), 500000 / b.ref)));
  const c = q(paper, 'C').pick; assert.equal(q(paper, 'C').qty, Math.floor(Math.min(10000 / (c.ref - c.stop), 500000 / c.ref)));
  assert.ok(q(live, 'B').qty * b.ref <= 25000, 'the live book keeps its quarter ticket');
});

/* ---- 28 Dec 2026 ("Fix both"): the per-symbol cap counts the book's own entries only, from CAP_BOOK_FROM ---- */
import { entryBlocks as blocksOf, CAP_BOOK_FROM } from '../src/entryfilter.ts';
test('from 29 Dec 2026 a name the book never took does not fill the cap; before then every recorded pick still counts', () => {
  assert.equal(CAP_BOOK_FROM, '2026-12-29');
  // two record picks of X that the book did not take (no entry receipt, so the book refuses them)
  let l = emptyLedger('2026-12-28T00:00:00Z');
  l = night(l, '2026-12-29', [run('MOM', ['X'])]);
  l = night(l, '2026-12-30', [run('MOM', ['X'])]);
  assert.ok(!blocksOf(l, '2026-12-31').capped.get('MOM')?.has('X'), 'the record picked X twice, the book held it never: X stays eligible');
  // an earlier night keeps the old count
  let o = emptyLedger('2026-10-20T00:00:00Z');
  o = night(o, '2026-10-23', [run('MOM', ['Y'])]);
  o = night(o, '2026-10-26', [run('MOM', ['Y'])]);
  assert.ok(blocksOf(o, '2026-10-27').capped.get('MOM')?.has('Y'));
});
