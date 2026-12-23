/** The holiday list is written in four places (the paper books do not import each other). They must agree day for day, for every year any of them covers. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import CONFIG from '../configs/nse_holidays.json' with { type: 'json' };
import * as tripwire from '../apps/tripwire/src/calendar.ts';
import * as lockedfree from '../apps/lockedfree/src/lib/calendar.ts';
import { marketOpenNow } from '../worker/market.js';
import { marketOpenNow as tripwireOpen } from '../apps/tripwire/worker.js';
import { quoteClock } from '../sites/packages/ui/src/nse-quotes.mjs';

test('Alpha, Tripwire and Rulebook close on the same days', () => {
  const want = Object.values(CONFIG.weekday_holidays).flat();
  assert.deepEqual(CONFIG.weekday_holidays['2027'], ['2027-01-26', '2027-03-10', '2027-03-22', '2027-03-26', '2027-04-14', '2027-04-15', '2027-04-19', '2027-05-17', '2027-06-16', '2027-10-29'], 'NSE/CMTR/78111');
  assert.deepEqual(Object.keys(tripwire.HOLIDAYS), want); assert.deepEqual(lockedfree.HOLIDAYS, tripwire.HOLIDAYS); assert.equal(lockedfree.CAL.through, tripwire.CALENDAR.through);
  for (let t = Date.parse('2026-01-01T06:30:00Z'); t <= Date.parse('2027-12-31T06:30:00Z'); t += 86400000) {
    const d = new Date(t).toISOString().slice(0, 10), open = tripwire.isTradingDay(d);
    assert.deepEqual([lockedfree.isSession(d), marketOpenNow(t), tripwireOpen(t), quoteClock(t).phase !== 'closed'], [open, open, open, open], d);
  }
});
