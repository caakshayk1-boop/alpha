import { test } from 'node:test';
import assert from 'node:assert/strict';
import { detectContradictions, contradictionText, type PublishedFigure } from '../src/contradictions.ts';

/* Contradiction detection (Phase 4 depth; DESIGN.md §8.6 addendum): two published views of one
   edition must agree figure for figure. Agreement is silent; disagreement is a flag carrying
   both values and both sources; a different as-of is a different edition, never a flag. */
const DAY = '2026-12-04';
const fig = (patch: Partial<PublishedFigure> = {}): PublishedFigure => ({
  entity: 'ACME', metric: 'score', value: '84.2', numeric: 84.2, asOf: DAY,
  source: 'Alpha screen — changes feed', evidenceId: 'chg-score-ACME', ...patch,
});
const lite = (patch: Partial<PublishedFigure> = {}): PublishedFigure =>
  fig({ source: 'Alpha screen — lite feed', evidenceId: undefined, ...patch });

test('agreement between the two views produces no flag', () => {
  assert.deepEqual(detectContradictions([fig()], [lite()]), []);
  assert.deepEqual(detectContradictions([], []), []);
  /* Whitespace alone is not a disagreement — the printed figure is the same. */
  assert.deepEqual(detectContradictions([fig()], [lite({ value: ' 84.2 ' })]), []);
});

test('disagreement is flagged with both values and both sources, and no winner', () => {
  const out = detectContradictions([fig()], [lite({ value: '79.0', numeric: 79 })]);
  assert.equal(out.length, 1);
  const c = out[0];
  assert.equal(c.entity, 'ACME');
  assert.equal(c.metric, 'score');
  assert.equal(c.asOf, DAY);
  assert.equal(c.a.value, '84.2');
  assert.equal(c.a.source, 'Alpha screen — changes feed');
  assert.equal(c.a.evidenceId, 'chg-score-ACME');
  assert.equal(c.b.value, '79.0');
  assert.equal(c.b.source, 'Alpha screen — lite feed');
  assert.equal(c.formattingOnly, false);
  assert.equal('resolved' in c, false);
  const text = contradictionText(c);
  assert.match(text, /84\.2/);
  assert.match(text, /79\.0/);
  assert.match(text, /changes feed/);
  assert.match(text, /lite feed/);
  assert.match(text, /neither is preferred/);
});

test('differing as-of is a different edition, not a contradiction', () => {
  assert.deepEqual(detectContradictions([fig()], [lite({ value: '79.0', numeric: 79, asOf: '2026-11-28' })]), []);
  /* An undated side cannot be stood against a dated one either. */
  assert.deepEqual(detectContradictions([fig()], [lite({ value: '79.0', numeric: 79, asOf: null })]), []);
  assert.deepEqual(detectContradictions([fig({ asOf: null })], [lite({ value: '79.0', numeric: 79 })]), []);
});

test('a different metric or a different company is not compared', () => {
  assert.deepEqual(detectContradictions([fig()], [lite({ metric: 'rsi', value: '61.0', numeric: 61 })]), []);
  assert.deepEqual(detectContradictions([fig()], [lite({ entity: 'OTHER', value: '79.0', numeric: 79 })]), []);
});

test('the same number printed differently is a formatting disagreement, still flagged', () => {
  const out = detectContradictions([fig()], [lite({ value: '84.20' })]);
  assert.equal(out.length, 1);
  assert.equal(out[0].formattingOnly, true);
  assert.match(contradictionText(out[0]), /formatting/);
});

test('one view contradicting itself is flagged the same way', () => {
  const out = detectContradictions([fig(), fig({ value: '79.0', numeric: 79, evidenceId: 'chg-score-ACME-2' })], []);
  assert.equal(out.length, 1);
  assert.equal(out[0].a.source, 'Alpha screen — changes feed');
  assert.equal(out[0].b.source, 'Alpha screen — changes feed');
});

test('every disagreeing pair is flagged, in input order, duplicates once', () => {
  const a = [fig(), fig({ entity: 'BETA', metric: 'day-move', value: '+6.2%', numeric: 6.2, evidenceId: 'chg-move-BETA' })];
  const b = [lite({ value: '79.0', numeric: 79 }), lite({ entity: 'BETA', metric: 'day-move', value: '+6.2%', numeric: 6.2 }), lite({ value: '79.0', numeric: 79 })];
  const out = detectContradictions(a, b);
  assert.equal(out.length, 1);
  assert.equal(out[0].entity, 'ACME');
});
