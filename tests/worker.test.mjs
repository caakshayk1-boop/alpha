// worker/index.js fixes from the 28 Nov 2026 review: the previous-close rule, the feed allow-list and the shard's not-found answer.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import worker, { isSessionBar } from '../worker/index.js';

test('the newest daily bar is the current session by elapsed time, not by UTC calendar day', () => {
  // NSE: bar 03:45 UTC, last trade 10:00 UTC the same day
  assert.equal(isSessionBar(Date.UTC(2026, 6, 15, 3, 45) / 1000, Date.UTC(2026, 6, 15, 10, 0) / 1000), true);
  // FX in British summer time: bar stamped 23:00 UTC the day before, last trade 10:00 UTC (the old rule called this yesterday's bar)
  assert.equal(isSessionBar(Date.UTC(2026, 6, 14, 23, 0) / 1000, Date.UTC(2026, 6, 15, 10, 0) / 1000), true);
  // last trade belongs to an older session than the bar (bar opened, nothing traded yet)
  assert.equal(isSessionBar(Date.UTC(2026, 6, 16, 3, 45) / 1000, Date.UTC(2026, 6, 15, 10, 0) / 1000), false);
  // the previous day's bar, more than 24 hours before the trade
  assert.equal(isSessionBar(Date.UTC(2026, 6, 14, 3, 45) / 1000, Date.UTC(2026, 6, 15, 10, 0) / 1000), false);
  // no last-trade time: never claim the bar is current
  assert.equal(isSessionBar(1e9, undefined), false);
  assert.equal(isSessionBar(1e9, 0), false);
});

const env = { ASSETS: { fetch: async () => new Response('<!doctype html><h1>Not found</h1>', { status: 404, headers: { 'content-type': 'text/html' } }) } };
const ctx = { waitUntil: () => {} };
globalThis.caches ??= { default: { match: async () => undefined, put: async () => {} } };

test('inherited object keys are not feeds', async () => {
  const realFetch = globalThis.fetch; let called = 0;
  globalThis.fetch = async () => { called++; return new Response('{}'); };
  try {
    for (const name of ['constructor', '__proto__', 'toString', 'hasOwnProperty']) {
      const r = await worker.fetch(new Request(`https://alpha.askakshay.com/data/${name}.json`), env, ctx);
      assert.equal(r.status, 404, name);
      assert.deepEqual(await r.json(), { ok: false, error: 'unknown feed' });
    }
    assert.equal(called, 0, 'no upstream call for a name that is not on the list');
  } finally { globalThis.fetch = realFetch; }
});

test('an unknown company slice answers JSON 404, never the HTML not-found page', async () => {
  const realFetch = globalThis.fetch;
  globalThis.fetch = async () => new Response('not here', { status: 404 });
  try {
    const r = await worker.fetch(new Request('https://alpha.askakshay.com/c/NOPE.json'), env, ctx);
    assert.equal(r.status, 404);
    assert.match(r.headers.get('content-type'), /application\/json/);
    assert.deepEqual(await r.json(), { ok: false, error: 'unknown company' });
  } finally { globalThis.fetch = realFetch; }
});

test('pages that left Alpha on 30 Nov 2026 redirect permanently to the page or product that owns them now', async () => {
  const env = { ASSETS: { fetch: async () => new Response('asset') } };
  const go = async (p) => { const r = await worker.fetch(new Request(`https://alpha.askakshay.com${p}`), env, { waitUntil() {} }); return [r.status, r.headers.get('location')]; };
  assert.deepEqual(await go('/ipo/'), [301, 'https://alpha.askakshay.com/markets/']);
  assert.deepEqual(await go('/ipo'), [301, 'https://alpha.askakshay.com/markets/']);
  assert.deepEqual(await go('/engines/'), [301, 'https://tripwire.askakshay.com/']);
  assert.deepEqual(await go('/trades/'), [301, 'https://lockedfree.askakshay.com/']);
  assert.equal((await go('/markets/'))[0], 200, 'pages that stay are untouched');
});

test('equity quote cache isolates pre-open, active and closing-auction traffic', async () => {
  const { equityQuoteCache } = await import('../worker/quote-cache.js');
  const ms = (d, t) => Date.parse(d + 'T' + t + ':00+05:30');
  const d = '2026-12-07', previous = ms('2026-12-04', '15:29')/1000;
  const before = equityQuoteCache(ms(d,'09:14'), previous);
  assert.equal(before.edgeSeconds, 600);
  const opening = equityQuoteCache(ms(d,'09:15'), previous);
  assert.equal(opening.edgeSeconds, 10, 'old quotes do not lock the active cache for ten minutes');
  assert.equal(opening.browserSeconds, 0);
  assert.notEqual(opening.key,before.key);
  assert.equal(equityQuoteCache(ms(d,'13:02'),ms(d,'13:01')/1000).key,opening.key);
  const auction = equityQuoteCache(ms(d,'15:30'),ms(d,'15:29')/1000);
  assert.notEqual(auction.key,opening.key);
  assert.equal(auction.edgeSeconds,10);
  assert.equal(equityQuoteCache(ms('2026-12-25','09:15'),0).edgeSeconds,600);
});

test('a missing equity batch can recover without replacing a valid price or inventing a timestamp', async t => {
  const realNow = Date.now, realFetch = globalThis.fetch, realCache = globalThis.caches;
  t.after(() => {Date.now = realNow; globalThis.fetch = realFetch; globalThis.caches = realCache;});
  const now = Date.parse('2026-12-22T10:30:00+05:30'), sec = now/1000;
  Date.now = () => now;
  const keys = [];
  globalThis.caches = {default:{match: async () => undefined, put: async r => keys.push(r.url)}};
  const provider = {ASSETS:{fetch:async () => Response.json({rows:['A','B','C','D','E','F'].map(s=>[s])})}};
  globalThis.fetch = async url => {
    if (url.includes('/v7/')) return Response.json({spark:{result:[{symbol:'A.NS',response:[{meta:{regularMarketPrice:200,previousClose:190,regularMarketTime:sec-4}}]}]}});
    assert.equal(new URL(url).searchParams.get('symbols'),'B.NS,C.NS');
    return Response.json({'B.NS':{chartPreviousClose:121,timestamp:[sec-6,sec-1],close:[123,null]},'C.NS':{chartPreviousClose:2,timestamp:[sec+90],close:[45]}});
  };
  const req = new Request('https://alpha.askakshay.com/api/live?part=0');
  const r = await worker.fetch(req,provider,ctx);
  assert.match(r.headers.get('cache-control'), /max-age=0, s-maxage=10$/);
  assert.deepEqual((await r.json()).quotes, {A:[200,190,sec-4],B:[123,121,sec-6]});
  assert.equal(keys.length,1);
  globalThis.fetch = async () => new Response('',{status:503});
  const failed = await worker.fetch(req,provider,ctx);
  assert.equal(failed.headers.get('cache-control'),'no-store');
  assert.equal((await failed.json()).count,0);
  assert.equal(keys.length,1);
});
