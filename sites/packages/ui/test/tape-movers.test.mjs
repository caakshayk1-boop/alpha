import test from 'node:test';
import assert from 'node:assert/strict';
import { rankSegment, segmentNodes, segmentDay, signOf } from '../src/tape-movers.mjs';

const rows = (...pairs) => pairs.map(([name, value]) => ({ name, value }));

test('ranks best-first and worst-first, capped at five a side', () => {
  const { top, bottom } = rankSegment(rows(['A', 9], ['B', 7], ['C', 5], ['D', 3], ['E', 1], ['F', -1], ['G', -3], ['H', -5], ['I', -7], ['J', -9], ['K', -11], ['L', 0]));
  assert.deepEqual(top.map((r) => r.name), ['A', 'B', 'C', 'D', 'E']);
  assert.deepEqual(bottom.map((r) => r.name), ['K', 'J', 'I', 'H', 'G']);
});

test('the two sides never share a name, however short the book', () => {
  const { top, bottom } = rankSegment(rows(['A', 3], ['B', 2], ['C', 1], ['D', -1], ['E', -2], ['F', -3], ['G', -4]));
  assert.deepEqual(top.map((r) => r.name), ['A', 'B', 'C', 'D', 'E']);
  assert.deepEqual(bottom.map((r) => r.name), ['G', 'F']);
  const names = [...top, ...bottom].map((r) => r.name);
  assert.equal(new Set(names).size, names.length);
});

test('ties break by name and unusable rows are dropped, never estimated', () => {
  const { top } = rankSegment([{ name: 'B', value: 2 }, { name: 'A', value: 2 }, { name: '', value: 9 }, { name: 'C', value: NaN }, { name: 'D' }, null, { name: 'E', value: Infinity }]);
  assert.deepEqual(top.map((r) => r.name), ['A', 'B']);
  assert.deepEqual(rankSegment(null), { top: [], bottom: [] });
  assert.deepEqual(rankSegment([]), { top: [], bottom: [] });
});

test('composes label-then-items per side and omits an empty side whole', () => {
  const nodes = segmentNodes({
    top: rows(['A', 1.5]), bottom: [],
    topLabel: 'Top · 4 Dec', bottomLabel: 'Bottom · 4 Dec',
    format: (v) => `${v > 0 ? '+' : ''}${v}%`,
  });
  assert.deepEqual(nodes, [
    { kind: 'label', text: 'Top · 4 Dec' },
    { kind: 'item', name: 'A', text: '+1.5%', sign: 'up' },
  ]);
  assert.deepEqual(segmentNodes({ top: rows(['A', 1]), topLabel: '' }), []);
  assert.equal(signOf(0), 'flat');
  assert.equal(signOf(-0.1), 'down');
});

test('the segment day is the calendar day in the tape-state form, or nothing', () => {
  assert.equal(segmentDay('2026-12-04'), 'Fri 4 Dec');
  assert.equal(segmentDay('2025-12-01'), 'Mon 1 Dec');
  assert.equal(segmentDay('2026-12-04T10:00:00Z'), '');
  assert.equal(segmentDay(null), '');
  assert.equal(segmentDay(''), '');
});
