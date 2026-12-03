import test from 'node:test';
import assert from 'node:assert/strict';
import { indexBars, matchedNiftyReturn } from '../src/lib/record-benchmark.mjs';

const ts = (day) => Date.parse(day + 'T09:15:00+05:30') / 1000;
const source = {
  ok: true, sym: 'NIFTY50', source: 'Yahoo Finance (^NSEI)', interval: '1d',
  t: ['2026-11-02', '2026-11-03', '2026-11-04', '2026-11-05'].map(ts),
  o: [10000, 10000, 10750, 10800], c: [9700, 10500, 10700, 10900],
};
const completed = '2026-11-04';
const lookup = (data = source) => indexBars(data, completed);
const near = (v, expected) => assert.ok(v !== null && Math.abs(v - expected) < 1e-8);

test('Nifty uses actual entry-day OPEN and final exit-day CLOSE, even for a same-session exit', () => {
  near(matchedNiftyReturn(lookup(), '2026-11-03', '2026-11-04'), 7);
  near(matchedNiftyReturn(lookup(), '2026-11-03', '2026-11-03'), 5);
  assert.equal(matchedNiftyReturn(lookup({ ...source, c: [9700, 10000, 10700, 10900] }), '2026-11-03', '2026-11-03'), 0);
});

test('missing, duplicate, inverted, future, invalid and holiday dates cannot be replaced by a neighboring row', () => {
  const duplicate = { ...source, t: [...source.t, ts('2026-11-03')], o: [...source.o, 9999], c: [...source.c, 9999] };
  const missing = { ...source, t: source.t.filter((_, i) => i !== 1), o: [10000, 10750, 10800], c: [9700, 10700, 10900] };
  for (const series of [duplicate, missing, { ...source, o: [10000, 0, 10750, 10800] }, { ...source, o: [10000, null, 10750, 10800] }, { ...source, c: [9700, 10500, Infinity, 10900] }]) {
    assert.equal(matchedNiftyReturn(lookup(series), '2026-11-03', '2026-11-04'), null);
  }
  assert.equal(matchedNiftyReturn(lookup(), '2026-11-04', '2026-11-03'), null);
  assert.equal(matchedNiftyReturn(lookup(), '2026-11-03', '2026-11-05'), null);
  assert.equal(matchedNiftyReturn(lookup(), '2026-02-30', '2026-11-04'), null);
  assert.equal(matchedNiftyReturn(lookup(), undefined, '2026-11-04'), null);
  assert.equal(matchedNiftyReturn(indexBars(source, completed, (day) => day !== '2026-11-03'), '2026-11-03', '2026-11-04'), null);
});

test('ambiguous input shapes and unexpected sources do not produce a number', () => {
  for (const data of [null, { ...source, ok: false }, { ...source, sym: 'NIFTYBEES' }, { ...source, source: 'other' }, { ...source, interval: '1wk' }, { ...source, c: [] }]) {
    assert.equal(lookup(data).size, 0);
  }
});

test('UTC epoch seconds are joined on the Indian date, even when UTC is a day behind', () => {
  const endOfUtcDay = Date.parse('2026-11-02T22:00:00Z') / 1000;
  const data = { ...source, t: [endOfUtcDay], o: [10000], c: [10400] };
  near(matchedNiftyReturn(lookup(data), '2026-11-03', '2026-11-03'), 4);
  assert.equal(lookup(data).has('2026-11-02'), false);
});
