// NSE delayed layer (worker/nse.mjs, worker/nse-routes.mjs): parsing, picking and the cache's fail-soft rules.
import test from 'node:test';
import assert from 'node:assert/strict';
import { parseRpc, toolData, nseTool, relayNse, LABEL } from '../worker/nse.mjs';
import { nseTime, pickIndices, quoteOf, sessionLive, INDICES } from '../worker/nse-routes.mjs';

test('reads JSON and SSE answers', () => {
  assert.deepEqual(parseRpc('{"jsonrpc":"2.0","id":2,"result":{"a":1}}').result, { a: 1 });
  assert.deepEqual(parseRpc('event: message\ndata: {"jsonrpc":"2.0","id":2,"result":{"b":2}}\n\n').result, { b: 2 });
  assert.equal(parseRpc('not json'), null);
  assert.deepEqual(toolData({ content: [{ type: 'text', text: '{"x":1}' }] }), { x: 1 });
  assert.deepEqual(toolData({ structuredContent: { y: 2 } }), { y: 2 });
});

test('NSE times are India time', () => {
  assert.equal(nseTime('2026-12-24 16:00:28'), '2026-12-24T10:30:28.000Z');
  assert.equal(nseTime('24-Dec-2026 15:50'), '2026-12-24T10:20:00.000Z');
  assert.equal(nseTime('24-Dec-2026 15:40:00'), '2026-12-24T10:10:00.000Z');
  assert.equal(nseTime('nonsense'), null);
});

test('picks the named indices in order and drops the rest', () => {
  const data = { indices: { broad: [{ indexName: 'NIFTY 500', last: 23000, percChange: -1, timeVal: '24-Dec-2026 15:50' }, { indexName: 'INDIA VIX', last: 12.5, percChange: 2 }],
    derivatives: [{ indexName: 'NIFTY 50', last: 25280.4, change: -245, percChange: -0.96, previousClose: 25525, timeVal: '24-Dec-2026 15:50' }, { indexName: 'NIFTY FPI 150', last: 1585.9 }] } };
  const got = pickIndices(data);
  assert.deepEqual(got.map((r) => r.name), ['NIFTY 50', 'NIFTY 500', 'INDIA VIX']);
  assert.equal(got[0].pct, -0.96);
  assert.ok(INDICES.includes('NIFTY BANK'));
});

test('a stock quote needs a positive last price', () => {
  const q = quoteOf({ stock: { symbol: 'TCS', lastTradedPrice: 2474.9, preClosePrice: 2500, perChange: -1, latestTimestamp: '2026-12-24 16:00:28' } });
  assert.equal(q.px, 2474.9); assert.equal(q.t, '2026-12-24T10:30:28.000Z');
  assert.equal(quoteOf({ stock: { symbol: 'TCS', lastTradedPrice: 0 } }), null);
  assert.equal(quoteOf({}), null);
});

test('session window follows the NSE calendar', () => {
  assert.equal(sessionLive(Date.parse('2026-12-24T05:00:00Z')), true);    // Thu 10:30 IST
  assert.equal(sessionLive(Date.parse('2026-12-25T05:00:00Z')), false);   // Christmas
  assert.equal(sessionLive(Date.parse('2026-12-26T05:00:00Z')), false);   // Saturday
  assert.equal(sessionLive(Date.parse('2026-12-24T12:00:00Z')), false);   // 17:30 IST
});

test('the cache shares one call, keeps the last good copy and never throws', async () => {
  const store = new Map(); const cache = { match: async (r) => store.get(r.url)?.clone(), put: async (r, v) => { store.set(r.url, v); } };
  let calls = 0;
  const ok = async (u, o) => { calls++; const b = JSON.parse(o.body); const result = b.method === 'tools/call' ? { content: [{ type: 'text', text: '{"v":1}' }] } : {};
    return new Response(b.id ? JSON.stringify({ jsonrpc: '2.0', id: b.id, result }) : '', { status: b.id ? 200 : 202, headers: { 'mcp-session-id': 's1' } }); };
  const [a, b] = await Promise.all([nseTool('eod', 'z', { q: 1 }, { fetcher: ok, cache }), nseTool('eod', 'z', { q: 1 }, { fetcher: ok, cache })]);
  assert.deepEqual(a.data, { v: 1 }); assert.deepEqual(b.data, { v: 1 });
  const before = calls;
  assert.deepEqual((await nseTool('eod', 'z', { q: 1 }, { fetcher: ok, cache })).data, { v: 1 });
  assert.equal(calls, before, 'answered from the cache');
  for (const k of [...store.keys()]) if (!k.includes('__last')) store.delete(k);
  const down = async () => { throw new Error('down'); };
  const stale = await nseTool('eod', 'z', { q: 1 }, { fetcher: down, cache });
  assert.equal(stale.stale, true); assert.deepEqual(stale.data, { v: 1 });
  const none = await nseTool('eod', 'never', {}, { fetcher: down, cache });
  assert.equal(none.ok, false);
});

test('relay answers ok:false without an upstream and refuses writes', async () => {
  const r = await relayNse(new Request('https://x/api/nse/market'), {});
  const j = await r.json(); assert.equal(j.ok, false); assert.equal(j.delay, LABEL.delay);
  const w = await relayNse(new Request('https://x/api/nse/market', { method: 'POST' }), { ALPHA: { fetch: () => new Response('{}') } });
  assert.equal(w.status, 405);
});

test('an end-of-day row becomes a dated close', async () => {
  const { closeOf, MAX_QUOTES } = await import('../worker/nse-routes.mjs');
  const q = closeOf({ symbol: 'TCS', close: 2474.9, prev_close: 2500, pct_change: -1, date: '2026-12-24' });
  assert.equal(q.px, 2474.9); assert.equal(q.close, true); assert.equal(q.date, '2026-12-24'); assert.equal(q.t, '2026-12-24T10:00:00.000Z');
  assert.equal(closeOf({ symbol: 'bad sym', close: 1 }), null);
  assert.ok(MAX_QUOTES <= 30);
});

test('routes answer JSON end to end with a fake NSE', async () => {
  const { nseRoute } = await import('../worker/nse-routes.mjs');
  const saved = { caches: globalThis.caches, fetch: globalThis.fetch };
  globalThis.caches = { default: { match: async () => undefined, put: async () => {} } };
  globalThis.fetch = async (u, o) => { const b = JSON.parse(o.body); const res = b.method === 'tools/call' ? { content: [{ type: 'text', text: JSON.stringify(b.params.name === 'get_bulk_quote' ? { quotes: [{ symbol: 'INFY', close: 1083.5, prev_close: 1106, pct_change: -2.03, date: '2026-12-24' }] } : {}) }] } : {};
    return new Response(b.id ? JSON.stringify({ jsonrpc: '2.0', id: b.id, result: res }) : '', { status: b.id ? 200 : 202, headers: { 'mcp-session-id': 'x' } }); };
  try {
    for (const p of ['/api/nse/quotes?s=INFY,TCS', '/api/nse/market', '/api/nse/nope']) {
      const r = await nseRoute(new Request('https://a' + p), new URL('https://a' + p), { waitUntil() {} });
      const j = await r.json();
      assert.equal(j.delay, 'delayed 1–3 min', p);
      if (p.includes('quotes') && !j.live) { assert.equal(j.quotes.INFY.px, 1083.5); assert.deepEqual(j.missing, ['TCS']); }
    }
  } finally { globalThis.caches = saved.caches; globalThis.fetch = saved.fetch; }
});
