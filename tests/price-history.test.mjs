import { test } from 'node:test';
import assert from 'node:assert/strict';
import { cleanRows, historySymbol, packHistory, priceHistory, sinceListing } from '../worker/price-history.mjs';
import { listedDay } from '../worker/listing-dates.mjs';
import { unpackHistory } from '../sites/packages/ui/src/power-chart.ts';

const rows = (...c) => c.map((x, i) => ({ day: 20000 + i, c: x }));
const DAY = 86400, T0 = 20000 * DAY + 3 * 3600 + 45 * 60;      // 09:15 in India
const yahoo = (days, extra = {}) => ({ meta: { gmtoffset: 19800 }, timestamp: days.map((_, i) => T0 + i * DAY), indicators: { quote: [{ open: days.map((d) => d[0]), high: days.map((d) => d[1]), low: days.map((d) => d[2]), close: days.map((d) => d[3]), volume: days.map((d) => d[4] ?? null) }] }, ...extra });

test('a price that jumps and jumps straight back is left out, never repaired', () => {
  const r = cleanRows(rows(100, 101, 440, 445, 102, 103));
  assert.deepEqual(r.rows.map((x) => x.c), [100, 101, 102, 103]); assert.equal(r.dropped, 2); assert.equal(r.from, null);
});
test('a real crash that does not reverse stays in', () => {
  const r = cleanRows(rows(36.8, 16.2, 21.3, 25.6, 24)); assert.equal(r.rows.length, 5); assert.equal(r.dropped, 0);
});
test('a jump on to another basis starts the history after it', () => {
  const r = cleanRows(rows(10, 10.2, 41, 41.5, 42)); assert.deepEqual(r.rows.map((x) => x.c), [41, 41.5, 42]); assert.equal(r.from, 20002);
});
test('only NSE shares and the named instruments are served', () => {
  assert.equal(historySymbol('M&M'), 'M&M.NS'); assert.equal(historySymbol('^NIFTY'), '^NSEI');
  for (const s of ['^constructor', '^GSPC', 'a/b', '', '../x', 'AAPL.US']) assert.equal(historySymbol(s), null, s);
});
test('packing keeps every price to the paisa, and an impossible day keeps its close only', () => {
  const days = [[100, 104.25, 99.5, 103.1, 123456], [103, 102, 101, 102.5, 5000], [102.5, 110, 102.5, 109.95, null]];
  const p = packHistory(yahoo(days), (T0 + 40 * DAY) * 1000), s = unpackHistory({ ok: true, ...p });
  assert.deepEqual(s.c, [103.1, 102.5, 109.95]); assert.deepEqual(s.o, [100, null, 102.5]); assert.deepEqual(s.h, [104.25, null, 110]); assert.deepEqual(s.l, [99.5, null, 102.5]);
  assert.deepEqual(s.v, [123000, 5000, null]); assert.equal(s.forming, false);
});
test("today's row is marked as still moving until the close is in", () => {
  const d = [[1, 2, 1, 2], [2, 3, 2, 3]].map((r) => r.map((x) => x * 100)), at = (h, m) => (20001 * DAY + h * 3600 + m * 60 - 19800) * 1000;
  assert.equal(packHistory(yahoo(d), at(11, 0)).forming, true); assert.equal(packHistory(yahoo(d), at(16, 0)).forming, false);
});
test('the route answers only when a span is asked for, and refuses what it does not serve', async () => {
  assert.equal(await priceHistory(new Request('https://x.test/api/chart?s=TCS')), null, 'the older shapes of the route are untouched');
  for (const q of ['s=TCS&span=10y', 's=..%2Fx&span=max', 'span=max']) assert.equal((await priceHistory(new Request(`https://x.test/api/chart?${q}`))).status, 400, q);
});
test('the route asks for daily rows by date, limits first, and says when the source is down', async () => {
  const real = globalThis.fetch; let asked = '';
  try {
    globalThis.fetch = async (u) => { asked = String(u); return Response.json({ chart: { result: [yahoo([[1, 2, 1, 2], [2, 3, 2, 3]])] } }); };
    const ok = await priceHistory(new Request('https://x.test/api/chart?s=tcs&span=max')); const j = await ok.json();
    assert.equal(ok.status, 200); assert.equal(j.sym, 'TCS'); assert.match(asked, /TCS\.NS\?period1=631152000&period2=\d+&interval=1d/); assert.match(j.source, /delayed and unofficial/);
    const no = await priceHistory(new Request('https://x.test/api/chart?s=TCS&span=max'), null, { limit: async () => new Response('', { status: 429 }) }); assert.equal(no.status, 429);
    globalThis.fetch = async () => new Response('', { status: 503 }); const down = await priceHistory(new Request('https://x.test/api/chart?s=TCS&span=2y')); assert.equal(down.status, 502); assert.equal(down.headers.get('cache-control'), 'no-store');
  } finally { globalThis.fetch = real; }
});

test('prices before the listing date stay when they were really traded, and go when the listing began something new', () => {
  const rows = (c, v = 10) => c.map((x, i) => ({ day: 100 + i, c: x, v })), days = (r) => r.map((x) => x.day);
  assert.equal(sinceListing(rows([10, 10.5, 11, 11.2]), 102).length, 4, 'traded on NSE before it was formally listed');
  assert.deepEqual(days(sinceListing(rows([10, 10.5, 6, 6.1]), 102)), [102, 103], 'a demerged company starts at its own listing');
  assert.equal(sinceListing(rows([10, 10.5, 12.7, 12.8]), 102).length, 4, 'a fifth up on the day is no proof of a new company');
  assert.deepEqual(days(sinceListing([...rows([10, 11]), { day: 102, c: 11, v: 0 }, { day: 103, c: 11, v: 0 }, { day: 104, c: 13, v: 5 }], 104)), [100, 101, 104], 'a suspension is not drawn as a flat price');
  assert.deepEqual(days(sinceListing([...rows([10, 10], 0), ...rows([10, 11, 12]).map((x) => ({ ...x, day: x.day + 2 }))], 103)), [102, 103, 104], 'days on which nothing traded are not history');
  assert.deepEqual(days(sinceListing([...rows([10, 11]), { day: 102, c: 11.5, v: 900 }, { day: 103, c: 11.6, v: 800 }], 102)), [102, 103], 'thin rows before a first listing are another security');
  const all = rows([10, 6]); assert.equal(sinceListing(all, null), all); assert.equal(sinceListing(all, 90), all); assert.equal(sinceListing(all, 500), all, 'a date past every price changes nothing');
});
test('listing dates come from NSE\'s list', () => {
  const iso = (s) => new Date(listedDay(s) * 864e5).toISOString().slice(0, 10); assert.equal(iso('TCS'), '2004-08-25'); assert.equal(iso('BAJAJ-AUTO'), '2008-05-26'); assert.equal(listedDay('NOT-A-SHARE'), null);
});
test("the source's first day travels with two years of prices, and only when it is a real, earlier day", () => {
  const days = [[10, 11, 9, 10], [10, 11, 9, 10], [10, 11, 9, 10]], at = (firstTradeDate) => packHistory({ ...yahoo(days), meta: { gmtoffset: 19800, firstTradeDate } }, T0 * 1000 + 9 * 864e5).first;
  const d0 = Math.floor((T0 + 19800) / DAY); assert.equal(at(T0 - 900 * DAY), d0 - 900); assert.equal(at(T0), d0);
  for (const bad of [undefined, null, NaN, 0, T0 + 5 * DAY]) assert.equal(at(bad), undefined, String(bad));
});
