// worker/family.js: each product's own published data date, read without guessing. Fixtures are copies of each product's /data/freshness.json (28 Nov 2026).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { parseFreshness, readFamily } from '../worker/family.js';

const fx = (f) => readFileSync(new URL(`./fixtures/family/${f}`, import.meta.url), 'utf8');

test('Rulebook: the two datasets the hub shows, from its own /data/freshness.json (the rows of its /status/ page)', () => {
  const rows = parseFreshness(JSON.parse(fx('rulebook-freshness.json')), { feed: 'Daily feed', ledger: 'Paper ledger' });
  assert.deepEqual(rows.map((r) => r.label), ['Daily feed', 'Paper ledger']);
  assert.ok(rows.every((r) => /^\d{4}-\d{2}-\d{2}$/.test(r.asOf) && r.cadence === 'daily'));
});

test('Tripwire: named files only, in the order asked; a bad date stays null; a missing file is left out', () => {
  const rows = parseFreshness(JSON.parse(fx('tripwire-freshness.json')), { screen: 'Daily screen', signals: 'Rule triggers' });
  assert.deepEqual(rows.map((r) => r.label), ['Daily screen', 'Rule triggers']);
  assert.deepEqual(parseFreshness({ files: [{ id: 'screen', asOf: 'soon' }] }, { screen: 'Daily screen' }), [{ label: 'Daily screen', asOf: null, cadence: 'daily' }]);
  assert.deepEqual(parseFreshness({ files: [{ id: 'screens', asOf: '2026-11-27', cadence: 'weekly' }] }, { screens: 'Weekly screens' })[0].cadence, 'weekly');
  assert.deepEqual(parseFreshness(null, { screen: 'x' }), []);
  assert.deepEqual(parseFreshness({ files: [] }, { screen: 'x' }), []);
});

test('a product that does not answer is "not reached" with no dates, never a guessed one', async () => {
  const real = globalThis.fetch;
  globalThis.fetch = async (u) => {
    if (String(u).includes('lockedfree')) return new Response(fx('rulebook-freshness.json'), { status: 200, headers: { 'content-type': 'application/json' } });
    if (String(u).includes('tripwire')) throw new Error('timeout');
    return new Response('down', { status: 503 });
  };
  try {
    const f = await readFamily('2026-11-27');
    const by = Object.fromEntries(f.products.map((p) => [p.id, p]));
    assert.deepEqual(f.products.map((p) => p.id), ['alpha', 'rulebook', 'tripwire', 'apexpro']);
    assert.equal(by.rulebook.reached, true);
    assert.deepEqual(by.rulebook.datasets.map((d) => d.label), ['Daily feed', 'Paper ledger']);
    assert.equal(by.tripwire.reached, false); assert.deepEqual(by.tripwire.datasets, []);
    assert.equal(by.apexpro.reached, false); assert.deepEqual(by.apexpro.datasets, []);
    assert.equal(by.alpha.datasets[0].asOf, '2026-11-27');
    const none = await readFamily(null);
    assert.equal(none.products[0].datasets[0].asOf, null, 'an unread screen is null, not today');
  } finally { globalThis.fetch = real; }
});

import { parseTripwire, parseRulebook, parseLedger, parseBook } from '../worker/family.js';
test('hub: Tripwire\'s rule book reduces to the gate and the live setups; nothing invented', () => {
  const gate = { date: '2026-11-27', on: false, passed: 2, checks: [{}, {}, {}, {}] };
  const none = parseTripwire({ data_through: '2026-11-27', gate, signals: [] });
  assert.deepEqual(none, { asOf: '2026-11-27', gate: { on: false, passed: 2, of: 4, date: '2026-11-27' }, count: 0, items: [], bySym: {} });
  const some = parseTripwire({ data_through: '2026-11-27', gate: { ...gate, on: true }, signals: [
    { sym: 'TCS', setup: 'Breakout', status: 'open', date: '2026-11-26' },
    { sym: 'INFY', setup: 'Pullback', status: 'closed', date: '2026-11-20' },          // closed: not live
    { sym: '<b>', setup: 'x', status: 'open', date: '2026-11-26' },                      // not a symbol
    { sym: 'HDFCBANK', status: 'pending', date: 'nonsense' },
  ] });
  assert.equal(some.count, 2);
  assert.deepEqual(some.items.map((s) => s.sym), ['TCS', 'HDFCBANK']);
  assert.equal(some.bySym.HDFCBANK.date, null, 'a date that cannot be read stays null');
  assert.equal(some.bySym.HDFCBANK.setup, null);
  assert.equal(parseTripwire(null), null);
  assert.equal(parseTripwire({ gate }), null, 'no signals list: unreadable, not empty');
});
test('hub: Rulebook\'s snapshot reduces to its screens and ledger date', () => {
  const r = parseRulebook({ close: '2026-11-27', ledger: { date: '2026-11-27' }, screens: [{ id: 'piotroski', latestRun: '2026-11-27' }, { id: 'new-screen_v2', latestRun: null }] });
  assert.deepEqual(r, { asOf: '2026-11-27', ledger: '2026-11-27', screens: [{ id: 'piotroski', label: 'Piotroski F-score', run: '2026-11-27' }, { id: 'new-screen_v2', label: 'New screen v2', run: null }] });
  assert.equal(parseRulebook({ close: '2026-11-27' }), null);
});

