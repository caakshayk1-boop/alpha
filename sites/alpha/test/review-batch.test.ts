import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { Screen, ScreenRow } from '@askakshay/data';
import { editionChanges } from '../src/lib/changes.ts';
import { reviewBatch, reviewContradictions } from '../src/lib/review-batch.ts';

/* The Review's Phase 4 wiring (DESIGN.md §8.6 addendum): the batch is built from the edition
   changes with the feed's published counts as totals, and the contradiction check compares the
   changes feed's printed figures with the lite feed's for the same edition — agreement (the
   normal case) flags nothing; a lite figure that disagrees is flagged with both values. */
const DAY = '2026-12-04';
const row = (sym: string, extra: Record<string, unknown> = {}): ScreenRow =>
  ({ sym, name: `${sym} Limited`, liquid: true, last_date: DAY, price: 100, comp: 50, rsi: 50, r1d: 0, delta: { comp: 0, rsi: 0 }, rank_move: 0, ...extra }) as unknown as ScreenRow;
const screen = (rows: ScreenRow[], changes?: unknown): Screen =>
  ({ built_on: '2026-12-05', breadth: { as_of: DAY }, rows, ...(changes !== undefined ? { changes } : {}) }) as unknown as Screen;

test('the batch groups the edition changes and carries the feed counts as totals', () => {
  const s = screen([
    row('BIG', { comp: 84.2, delta: { comp: 14.8, rsi: 0 }, r1d: 6.2 }),
    row('CALM', {}),
  ], { compared_with: '2026-11-28', moved: 2, new: 0, left: [] });
  const batch = reviewBatch(editionChanges(s), 'Published weights.', 'A ranking aid, not a rating.');
  assert.equal(batch.asOf, DAY);
  assert.deepEqual(batch.counts, { score: 1, move: 1, rsi: 0, entrant: 0, exit: 0 });
  assert.equal(batch.total, 2);
  assert.equal(batch.remainder, 0);
  const score = batch.items.find((i) => i.kind === 'score')!;
  assert.equal(score.evidenceId, 'chg-score-BIG');
  assert.equal(score.detail, 'Score 84.2, up 14.8 (was 69.4)');
  assert.equal(score.evidence.method, 'Published weights.');
  assert.equal(score.evidence.caveat, 'A ranking aid, not a rating.');
});

test('when the two published views agree, the contradiction check flags nothing', () => {
  const s = screen([
    row('BIG', { comp: 84.2, delta: { comp: 14.8, rsi: 16 }, rsi: 61, r1d: -7.5 }),
    row('CALM', {}),
  ]);
  assert.deepEqual(reviewContradictions(editionChanges(s), s), []);
});

test('a lite figure that disagrees with the changes feed is flagged, both values stated', () => {
  const feed = screen([row('BIG', { comp: 84.2, delta: { comp: 14.8, rsi: 0 } })]);
  const lite = screen([row('BIG', { comp: 79, delta: { comp: 14.8, rsi: 0 } })]);
  const out = reviewContradictions(editionChanges(feed), lite);
  assert.equal(out.length, 1);
  assert.equal(out[0].entity, 'BIG');
  assert.equal(out[0].metric, 'score');
  assert.equal(out[0].a.value, '84.2');
  assert.equal(out[0].b.value, '79.0');
  assert.match(out[0].a.source, /changes feed/);
  assert.match(out[0].b.source, /lite feed/);
});
