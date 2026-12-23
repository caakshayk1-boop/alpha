import { test } from 'node:test';
import assert from 'node:assert/strict';
import worker from '../worker/index.js';

test('daily chart response keeps its original provider observation timestamp through cache hits', async () => {
  const originalCaches = globalThis.caches, originalFetch = globalThis.fetch;
  const cache = new Map();
  let upstreamCalls = 0;
  const before = Date.now();
  try {
    const memory = { match: async req => cache.get(req.url)?.clone(), put: async (req, value) => cache.set(req.url,value.clone()) };
    globalThis.caches = { default: memory };
    globalThis.fetch = async () => {
      upstreamCalls++;
      const values = Array.from({length:12},(_,i)=>100+i);
      const timestamps = values.map((_,i)=>Date.UTC(2026,10,16+i,3,45)/1000);
      return Response.json({chart:{result:[{timestamp:timestamps, indicators:{quote:[{
        open:values, high:values, low:values, close:values, volume:values,
      }]}}]}});
    };
    const env = { ASSETS:{fetch: async()=>new Response('unexpected', {status:404})} };
    const ctx = { waitUntil: () => {} };
    const request = () => new Request('https://alpha.askakshay.com/api/chart?s=TCS&r=3mo');
    const response = await worker.fetch(request(),env,ctx);
    assert.equal(response.status,200);
    const a = await response.json();
    assert.equal(a.c.length,12,'raw chart route continues to supply every daily bar to its other callers');
    assert.ok(Date.parse(a.fetched_at) >= before && Date.parse(a.fetched_at) <= Date.now());
    const b = await (await worker.fetch(request(),env,ctx)).json();
    assert.deepEqual(b,a);
    assert.equal(upstreamCalls,2,'stock and benchmark fetched only once');
  } finally { globalThis.caches = originalCaches; globalThis.fetch = originalFetch; }
});

test('each hourly bar carries that hour\'s Nifty, not the last value of the day', async () => {
  const originalCaches = globalThis.caches, originalFetch = globalThis.fetch;
  try {
    globalThis.caches = { default: { match: async () => undefined, put: async () => {} } };
    const day = Date.UTC(2026, 11, 22, 3, 45) / 1000;
    const hours = [0, 1, 2, 3, 4, 5].flatMap((h) => [day - 86400 + h * 3600, day + h * 3600]).sort((a, b) => a - b);
    const last = day + 5 * 3600 + 1200;                    // the running bar is stamped with the last trade; the two symbols differ by seconds
    globalThis.fetch = async (url) => {
      const nifty = decodeURIComponent(String(url)).includes('^NSEI');
      const ts = [...hours.slice(0, -1), last + (nifty ? 40 : 0)];
      const v = ts.map((_, i) => (nifty ? 25000 : 100) + i);
      return Response.json({ chart: { result: [{ timestamp: ts, indicators: { quote: [{ open: v, high: v, low: v, close: v, volume: v }] } }] } });
    };
    const env = { ASSETS: { fetch: async () => new Response('unexpected', { status: 404 }) } };
    const j = await (await worker.fetch(new Request('https://alpha.askakshay.com/api/chart?s=TCS&r=i1mo'), env, { waitUntil: () => {} })).json();
    assert.deepEqual(j.nifty, j.t.map((_, i) => 25000 + i));
  } finally { globalThis.caches = originalCaches; globalThis.fetch = originalFetch; }
});

test('the live IPO book is fetched once and then served from the edge cache; a failure is not kept', async () => {
  const originalCaches = globalThis.caches, originalFetch = globalThis.fetch;
  const cache = new Map(); let calls = 0, up = false;
  try {
    globalThis.caches = { default: { match: async (r) => cache.get(r.url)?.clone(), put: async (r, v) => cache.set(r.url, v.clone()) } };
    globalThis.fetch = async (url) => { calls++; if (!up) return new Response('no', { status: 403 }); return Response.json(String(url).includes('ipo-current-issue') ? [{ symbol: 'ABC', noOfTime: '1.5' }] : { bidDetails: [] }); };
    const get = async () => (await worker.fetch(new Request('https://alpha.askakshay.com/api/ipo-live'), {}, { waitUntil: () => {} })).json();
    assert.equal((await get()).ok, false); up = true;
    const a = await get(); assert.equal(a.ok, true); const n = calls;
    assert.deepEqual(await get(), a); assert.equal(calls, n);
  } finally { globalThis.caches = originalCaches; globalThis.fetch = originalFetch; }
});
