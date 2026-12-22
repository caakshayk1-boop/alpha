import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as hub from '../worker/market.js';
import * as tw from '../apps/tripwire/worker.js';

// The hub's market module is a verbatim port of Tripwire's price code; these fixtures run both copies and fail if they ever drift apart.
const now = Date.parse('2026-11-19T06:30:00Z'), sec = Math.floor(now / 1000);
const spark = { timestamp: [sec - 900, sec - 600, sec - 300], close: [100, 101.456, 102.449], chartPreviousClose: 99.5 };
const intra = { timestamp: [sec - 600, sec - 300], indicators: { quote: [{ close: [100.126, 101.004] }] }, meta: { regularMarketPrice: 101.0049, regularMarketTime: sec - 120, chartPreviousClose: 99.5 } };
const days = Array.from({ length: 45 }, (_, i) => 1700000000 + i * 86400);
const hist = { timestamp: days, indicators: { quote: [{ close: days.map((_, i) => 100 + i * 0.37), open: days.map((_, i) => 99 + i * 0.3), high: days.map((_, i) => 101 + i * 0.4), low: days.map((_, i) => 98 + i * 0.3), volume: days.map((_, i) => 1000 + i) }] } };
const nifty = { timestamp: days, indicators: { quote: [{ close: days.map((_, i) => 24000 + i * 5) }] } };

test('parseSpark, parseIntraday and parseChart give the same answers as Tripwire', () => {
  assert.deepEqual(hub.parseSpark(spark, now), tw.parseSpark(spark, now));
  assert.equal(hub.parseSpark(spark, now).live, true);
  assert.deepEqual(hub.parseIntraday(intra, now), tw.parseIntraday(intra, now));
  assert.deepEqual(hub.parseChart(hist, nifty), tw.parseChart(hist, nifty));
  assert.deepEqual(hub.parseChart({ timestamp: days.slice(0, 5), indicators: { quote: [{ close: [1, 2, 3, 4, 5] }] } }, null), tw.parseChart({ timestamp: days.slice(0, 5), indicators: { quote: [{ close: [1, 2, 3, 4, 5] }] } }, null));
  assert.equal(hub.parseSpark({ timestamp: [1], close: [null] }, now), tw.parseSpark({ timestamp: [1], close: [null] }, now));
});
test('symbol lists, macro names and market hours agree', () => {
  for (const [raw, max, min] of [['tcs,infy', 30, 1], ['B,A,a', 30, 1], ['', 30, 0], ['', 30, 1], ['TCS,<x>', 30, 1], ['A,B,C', 2, 1], ['X'.repeat(21), 30, 1]]) assert.deepEqual(hub.normSymbols(raw, max, min), tw.normSymbols(raw, max, min), JSON.stringify(raw));
  assert.deepEqual(hub.MACRO, tw.MACRO);
  for (const t of [now, now + 6 * 3600e3, Date.parse('2026-11-21T06:30:00Z')]) assert.equal(hub.marketOpenNow(t), tw.marketOpenNow(t));
});
test('the hub routes: other paths pass through, POST is refused, a bad symbol list is a 400 with no upstream call', async () => {
  const req = (path, method = 'GET') => [new Request('https://alpha.test' + path, { method }), new URL('https://alpha.test' + path)];
  assert.equal(await hub.marketRoute(...req('/v1/other'), {}), null);
  assert.equal((await hub.marketRoute(...req('/v1/market/tick?s=A', 'POST'), {})).status, 405);
  const bad = await hub.marketRoute(...req('/v1/market/tick?s=%3Cx%3E'), {}); assert.equal(bad.status, 400);
  const badChart = await hub.marketRoute(...req('/v1/market/chart?s=%3Cx%3E'), {}); assert.equal(badChart.status, 400);
});

test('market hours follow the NSE calendar in both copies: a weekday holiday is closed (configs/nse_holidays.json)', () => {
  const holiday = Date.parse('2026-11-24T06:00:00Z'), ordinary = Date.parse('2026-11-25T06:00:00Z');   // 11:30 IST; 24 Nov 2026 was an exchange holiday
  for (const m of [hub, tw]) { assert.equal(m.marketOpenNow(holiday), false); assert.equal(m.marketOpenNow(ordinary), true); }
});

test('market hours include the closing auction from 7 Dec 2026, in both copies', () => {
  const auction = Date.parse('2026-12-07T10:05:00Z'), after = Date.parse('2026-12-07T10:11:00Z'), beforeEra = Date.parse('2026-12-04T10:05:00Z');   // 15:35, 15:41 and 15:35 IST
  for (const m of [hub, tw]) { assert.equal(m.marketOpenNow(auction), true, '15:35 IST on the first auction day'); assert.equal(m.marketOpenNow(after), false, 'the auction has ended by 15:41'); assert.equal(m.marketOpenNow(beforeEra), false, 'no auction before 7 Dec'); }
});

test('compact polling gets one-minute data without shipping every company chart', async t => {
  const real = globalThis.fetch;
  const intervals = [];
  t.after(() => { globalThis.fetch = real; });
  globalThis.fetch = async input => {
    const url = new URL(input);
    intervals.push(url.searchParams.get('interval'));
    const stamp = Math.floor(Date.now()/1000)-1;
    return Response.json(Object.fromEntries(url.searchParams.get('symbols').split(',').map(sym => [sym,
      {timestamp:[stamp-60,stamp],close:[102,103],chartPreviousClose:99}])));
  };
  for (const compact of [true, false]) {
    const url = new URL('https://alpha.test/v1/market/tick?s=TCS&i=1' + (compact ? '&compact=1' : ''));
    const res = await hub.marketRoute(new Request(url), url, {});
    const body = await res.json();
    assert.equal(body.quotes.TCS.px,103);
    assert.equal(body.quotes.TCS.prev,99);
    assert.ok(Number.isFinite(body.quotes.TCS.pt));
    assert.equal('t' in body.quotes.TCS,!compact);
    assert.deepEqual(body.pulse.NIFTY.c,[102,103]);
  }
  assert.deepEqual(intervals,['1m','1m']);
});
