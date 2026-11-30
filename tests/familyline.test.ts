// src/lib/family.ts: one line per product, judged by the hub's own status contract (lib/status.ts). Never a state it has not read.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { FAMILY, HUB_USE, familyLine } from '../src/lib/family.ts';

const SAT = new Date('2026-11-28T06:00:00Z');      // Saturday: the expected session is Friday 27 Nov
const d = (label: string, asOf: string | null, cadence: 'daily' | 'weekly' = 'daily') => ({ label, asOf, cadence });

test('four products, Alpha first, every outside link on its own askakshay.com host', () => {
  assert.deepEqual(FAMILY.map((m) => m.id), ['alpha', 'rulebook', 'tripwire', 'apexpro']);
  for (const m of FAMILY.slice(1)) assert.equal(m.href, `https://${m.host}/`);
  for (const m of FAMILY) assert.doesNotMatch(m.what, /return|profit|beat|guarantee|outperform|%/i, `${m.name} copy makes no return claim`);
  for (const [id, use] of Object.entries(HUB_USE)) assert.doesNotMatch(use, /return|profit|beat|guarantee|outperform|%/i, `${id} hub copy makes no return claim`);
  assert.deepEqual(Object.keys(HUB_USE).sort(), ['apexpro', 'rulebook', 'tripwire'], 'the hub band names every tool and only the tools');
});

test('current when every dataset describes the expected session', () => {
  const l = familyLine({ id: 'tripwire', reached: true, datasets: [d('Daily screen', '2026-11-27'), d('Rule triggers', '2026-11-27')] }, SAT);
  assert.equal(l.state, 'current'); assert.match(l.text, /^Current to 27 Nov$/);
});

test('the least current dataset sets the state, and is named', () => {
  const l = familyLine({ id: 'rulebook', reached: true, datasets: [d('Daily feed', '2026-11-27'), d('Paper ledger', '2026-11-26')] }, SAT);
  assert.equal(l.state, 'delayed'); assert.equal(l.text, 'Paper ledger: 1 session behind');
  assert.equal(l.detail, 'Daily feed: 27 Nov · Paper ledger: 26 Nov');
  const stale = familyLine({ id: 'rulebook', reached: true, datasets: [d('Daily feed', '2026-11-20')] }, SAT);
  assert.equal(stale.state, 'stale'); assert.equal(stale.text, 'Daily feed: stale, 4 sessions behind', '24 Nov was an NSE holiday');
});

test('not reached, no published date, a missing date and not yet read are each said as such', () => {
  assert.equal(familyLine({ id: 'apexpro', reached: false, datasets: [] }, SAT).state, 'not-reached');
  assert.equal(familyLine({ id: 'apexpro', reached: true, datasets: [] }, SAT).text, 'Data date not published');
  const missing = familyLine({ id: 'alpha', reached: true, datasets: [d('Daily screen', null)] }, SAT);
  assert.equal(missing.state, 'unavailable'); assert.match(missing.detail, /no date/);
  assert.equal(familyLine(undefined, SAT).state, 'checking');
});

import { rulebookLatest, tripwireLatest } from '../src/lib/family.ts';
test('hub lines say what each tool published, and say so when they could not read it', () => {
  assert.deepEqual(tripwireLatest(undefined).lines, ['Checking Tripwire']);
  assert.deepEqual(tripwireLatest({ reached: false, data: null }).lines, ['Tripwire did not answer just now.']);
  const t = tripwireLatest({ reached: true, data: { asOf: '2026-11-27', gate: { on: false, passed: 2, of: 4, date: '2026-11-27' }, count: 0, items: [], bySym: {} } });
  assert.deepEqual(t.lines, ['Market gate off: 2 of 4 checks pass at the 27 Nov close.', 'No company has an open or waiting setup.']);
  const one = tripwireLatest({ reached: true, data: { asOf: '2026-11-27', gate: { on: true, passed: 4, of: 4, date: '2026-11-27' }, count: 1, items: [{ sym: 'TCS', setup: 'Breakout', status: 'open', date: '2026-11-26' }], bySym: {} } });
  assert.equal(one.lines[1], '1 company has a setup open or waiting.');
  assert.deepEqual(rulebookLatest({ reached: true, data: { asOf: '2026-11-27', ledger: '2026-11-27', screens: [{ id: 'piotroski', label: 'Piotroski F-score', run: '2026-11-27' }, { id: 'magic-formula', label: 'Magic Formula', run: '2026-11-27' }] } }),
    ['2 screens ran at the 27 Nov close: Piotroski F-score, Magic Formula.', 'Paper ledger marked to 27 Nov.']);
  assert.deepEqual(rulebookLatest({ reached: true, data: { asOf: null, ledger: null, screens: [] } }), ['No screen run is published.', 'Paper ledger date not published.']);
  for (const s of [...t.lines, ...rulebookLatest(undefined)]) assert.doesNotMatch(s, /return|profit|beat|guarantee|outperform/i);
});