import { useMirror } from '../worker/family.js';
test('the local-preview mirror only ever takes a localhost origin, so production reads cannot be redirected', async () => {
  const seen = []; const real = globalThis.fetch;
  globalThis.fetch = async (u) => { seen.push(String(u)); return new Response('{}', { status: 502 }); };
  try {
    for (const bad of ['https://evil.example', 'http://localhost', 'http://10.0.0.1:80', 'javascript:1']) {
      useMirror(bad); seen.length = 0; await readFamily(null);
      assert.ok(seen.every((u) => u.startsWith('https://')), `${bad} is ignored`);
    }
    useMirror('http://localhost:8799'); seen.length = 0; await readFamily(null);
    assert.ok(seen.length > 0 && seen.every((u) => u.startsWith('http://localhost:8799/')), 'a localhost origin mirrors every read');
  } finally { useMirror(''); globalThis.fetch = real; }
});

import { parseHubFile } from '../worker/family.js';
test('hub files: only the shared shape, only askakshay links, only symbols; anything else is dropped, not shown', () => {
  const ok = parseHubFile({ schema: 'askakshay-hub/1', tool: 'rulebook', asOf: '2026-11-27', headline: '2 paper calls open.',
    items: [{ sym: 'TCS', text: 'Open · Piotroski screen', asOf: '2026-11-20', href: 'https://lockedfree.askakshay.com/call/TCS/' }, { sym: 'X', text: 'bad link', href: 'https://evil.example/' }],
    bySym: { TCS: [{ text: 'In the Piotroski screen', href: 'https://lockedfree.askakshay.com/screener/' }, { text: 'x', href: 'javascript:alert(1)' }], '<b>': [{ text: 'no', href: 'https://lockedfree.askakshay.com/' }] } }, 'rulebook');
  assert.deepEqual(ok.items.map((i) => i.sym), ['TCS']);
  assert.deepEqual(Object.keys(ok.bySym), ['TCS']);
  assert.equal(ok.bySym.TCS.length, 1);
  assert.equal(parseHubFile({ schema: 'askakshay-hub/1', tool: 'tripwire', headline: 'x' }, 'rulebook'), null, 'a file must name the tool it came from');
  assert.equal(parseHubFile({ schema: 'other', tool: 'rulebook', headline: 'x' }, 'rulebook'), null);
});

test('the hub reads what Tripwire\'s active rules wrote from its public ledger, not from the Swing feed', () => {
  const ledger = { schema: 'tripwire-ledger/1', days: [
    { asOf: '2026-11-27', engines: { MOM: { eligible: 450, passed: 30, picked: 5 } } },
    { asOf: '2026-11-30', engines: { MOM: { eligible: 459, passed: 39, picked: 5 }, QLT: { eligible: 459, passed: 19, picked: 5 }, ST: { eligible: 459, passed: 39, picked: 0 } } },
  ], outcomes: { a: { status: 'open' }, b: { status: 'open' }, c: { status: 'pending' }, d: { status: 'closed' }, e: { status: 'void' } } };
  const l = parseLedger({ ok: true, ledger });
  assert.deepEqual(l, { asOf: '2026-11-30', rules: 2, fired: 2, entries: 10, eligible: 459, open: 2, pending: 1, closed: 1 }, 'Short-Term is retired: not counted as a rule');
  const picks = [{ id: 'a', engine: 'MOM' }, { id: 'b', engine: 'ST' }, { id: 'c', engine: 'QLT' }, { id: 'd', engine: 'MOM-HOLD' }, { id: 'e', engine: 'MOM' }];
  assert.deepEqual(parseLedger({ ledger: { ...ledger, picks } }), { asOf: '2026-11-30', rules: 2, fired: 2, entries: 10, eligible: 459, open: 1, pending: 1, closed: 0 }, 'retired and shadow entries are left out of the counts');
  assert.equal(parseLedger(null), null);
  assert.equal(parseLedger({ ledger: { schema: 'other' } }), null, 'another schema is unreadable, not empty');
  assert.equal(parseLedger({ ledger: { ...ledger, days: [] } }), null, 'no recorded night: unreadable, not zero');
});

test("Tripwire's book file: the paper book's own open and waiting counts (28 Dec 2026: Alpha printed the research record's 131 open as the book's)", () => {
  assert.deepEqual(parseBook({ schema: 'tripwire-book/1', open: 25, awaiting: 1, closes: 32 }), { open: 25, awaiting: 1, closes: 32 });
  assert.deepEqual(parseBook({ schema: 'tripwire-book/1', open: 25 }), { open: 25, awaiting: null, closes: null }, 'an older file without the waiting count');
  assert.equal(parseBook({ schema: 'other', open: 25 }), null);
  assert.equal(parseBook(null), null);
});
