import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import NEXT from '../configs/nse_holidays_2027.json' with { type: 'json' };
import { covered, isSpecialDay, isTradingDay, lastFinishedSession, lastSession, sessionsBetween } from '../worker/alpha-calendar.ts';
import { marketOpenNow } from '../worker/market.js';
import { quoteClock } from '../sites/packages/ui/src/nse-quotes.mjs';
import { dateLimit, familyPosition } from '../worker/positions.mjs';

const days = Object.keys(NEXT.weekday_holidays['2027']);
test('NSE/CMTR/78111: ten weekday holidays in 2027, and Alpha knows each one everywhere it asks', () => {
  assert.deepEqual(days, ['2027-01-26', '2027-03-10', '2027-03-22', '2027-03-26', '2027-04-14', '2027-04-15', '2027-04-19', '2027-05-17', '2027-06-16', '2027-10-29']);
  for (const d of days) {
    const noon = Date.parse(`${d}T06:30:00Z`), wd = new Date(noon).getUTCDay(); assert.ok(wd > 0 && wd < 6, `${d} is a weekday`);
    assert.equal(isTradingDay(d), false, d); assert.equal(marketOpenNow(noon), false, d); assert.equal(quoteClock(noon).phase, 'closed', d);
  }
  assert.equal(isTradingDay('2027-01-01'), true); assert.equal(marketOpenNow(Date.parse('2027-01-27T06:30:00Z')), true); assert.equal(isTradingDay('2026-12-25'), false, '2026 is untouched');
  assert.ok(covered('2027-12-31') && !covered('2028-01-03')); assert.ok(isSpecialDay('2027-10-29'), 'Muhurat trading'); assert.equal(lastFinishedSession(Date.parse('2027-01-26T14:00:00Z')), '2027-01-25');
});
const cal = { lastSession, sessionsBetween }, open = { state: 'open', entry: { day: '2026-12-15', px: 1 }, mark: { day: '2026-12-23', px: 1 }, lastDay: null, left: 13, of: 20 };
test('a time limit gets its date only when the calendar and the book count the same sessions', async () => {
  assert.equal(dateLimit(open, cal).lastDay, '2027-01-12'); assert.equal(dateLimit({ ...open, left: 12 }, cal).lastDay, null, 'the counts differ');
  assert.equal(dateLimit(open, null), open); assert.equal(dateLimit({ ...open, state: 'closed' }, cal).lastDay, null); assert.equal(dateLimit({ ...open, lastDay: '2027-01-05' }, cal).lastDay, '2027-01-05', "the book's own date stands");
  const get = async () => Response.json({ schema: 'paper-positions/1', bySym: { TCS: [open] } }), ask = new Request('https://a.test/api/position?s=TCS');
  assert.equal((await (await familyPosition(ask, null, { get, calendar: cal })).json()).positions[0].lastDay, '2027-01-12');
});
test('only Alpha loads 2027: the paper books and the shared package never import it', () => {
  const walk = (d) => readdirSync(d).flatMap((f) => { const p = `${d}/${f}`; return f === 'node_modules' || f === 'dist' ? [] : statSync(p).isDirectory() ? walk(p) : /\.(m?[jt]sx?|astro|cjs)$/.test(f) ? [p] : []; });
  const root = new URL('..', import.meta.url).pathname, books = ['apps', 'sites/tripwire', 'sites/rulebook', 'sites/packages'].flatMap((d) => walk(root + d));
  assert.ok(books.length > 200); assert.deepEqual(books.filter((p) => /alpha-calendar|nse_holidays_2027/.test(readFileSync(p, 'utf8'))), []);
  // Shared worker files the books bundle must stay clear of it too.
  for (const f of ['positions.mjs', 'price-history.mjs', 'market-ticker.mjs', 'market-ticker-fx.mjs', 'research-brief.mjs', 'listing-dates.mjs']) assert.doesNotMatch(readFileSync(`${root}worker/${f}`, 'utf8'), /import .*(alpha-calendar|nse_holidays_2027)/, f);
});
