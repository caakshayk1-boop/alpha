import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readFileSync } from 'node:fs';
import { rsiAt } from '../src/chart-series.ts';
import { autoUnit, barRsi, barsOf, dayNo, factsOf, hourSet, listingWords, offered, offeredSteps, pickRows, rangeStart, renderStatic, signedPct, startsHigh, ticksOf, unpackHistory, withLive } from '../src/power-chart.ts';

const day = (iso) => Date.parse(`${iso}T10:00:00Z`) / 1000;
const span = (from, n, f = (i) => 100 + i) => ({ t: Array.from({ length: n }, (_, i) => day(from) + i * 86400), c: Array.from({ length: n }, (_, i) => f(i)) });

test('candles come from published opens, highs and lows, never from closes', () => {
  const s = { ...span('2026-01-05', 3), o: [99, null, 101], h: [103, null, 104], l: [98, null, 100], v: [10, 5, null] };
  assert.deepEqual(barsOf(s, 'week'), [{ i0: 0, i1: 2, o: 99, h: 104, l: 98, c: 102, v: 15 }]);
  const none = barsOf({ ...span('2026-01-05', 5) }, 'week')[0]; assert.equal(none.o, null); assert.equal(none.h, null);
  assert.equal(barsOf(s, 'day')[1].o, null, 'a day with only a close has no candle');
});
test('weeks start on Monday, and months, quarters and years on the calendar', () => {
  const s = span('2025-12-29', 100);
  assert.equal(barsOf(s, 'week').length, 15); assert.equal(barsOf(s, 'month').length, 5); assert.equal(barsOf(s, 'quarter').length, 3); assert.equal(barsOf(s, 'year').length, 2);
});
test('the candle size follows the room there is', () => {
  assert.equal(autoUnit(20, 340, 7), 'day'); assert.equal(autoUnit(1240, 340, 7), 'quarter'); assert.equal(autoUnit(7600, 340, 7), 'year');
});
test('a range starts at the last close on or before that date, and Max at the first', () => {
  const s = span('2024-01-01', 800); const at = (r) => new Date((s.t[rangeStart(s, r)] + 19800) * 1000).toISOString().slice(0, 10);
  assert.equal(at('1M'), '2026-02-10'); assert.equal(at('1Y'), '2025-03-10'); assert.equal(at('MAX'), '2024-01-01'); assert.equal(at('5Y'), '2024-01-01');
  const gap = { t: [day('2025-01-01'), day('2025-02-20'), day('2025-03-31')], c: [1, 2, 3] }; assert.equal(rangeStart(gap, '1M'), 1, '31 March back a month is 28 February');
});
test('thinning a long line keeps its ends, its high and its low', () => {
  const c = Array.from({ length: 7000 }, (_, i) => Math.sin(i / 90) * 50 + 100); c[3210] = 900; c[4321] = 1; const r = pickRows(c, 0, 6999, 300);
  for (const i of [0, 3210, 4321, 6999]) assert.ok(r.includes(i), String(i)); assert.ok(r.length <= 304); assert.deepEqual(r, [...r].sort((a, b) => a - b));
});
test('the plain facts are the arithmetic they say they are', () => {
  const s = { t: [0, 1, 2, 3].map((y) => day('2020-01-01') + y * 31556952), c: [100, 200, 100, 200] }; const f = factsOf(s, 0, 3, 100);
  assert.equal(f.change, 100); assert.equal(f.fall, -50); assert.equal(f.belowHigh, 0); assert.ok(Math.abs(f.perYear - 25.992) < 0.01); assert.equal(f.typical, null, 'too few days to call a typical one');
});
test('the latest trade moves today and nothing else', () => {
  const s = { ...span('2026-01-05', 3), o: [1, 1, 1], h: [101, 102, 103], l: [99, 100, 101], v: [1, 1, 1], forming: true }, t = s.t[2];
  const up = withLive(s, 'short', { px: 109, t }); assert.equal(up.c[2], 109); assert.equal(up.h[2], 109); assert.equal(up.l[2], 101); assert.equal(s.c[2], 102, 'the loaded history is not changed');
  assert.equal(withLive({ ...s, forming: false }, 'short', { px: 109, t }).c[2], 102, 'a published close stands');
  const next = withLive(s, 'short', { px: 110, t: t + 86400 }); assert.equal(next.c.length, 4); assert.equal(next.o[3], null, 'a new day has a close and no invented candle');
  assert.equal(withLive(s, 'short', { px: 110, t: t - 86400 }), s); assert.equal(withLive(s, 'short', { px: 110, t: t + 30 * 86400 }), s); assert.equal(withLive(s, 'short', { px: 0, t }), s);
  const line = { t: [t, t + 60], c: [5, 6], prev: 4 }; assert.deepEqual(withLive(line, 'day', { px: 7, t: t + 120 }).c, [5, 6, 7]); assert.equal(withLive(line, 'day', { px: 7, t: t + 86400 }), line);
});
test('a packed history that is not one is refused', () => {
  for (const x of [null, {}, { ok: false }, { ok: true, k: 100, d: [1], c: [1] }, { ok: true, k: 100, d: [1, 1], c: [1] }]) assert.equal(unpackHistory(x), null);
  assert.equal(dayNo(day('2026-01-05')), 20458); assert.equal(hourSet({}), null);
});
test('the listing date is told apart from the first price', () => {
  const s = span('2016-10-05', 5), l = dayNo(s.t[0]); assert.equal(listingWords({ ...s, listed: l }), 'listed on NSE 5 Oct 2016');
  assert.match(listingWords({ ...s, listed: l - 400 }), /but the source has no prices before 5 Oct 2016$/); assert.match(listingWords({ ...s, listed: l + 200 }), /it traded there before that$/); assert.equal(listingWords(s), '');
});
test('axis marks are round, and a wide price range is marked in equal percentages', () => {
  assert.deepEqual(ticksOf(98, 121, 4, false), [100, 110, 120]); assert.deepEqual(ticksOf(9, 1100, 5, true), [10, 20, 50, 100, 200, 500, 1000]); assert.equal(signedPct(-0.001), '0.00%');
});
test('the printed chart rests on a line with nothing switched on, and names itself', () => {
  const html = renderStatic({ name: 'A<b>', range: 'MAX', data: { full: { ...span('2024-01-01', 700), o: span('2024-01-01', 700).c } }, levels: [{ value: 120, label: 'Stop', tone: 'stop' }] });
  assert.match(html, /aria-pressed="true"[^>]*>[^]*?Line/); assert.doesNotMatch(html, /A<b>/); assert.doesNotMatch(html, /style="/, 'the sites\' security policy forbids inline styles'); assert.doesNotMatch(html, />Stop/, 'levels are off unless the surface names them');
  assert.match(renderStatic({ name: 'X', range: 'MAX', data: {} }), /pc-plot/, 'with no data yet it still holds its place');
});
test('a period that would draw the same picture as Max has no button', () => {
  const six = ['1D', '1M', '6M', '1Y', '5Y', 'MAX'], of = (from, n, set = 'full') => offered(six, { [set]: span(from, n) });
  assert.deepEqual(of('2026-10-28', 57), ['1D', '1W', '1M', 'MAX'], 'Jio Platforms, eight weeks after it listed'); assert.deepEqual(of('2026-10-28', 57, 'short'), ['1D', '1W', '1M', 'MAX'], 'two years were asked for and eight weeks came: that is all there is');
  assert.deepEqual(of('2026-10-28', 5), ['1D', 'MAX']); assert.deepEqual(of('2026-08-01', 130), ['1D', '1W', '1M', '3M', 'MAX']); assert.deepEqual(of('2026-01-01', 240), ['1D', '1M', '6M', 'MAX']);
  assert.deepEqual(of('2024-01-01', 1000), ['1D', '1M', '6M', '1Y', 'MAX']); assert.deepEqual(of('2015-01-01', 4000), six);
  const two = span('2024-12-20', 730), first = dayNo(two.t[0]) - 300; assert.deepEqual(offered(six, { short: two }), six, 'not known yet: every period stands');
  assert.deepEqual(offered(six, { short: { ...two, first } }), ['1D', '1M', '6M', '1Y', 'MAX']); assert.deepEqual(offered(six, { short: { ...two, first: first - 3000 } }), six);
  assert.deepEqual(offered(six, undefined), six); assert.deepEqual(offered(['1Y'], { full: span('2026-10-28', 9) }), ['1Y'], 'without Max there is nothing to fall back on');
});
test('a young share says since which day, and a sheet does not repeat the price above it', () => {
  const data = { full: span('2026-10-28', 57, (i) => 1417.5 - i) }, sheet = renderStatic({ name: 'JPL', size: 'sheet', range: 'MAX', data }), page = renderStatic({ name: 'JPL', range: 'MAX', data });
  assert.match(sheet, /since 28 Oct 2026/); assert.match(sheet, /₹1,417\.50 to ₹1,361\.50 · close of 23 Dec 2026/); assert.doesNotMatch(sheet, /pc-now[^>]*><b>/); assert.match(page, /pc-now"><b>₹1,361\.50/);
  assert.match(sheet, /data-pc-range="1Y" hidden/); assert.doesNotMatch(sheet, /data-pc-range="1M" hidden/);
  assert.match(renderStatic({ name: 'X', range: 'MAX', data: { full: span('2015-01-01', 4000) } }), /since 2015</);
  assert.equal(startsHigh(span('2026-01-01', 100, (i) => 200 - i), 0.4), true); assert.equal(startsHigh(span('2026-01-01', 100), 0.4), false);
});
test('daily, weekly and monthly are offered while they have six points to draw', () => {
  assert.deepEqual(offeredSteps({ full: span('2015-01-01', 4000) }), ['day', 'week', 'month']); assert.deepEqual(offeredSteps(undefined), ['day', 'week', 'month'], 'not known yet');
  assert.deepEqual(offeredSteps({ short: span('2026-10-28', 39) }), ['day', 'week'], 'Jio Platforms, 39 sessions old'); assert.deepEqual(offeredSteps({ full: span('2026-12-10', 9) }), ['day']);
});
test('RSI follows the interval: a weekly chart reads weekly closes', () => {
  const s = span('2020-01-01', 900, (i) => 100 + Math.sin(i / 11) * 20 + i / 30), weeks = barsOf(s, 'week');
  assert.equal(barRsi(s, 'week').length, weeks.length); assert.deepEqual(barRsi(s, 'week'), rsiAt(weeks.map((x) => x.c))); assert.deepEqual(barRsi(s, 'day'), rsiAt(s.c));
  assert.equal(barRsi(s, 'week')[13], null); assert.notEqual(barRsi(s, 'week')[14], null, 'the first reading needs fifteen weeks'); assert.notEqual(barRsi(s, 'week').at(-1), barRsi(s, 'day').at(-1));
});
test('RSI is off until its button is pressed, whatever was kept before', () => {
  const html = renderStatic({ name: 'X', range: '1Y', data: { full: span('2015-01-01', 4000) } });
  assert.match(html, /data-pc-rsi aria-pressed="false">RSI</); assert.doesNotMatch(html, /class="pc-rsi"|RSI \(14\)/); assert.match(html, /data-pc-step="day" aria-pressed="true">Daily/); assert.match(html, /data-pc-step="month" aria-pressed="false">Monthly/);
  const source = readFileSync(new URL('../src/power-chart.ts', import.meta.url), 'utf8'); assert.match(source, /parseLayerPrefs\(read\(o\.layersKey\), \[(?![^\]]*'rsi')/, 'a choice kept from an earlier visit is not read');
  assert.doesNotMatch(renderStatic({ name: 'Curve', unit: 'value', data: { full: span('2025-01-01', 50) } }), /data-pc-step|data-pc-rsi/, 'a running total has neither');
});
