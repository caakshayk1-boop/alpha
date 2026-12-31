import assert from 'node:assert/strict';
import { test } from 'node:test';
import { bothPositions, familyPosition, ownPosition, rowsFor } from '../worker/positions.mjs';

const file = (book, rows) => ({ schema: 'paper-positions/1', book, asOf: '2026-12-22', bySym: { 'M&M': rows } });
const ask = (s) => new Request(`https://a.test/api/position?s=${encodeURIComponent(s)}`);

test('a book answers for one share from its own file, and an unknown share is an empty answer', async () => {
  const env = { ASSETS: { fetch: async (r) => { assert.equal(new URL(r.url).pathname, '/data/positions.json'); return Response.json(file('Tripwire', [{ id: 'a' }])); } } };
  const j = await (await ownPosition(ask('m&m'), env)).json(); assert.equal(j.ok, true); assert.equal(j.sym, 'M&M'); assert.deepEqual(j.positions, [{ id: 'a' }]);
  assert.deepEqual((await (await ownPosition(ask('TCS'), env)).json()).positions, []);
  assert.equal((await ownPosition(ask('../x'), env)).status, 400); assert.equal(rowsFor(file('x', []), 'constructor').length, 0);
  assert.equal((await ownPosition(ask('TCS'), { ASSETS: { fetch: async () => new Response('', { status: 404 }) } })).status, 502);
});
test('Alpha joins both books, links each to its own site, and names a book that did not answer', async () => {
  const get = async (url) => (url.includes('tripwire') ? Response.json(file('Tripwire', [{ id: 'a', href: '/book/M_M/' }])) : Response.json(file('Rulebook', [{ id: 'b', href: '//evil.test/' }])));
  const j = await (await familyPosition(ask('M&M'), null, { get })).json();
  assert.deepEqual(j.positions.map((p) => [p.book, p.href]), [['Tripwire', 'https://tripwire.askakshay.com/book/M_M/'], ['Rulebook', 'https://lockedfree.askakshay.com/']]); assert.deepEqual(j.missing, []);
  const half = await familyPosition(ask('M&M'), null, { get: async (url) => { if (url.includes('tripwire')) throw new Error('down'); return get(url); } });
  assert.deepEqual((await half.json()).missing, ['Tripwire']); assert.equal(half.headers.get('cache-control'), 'no-store', 'half an answer is never kept');
  assert.equal((await familyPosition(ask('M&M'), null, { get: async () => { throw new Error('down'); } })).status, 502);
});
test('Tripwire and Rulebook answer for both books: their own from their own files, the other over the network (31 Dec 2026)', async () => {
  const seen = [], env = { ASSETS: { fetch: async (r) => { seen.push(new URL(r.url).pathname); return Response.json(file('Rulebook', [{ id: 'b', state: 'open' }])); } } };
  const was = globalThis.fetch; globalThis.fetch = async (url) => { seen.push(String(url)); return Response.json(file('Tripwire', [{ id: 'a', state: 'open', href: '/book/M_M/' }])); };
  try {
    const j = await (await bothPositions(new Request('https://lockedfree.askakshay.com/api/position?s=M%26M'), env, null, 'Rulebook')).json();
    assert.deepEqual(j.positions.map((p) => [p.book, p.id, p.href]), [['Tripwire', 'a', 'https://tripwire.askakshay.com/book/M_M/'], ['Rulebook', 'b', 'https://lockedfree.askakshay.com/']]);
    assert.deepEqual(seen, ['https://tripwire.askakshay.com/data/positions.json', '/data/positions.json'], 'the own book is read from the site itself, never over the network');
    globalThis.fetch = async () => { throw new Error('down'); };
    const half = await (await bothPositions(new Request('https://lockedfree.askakshay.com/api/position?s=M%26M'), env, null, 'Rulebook')).json();
    assert.equal(half.ok, true); assert.deepEqual(half.missing, ['Tripwire']); assert.deepEqual(half.positions.map((p) => p.id), ['b']);
  } finally { globalThis.fetch = was; }
});
