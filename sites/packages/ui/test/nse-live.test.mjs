import test from 'node:test';
import assert from 'node:assert/strict';
import { compareQuotes, checkHTML, istStamp, fmtPct } from '../src/nse-live.mjs';

test('counts matches within half a percent and lists the rest, largest gap first', () => {
  const shown = new Map([['A', { px: 100 }], ['B', { px: 200 }], ['C', { px: 50 }]]);
  const nse = { A: { px: 100.3, t: '2026-12-24T10:20:00.000Z' }, B: { px: 205, t: '2026-12-24T10:21:00.000Z' }, C: { px: 49, t: '2026-12-24T10:19:00.000Z' }, D: { px: 10 } };
  const r = compareQuotes(['A', 'B', 'C', 'D', 'E'], shown, nse);
  assert.equal(r.checked, 3); assert.equal(r.agree, 1); assert.equal(r.nseOnly, 1);
  assert.deepEqual(r.off.map((o) => o.sym), ['B', 'C']);
  assert.equal(r.latest, '2026-12-24T10:21:00.000Z');
  const html = checkHTML(r, 5);
  assert.match(html, /1 of 3/); assert.match(html, /delayed 1–3 min/); assert.match(html, /Ledger figures are unchanged/);
});

test('says so when the page has no quotes to compare, and stays empty without NSE prices', () => {
  const r = compareQuotes(['A', 'B'], new Map(), { A: { px: 1 } });
  assert.match(checkHTML(r, 2), /NSE prices for <b>1 of 2<\/b>/);
  assert.equal(checkHTML(compareQuotes(['A'], new Map(), {}), 1), '');
});

test('formats India time and signed percentages', () => {
  assert.match(istStamp('2026-12-24T10:20:00.000Z'), /24 Dec, 3:50/);
  assert.equal(fmtPct(-0.96), '−0.96%'); assert.equal(fmtPct(1.2), '+1.20%');
});

test('ledger closes are compared only on the same day', async () => {
  const { compareLedger, checkHTML: html } = await import('../src/nse-live.mjs');
  const ledger = new Map([['A', { px: 100, day: '2026-12-24' }], ['B', { px: 50, day: '2026-12-23' }], ['C', { px: 10, day: '2026-12-24' }]]);
  const nse = { A: { px: 100.2, close: true, date: '2026-12-24' }, B: { px: 60, close: true, date: '2026-12-24' }, C: { px: 11, close: true, date: '2026-12-24' } };
  const led = compareLedger(['A', 'B', 'C'], ledger, nse);
  assert.equal(led.checked, 2); assert.equal(led.agree, 1); assert.deepEqual(led.off.map((o) => o.sym), ['C']);
  const out = html({ checked: 0, agree: 0, off: [], nseOnly: 3, latest: '' }, 3, led);
  assert.match(out, /Ledger close vs NSE's official close, 24 Dec: <b>1 of 2<\/b>/);
  assert.doesNotMatch(out, /nothing on this page to compare/);
});

test('shown prices merge by source, and a source replaces only its own earlier list', async () => {
  const { mergeShown } = await import('../src/nse-live.mjs');
  const by = new Map();
  mergeShown(by, { source: 'rows', quotes: new Map([['A', { px: 1 }], ['B', { px: 2 }]]) });
  let all = mergeShown(by, { source: 'figures', quotes: new Map([['C', { px: 3 }]]) });
  assert.deepEqual([...all.keys()].sort(), ['A', 'B', 'C']);
  all = mergeShown(by, { source: 'rows', quotes: new Map([['A', { px: 1 }]]) });   // B was rejected by its row on the next tick
  assert.deepEqual([...all.keys()].sort(), ['A', 'C']);
  assert.equal(mergeShown(by, { quotes: 'nope' }), null);
});
