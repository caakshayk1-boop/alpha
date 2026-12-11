// Per-client limits on Alpha's upstream fan-out routes (11 Dec 2026 review). /api/px and /api/intraday call Yahoo once per
// symbol (up to 40) and /api/chart twice, and every new symbol list is a cache miss, so an unthrottled client could spend the
// Worker's upstream budget and get the shared egress throttled for every reader. Cache hits stay free; only misses count.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import worker from '../worker/index.js';

function memCache() {
  const m = new Map();
  return { match: async (r) => { const v = m.get(r.url); return v ? v.clone() : undefined; }, put: async (r, res) => { m.set(r.url, res.clone()); } };
}
const env = { ASSETS: { fetch: async () => new Response('asset') } };
const ctx = { waitUntil: () => {} };
const yahooChart = () => new Response(JSON.stringify({ chart: { result: [{ meta: { regularMarketPrice: 101, chartPreviousClose: 100, regularMarketTime: 1765440000 }, timestamp: [1765440000], indicators: { quote: [{ open: [100], high: [102], low: [99], close: [101], volume: [10] }] } }] } }));
const req = (path, ip) => new Request(`https://alpha.askakshay.com${path}`, { headers: ip ? { 'cf-connecting-ip': ip } : {} });

async function withMocks(fn) {
  const realFetch = globalThis.fetch, realCaches = globalThis.caches; let upstream = 0;
  globalThis.fetch = async () => { upstream++; return yahooChart(); };
  globalThis.caches = { default: memCache() };
  try { await fn(() => upstream); } finally { globalThis.fetch = realFetch; globalThis.caches = realCaches; }
}

test('/api/px: a client that keeps missing the cache is slowed down after 90 misses a minute, with Retry-After', async () => {
  await withMocks(async (upstream) => {
    for (let i = 0; i < 90; i++) assert.equal((await worker.fetch(req(`/api/px?s=S${i}`, '1.1.1.1'), env, ctx)).status, 200, `miss ${i + 1}`);
    const before = upstream();
    const r = await worker.fetch(req('/api/px?s=NEWONE', '1.1.1.1'), env, ctx);
    assert.equal(r.status, 429);
    assert.ok(Number(r.headers.get('retry-after')) >= 1);
    assert.equal(r.headers.get('cache-control'), 'no-store');
    assert.equal(upstream(), before, 'a limited call makes no upstream request');
    assert.equal((await worker.fetch(req('/api/px?s=NEWONE', '2.2.2.2'), env, ctx)).status, 200, 'another client is unaffected');
  });
});

test('/api/px: cache hits are never counted against the client', async () => {
  await withMocks(async () => {
    for (let i = 0; i < 200; i++) assert.equal((await worker.fetch(req('/api/px?s=TCS,INFY', '3.3.3.3'), env, ctx)).status, 200, `call ${i + 1}`);
  });
});

test('/api/intraday shares the quote limit; /api/chart has the tighter history limit (40 misses a minute)', async () => {
  await withMocks(async () => {
    for (let i = 0; i < 40; i++) assert.notEqual((await worker.fetch(req(`/api/chart?s=C${i}`, '4.4.4.4'), env, ctx)).status, 429, `chart miss ${i + 1}`);
    assert.equal((await worker.fetch(req('/api/chart?s=CNEXT', '4.4.4.4'), env, ctx)).status, 429);
    for (let i = 0; i < 90; i++) await worker.fetch(req(`/api/intraday?s=I${i}`, '5.5.5.5'), env, ctx);
    assert.equal((await worker.fetch(req('/api/intraday?s=INEXT', '5.5.5.5'), env, ctx)).status, 429);
  });
});

test('bad input is still a 400, and a request with no client address (local development) is never limited', async () => {
  await withMocks(async () => {
    assert.equal((await worker.fetch(req('/api/px?s=', '6.6.6.6'), env, ctx)).status, 400);
    assert.equal((await worker.fetch(req('/api/chart?s=bad%20sym', '6.6.6.6'), env, ctx)).status, 400);
    for (let i = 0; i < 120; i++) assert.equal((await worker.fetch(req(`/api/px?s=L${i}`), env, ctx)).status, 200);
  });
});
