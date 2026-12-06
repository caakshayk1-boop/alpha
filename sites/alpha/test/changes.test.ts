import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { Screen, ScreenRow } from '@askakshay/data';
import { editionChanges, liteChanges, rsiBand, SCORE_FLOOR, MOVE_FLOOR } from '../src/lib/changes.ts';
import { figureOf, baselineOf, parseBaseline, diffVisit, missingFigures, INBOX_SEEN_KEY } from '../src/lib/inbox-seen.ts';

const DAY = '2026-12-04';
const row = (sym: string, extra: Record<string, unknown> = {}): ScreenRow =>
  ({ sym, name: `${sym} Limited`, liquid: true, last_date: DAY, price: 100, comp: 50, rsi: 50, r1d: 0, delta: { comp: 0, rsi: 0 }, rank_move: 0, ...extra }) as unknown as ScreenRow;
const screen = (rows: ScreenRow[], changes?: unknown): Screen =>
  ({ built_on: '2026-12-05', breadth: { as_of: DAY }, rows, ...(changes !== undefined ? { changes } : {}) }) as unknown as Screen;

test('rsiBand edges are the dossier state words', () => {
  assert.equal(rsiBand(70), 'burning hot');
  assert.equal(rsiBand(69.9), 'warm');
  assert.equal(rsiBand(55), 'warm');
  assert.equal(rsiBand(54.9), 'near neutral');
  assert.equal(rsiBand(45), 'near neutral');
  assert.equal(rsiBand(44.9), 'cool');
  assert.equal(rsiBand(30), 'cool');
  assert.equal(rsiBand(29.9), 'cold');
});

test('score changes: the floor is applied, the previous value is published minus published change', () => {
  const out = editionChanges(screen([
    row('BIG', { comp: 84.2, delta: { comp: 14.8, rsi: 0 } }),
    row('EDGE', { comp: 60, delta: { comp: SCORE_FLOOR, rsi: 0 } }),
    row('SMALL', { comp: 55, delta: { comp: 4.9, rsi: 0 } }),
    row('DOWN', { comp: 40, delta: { comp: -9, rsi: 0 } }),
  ]));
  assert.equal(out.scorePublished, 4);
  assert.equal(out.scoreMaterial, 3);
  assert.deepEqual(out.scoreChanges.map((c) => c.sym), ['BIG', 'DOWN', 'EDGE']);
  assert.equal(out.scoreChanges[0].from, 69.4);
  assert.equal(out.scoreChanges[0].to, 84.2);
});

test('big moves count only rows measured on the edition close, never a flagged row', () => {
  const out = editionChanges(screen([
    row('JUMP', { r1d: 6.2 }),
    row('FALL', { r1d: -7.5 }),
    row('OLD', { r1d: 9, last_date: '2026-12-03' }),
    row('STALE', { r1d: 9, stale: true }),
    row('UNDER', { r1d: MOVE_FLOOR - 0.1 }),
  ]));
  assert.equal(out.bigMoveCount, 2);
  assert.deepEqual(out.bigMoves.map((m) => m.sym), ['FALL', 'JUMP']);
  assert.equal(out.bigMoves[0].close, DAY);
});

test('RSI changes count only a state crossing, in either direction', () => {
  const out = editionChanges(screen([
    row('CROSS', { rsi: 61, delta: { comp: 0, rsi: 16 } }),
    row('INSIDE', { rsi: 60, delta: { comp: 0, rsi: 3 } }),
    row('DOWNX', { rsi: 28, delta: { comp: 0, rsi: -8 } }),
  ]));
  assert.equal(out.rsiChangeCount, 2);
  const cross = out.rsiChanges.find((c) => c.sym === 'CROSS')!;
  assert.equal(cross.from, 45);
  assert.equal(cross.fromBand, 'near neutral');
  assert.equal(cross.toBand, 'warm');
  const down = out.rsiChanges.find((c) => c.sym === 'DOWNX')!;
  assert.equal(down.fromBand, 'cool');
  assert.equal(down.toBand, 'cold');
});

test('entrants are named only when the comparison-less rows match the feed count exactly', () => {
  const entrant = (sym: string) => row(sym, { delta: null, rank_move: null });
  const named = editionChanges(screen([entrant('NEWCO'), row('OLD')], { compared_with: '2026-11-28', moved: 1, new: 1 }));
  assert.equal(named.newCount, 1);
  assert.equal(named.comparedWith, '2026-11-28');
  assert.deepEqual(named.entrants.map((e) => e.sym), ['NEWCO']);
  const mismatched = editionChanges(screen([entrant('NEWCO'), entrant('ALSANEW'), row('OLD')], { compared_with: '2026-11-28', moved: 1, new: 1 }));
  assert.equal(mismatched.newCount, 1);
  assert.deepEqual(mismatched.entrants, []);
});

