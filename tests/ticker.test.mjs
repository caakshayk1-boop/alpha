import { test } from 'node:test';
import assert from 'node:assert/strict';
import { TICKER_SYMBOLS, parseTickerQuote, ticker } from '../worker/ticker.js';

const chart = (meta) => ({ chart: { result: [{ meta }] } });
const good = { regularMarketPrice: 25648.5, chartPreviousClose: 25680.25, regularMarketTime: 1796291989 };

test('the tape contract names exactly the seven shared instruments', () => {
  assert.deepEqual(TICKER_SYMBOLS, { NIFTY: '^NSEI', BANKNIFTY: '^NSEBANK', INDIAVIX: '^INDIAVIX', USDINR: 'USDINR=X', GOLD: 'GC=F', SILVER: 'SI=F', BRENT: 'BZ=F' });
});
test('a chart answer reduces to price, previous close and trade time', () => {
  assert.deepEqual(parseTickerQuote(chart(good)), { price: 25648.5, prevClose: 25680.25, ts: 1796291989 });
  assert.deepEqual(parseTickerQuote(chart({ regularMarketPrice: 92.971234, previousClose: 92.99, regularMarketTime: 1796291989 })), { price: 92.9712, prevClose: 92.99, ts: 1796291989 });
});
test('a chart answer without a usable price, previous close or time is no quote', () => {
  assert.equal(parseTickerQuote(chart({ ...good, regularMarketPrice: 0 })), null);
  assert.equal(parseTickerQuote(chart({ ...good, chartPreviousClose: null, previousClose: undefined })), null);
  assert.equal(parseTickerQuote(chart({ ...good, regularMarketTime: 0 })), null);
  assert.equal(parseTickerQuote(null), null);
  assert.equal(parseTickerQuote({ chart: { result: [] } }), null);
});

const withFetch = async (fn, run) => {
  const real = globalThis.fetch;
  globalThis.fetch = fn;
  try { return await run(); } finally { globalThis.fetch = real; }
};
const yahoo = (fail = []) => async (url) => {
  const sym = decodeURIComponent(new URL(url).pathname.split('/').pop());
  if (fail.includes(sym)) throw new Error('upstream down');
  return new Response(JSON.stringify(chart(good)), { status: 200, headers: { 'content-type': 'application/json' } });
};

test('the endpoint answers the contract shape and omits a symbol Yahoo cannot price', async () => {
  const res = await withFetch(yahoo(['SI=F']), () => ticker(new Request('https://alpha.askakshay.com/api/ticker'), null));
  assert.equal(res.status, 200);
  const body = await res.json();
  assert.equal(typeof body.fetched_at, 'string');
  assert.deepEqual(Object.keys(body.quotes).sort(), ['BANKNIFTY', 'BRENT', 'GOLD', 'INDIAVIX', 'NIFTY', 'USDINR']);
  assert.deepEqual(body.quotes.NIFTY, { price: 25648.5, prevClose: 25680.25, ts: 1796291989 });
  assert.equal(res.headers.get('access-control-allow-origin'), null);   // same-origin read: no CORS grant
});
test('only the two sibling sites receive a cross-origin grant', async () => {
  for (const origin of ['https://tripwire.askakshay.com', 'https://lockedfree.askakshay.com']) {
    const res = await withFetch(yahoo(), () => ticker(new Request('https://alpha.askakshay.com/api/ticker', { headers: { origin } }), null));
    assert.equal(res.headers.get('access-control-allow-origin'), origin);
    const pre = await ticker(new Request('https://alpha.askakshay.com/api/ticker', { method: 'OPTIONS', headers: { origin } }), null);
    assert.equal(pre.status, 204);
    assert.equal(pre.headers.get('access-control-allow-origin'), origin);
  }
  const other = await withFetch(yahoo(), () => ticker(new Request('https://alpha.askakshay.com/api/ticker', { headers: { origin: 'https://example.com' } }), null));
  assert.equal(other.headers.get('access-control-allow-origin'), null);
  const preOther = await ticker(new Request('https://alpha.askakshay.com/api/ticker', { method: 'OPTIONS', headers: { origin: 'https://example.com' } }), null);
  assert.equal(preOther.status, 403);
});
test('the endpoint is GET only', async () => {
  const res = await ticker(new Request('https://alpha.askakshay.com/api/ticker', { method: 'POST' }), null);
  assert.equal(res.status, 405);
});
