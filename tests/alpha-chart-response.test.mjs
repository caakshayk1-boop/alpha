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