test('an undeclared comparison stays undeclared, and exits are never derived', () => {
  const out = editionChanges(screen([row('ONLY')]));
  assert.equal(out.comparedWith, null);
  assert.equal(out.newCount, null);
  assert.deepEqual(out.entrants, []);
  /* No departure record in the feed: undeclared, and a name absent from the rows is
     never inferred to have left — the rows cannot say who is missing from them. */
  assert.equal(out.leftCount, null);
  assert.deepEqual(out.departures, []);
  assert.equal(out.asOf, DAY);
  assert.equal(out.screened, 1);
});

test('departures are the feed’s own record: validated, feed order kept, capped', () => {
  const many = Array.from({ length: 12 }, (_, i) => ({ sym: `GONE${i}`, name: `Gone ${i} Limited` }));
  const out = editionChanges(screen([row('STAYS')], {
    compared_with: '2026-11-28', moved: 1, new: 0,
    left: [...many, { sym: 'STAYS', name: 'Stays Limited' }, { sym: 'bad sym!', name: 'Broken' }, { name: 'No Symbol' }, 'junk'],
  }));
  /* The still-present name, the malformed entries and the junk are dropped, never repaired. */
  assert.equal(out.leftCount, 12);
  assert.equal(out.departures.length, 10);
  assert.deepEqual(out.departures.map((d) => d.sym), many.slice(0, 10).map((d) => d.sym));
  /* The published name is printed the family's way — the trailing Limited is stripped. */
  assert.equal(out.departures[0].name, 'Gone 0');
  const none = editionChanges(screen([row('STAYS')], { compared_with: '2026-11-28', moved: 1, new: 0, left: [] }));
  assert.equal(none.leftCount, 0);
  assert.deepEqual(none.departures, []);
  const notAList = editionChanges(screen([row('STAYS')], { compared_with: '2026-11-28', moved: 1, new: 0, left: 3 }));
  assert.equal(notAList.leftCount, null);
});

test('liteChanges reads the lite feed columns with the same floors', () => {
  const lite = (patch: Record<number, unknown>): unknown[] => {
    const r: unknown[] = new Array(23).fill(null);
    r[0] = 'ACME'; r[1] = 'Acme'; r[5] = 0; r[9] = 50; r[20] = 0; r[21] = 50; r[22] = 0;
    for (const [k, v] of Object.entries(patch)) r[Number(k)] = v;
    return r;
  };
  assert.deepEqual(liteChanges(lite({}), 'the screen of 28 Nov 2026'), []);
  const score = liteChanges(lite({ 9: 84.2, 20: 14.8 }), 'the screen of 28 Nov 2026');
  assert.equal(score.length, 1);
  assert.equal(score[0].kind, 'score');
  assert.match(score[0].text, /score rose 14\.8 to 84\.2 since the screen of 28 Nov 2026/);
  const move = liteChanges(lite({ 5: -6.4 }), null);
  assert.equal(move[0].kind, 'move');
  assert.match(move[0].text, /moved −6\.4% on the day/);
  const rsi = liteChanges(lite({ 21: 61, 22: 16 }), null);
  assert.equal(rsi[0].kind, 'rsi');
  assert.match(rsi[0].text, /RSI state near neutral → warm \(45\.0 → 61\.0\)/);
  assert.equal(liteChanges(lite({ 9: 55, 20: 4.9 }), null).length, 0);
});

test('the last-visit baseline: figure extraction, round-trip, and rejection of foreign data', () => {
  assert.equal(INBOX_SEEN_KEY, 'alpha-inbox-seen:v1');
  const liteRow: unknown[] = new Array(23).fill(null);
  liteRow[0] = 'ACME'; liteRow[4] = 250.5; liteRow[9] = 84.2; liteRow[11] = DAY; liteRow[21] = 61;
  assert.deepEqual(figureOf(liteRow), { price: 250.5, comp: 84.2, rsi: 61, data: DAY });
  const base = baselineOf([liteRow], DAY, '2026-12-06T00:00:00.000Z');
  assert.deepEqual(parseBaseline(JSON.stringify(base)), base);
  assert.equal(parseBaseline(null), null);
  assert.equal(parseBaseline('{"v":2}'), null);
  assert.equal(parseBaseline('not json'), null);
});

test('diffVisit applies the family floors and names missing figures instead of zeroing them', () => {
  const before = { price: 100, comp: 50, rsi: 50, data: '2026-12-03' };
  assert.deepEqual(diffVisit(before, { price: 100.01, comp: 53, rsi: 52, data: DAY }), []);
  const moved = diffVisit(before, { price: 103, comp: 58, rsi: 61, data: DAY });
  assert.deepEqual(moved.map((c) => c.field), ['Price', 'Score', 'RSI state']);
  assert.match(moved[0].to, /\+3\.0%/);
  assert.deepEqual(missingFigures(before, { price: null, comp: 58, rsi: null, data: DAY }), ['price', 'RSI']);
  assert.deepEqual(diffVisit(before, { price: null, comp: null, rsi: null, data: null }), []);
});
