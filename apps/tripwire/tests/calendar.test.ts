import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { HOLIDAYS, SPECIAL, covered, isTradingDay, lastFinishedSession, marketOpenNow, marketActiveNow, sessionEndMin, nextSession, prevSession, sessionsBetween, closureToday, calendarNote, lastSession } from '../src/calendar.ts';
import { sessionNow } from '../src/market.ts';
import { sessionsBehind, freshness } from '../src/fresh.ts';
import { nseClockOpen } from '../src/stamp.ts';

const ist = (iso: string, h: number, m = 0) => Date.UTC(+iso.slice(0, 4), +iso.slice(5, 7) - 1, +iso.slice(8, 10), h, m) - 330 * 60000;   // an Indian wall time as a UTC instant

test('calendar: the published equity holidays are all weekdays, sixteen in 2026 and ten in 2027, and none is a Saturday or Sunday', () => {
  const days = Object.keys(HOLIDAYS); assert.equal(days.filter((d) => d < '2027').length, 16); assert.equal(days.length, 26);
  for (const d of days) { const wd = new Date(d + 'T00:00:00Z').getUTCDay(); assert.ok(wd >= 1 && wd <= 5, `${d} is a weekend day, which the circular lists as a weekday closure`); assert.ok(covered(d)); }
});
test('calendar: against the sessions the Nifty actually traded, every 2026 weekday gap is a listed holiday and no listed holiday traded', { skip: !existsSync(new URL('../research/results/lab_panel.json', import.meta.url)) }, () => {
  const dates: string[] = JSON.parse(readFileSync(new URL('../research/results/lab_panel.json', import.meta.url), 'utf8')).dates; const have = new Set(dates); const last = dates[dates.length - 1];
  for (let t = Date.UTC(2026, 0, 1); t <= Date.parse(last + 'T00:00:00Z'); t += 86400000) {
    const d = new Date(t).toISOString().slice(0, 10); const wd = new Date(t).getUTCDay(); if (wd === 0 || wd === 6) continue;
    assert.equal(isTradingDay(d), have.has(d), `${d}: the calendar says ${isTradingDay(d) ? 'a session' : 'shut'} and the Nifty ${have.has(d) ? 'traded' : 'did not'}`);
  }
});
test('calendar: neighbours skip weekends and holidays; sessions are counted without the shut days', () => {
  assert.equal(prevSession('2026-10-21'), '2026-10-19', 'Dussehra, Tuesday 20 Oct, is skipped'); assert.equal(nextSession('2026-10-19'), '2026-10-21');
  assert.equal(nextSession('2026-10-30'), '2026-11-02'); assert.equal(nextSession('2026-11-09'), '2026-11-11', 'Tuesday 10 Nov is a holiday');
  assert.equal(sessionsBetween('2026-10-19', '2026-10-21'), 1); assert.equal(sessionsBetween('2026-10-23', '2026-10-27'), 2, 'Fri to Tue: Monday and Tuesday');
  assert.equal(isTradingDay('2026-11-08'), false, 'the Muhurat Sunday is not an ordinary session'); assert.ok(SPECIAL['2026-11-08']);
});
test('calendar: 2027 (NSE/CMTR/78111): the year turns on an ordinary session, and holidays and Muhurat are not sessions', () => {
  assert.equal(nextSession('2026-12-31'), '2027-01-01'); assert.equal(nextSession('2027-01-25'), '2027-01-27', 'Republic Day'); assert.equal(nextSession('2027-04-13'), '2027-04-16', 'two holidays in a row');
  assert.equal(isTradingDay('2027-10-29'), false); assert.ok(SPECIAL['2027-10-29'], 'Muhurat trading on the Friday itself'); assert.equal(marketOpenNow(ist('2027-01-26', 11)), false);
  assert.equal(lastSession('2026-12-15', 20), '2027-01-12'); assert.equal(lastSession('2027-12-20', 20), null, 'past the published calendar');
});
test('calendar: the last finished session never lands on a shut day', () => {
  assert.equal(lastFinishedSession(ist('2026-10-21', 10, 0)), '2026-10-19', 'the morning after Dussehra, the last finished session is the Monday before it');
  assert.equal(lastFinishedSession(ist('2026-10-20', 18, 0)), '2026-10-19', 'on the holiday itself');
  assert.equal(lastFinishedSession(ist('2026-10-27', 15, 45)), '2026-10-26', 'before 16:00 the day has not been settled'); assert.equal(lastFinishedSession(ist('2026-10-27', 16, 5)), '2026-10-27');
  assert.equal(lastFinishedSession(ist('2026-10-25', 12, 0)), '2026-10-23', 'a Sunday');
});
test('freshness: a screen built on the last session before a holiday is current through the holiday, not "one session behind"', () => {
  assert.equal(sessionsBehind('2026-10-19', new Date(ist('2026-10-20', 20, 0))), 0); assert.equal(freshness('2026-10-19', new Date(ist('2026-10-20', 20, 0))).word, 'Current');
  assert.equal(sessionsBehind('2026-10-19', new Date(ist('2026-10-21', 18, 0))), 1, 'on the next trading evening it is one behind'); assert.equal(sessionsBehind('garbage'), null);
});
test('the header, the market-open test and the polling agree: shut on a holiday at 11:00 IST, open on an ordinary Tuesday', () => {
  const hol = ist('2026-10-20', 11, 0), ord = ist('2026-10-27', 11, 0);
  assert.equal(marketOpenNow(hol), false); assert.equal(nseClockOpen(hol), false); assert.equal(sessionNow(hol).phase, 'closed'); assert.equal(sessionNow(hol).label, 'NSE holiday'); assert.match(sessionNow(hol).detail, /Dussehra, opens tomorrow 9:15/);
  assert.equal(marketOpenNow(ord), true); assert.equal(nseClockOpen(ord), true); assert.equal(sessionNow(ord).phase, 'open');
  assert.equal(closureToday(hol), 'NSE holiday: Dussehra'); assert.equal(closureToday(ord), null);
});
test('a live print beats the calendar: if the exchange traded on a day the calendar lists, the page says open', () => assert.equal(sessionNow(ist('2026-10-20', 11, 0), true).phase, 'open'));
test('a year the calendar does not cover is not guessed: weekdays are sessions and the page is told the calendar ends', () => {
  assert.equal(covered('2028-01-26'), false); assert.equal(isTradingDay('2028-01-26'), true); assert.match(calendarNote(ist('2028-03-01', 10)) ?? '', /covers 2026 and 2027 only/); assert.equal(calendarNote(ist('2027-03-01', 10)), null); assert.equal(calendarNote(ist('2026-10-27', 10)), null);
});
test('the closing auction: from 7 Dec 2026 the session stays active to 15:40; before that date 15:30 was the end', () => {
  assert.equal(sessionEndMin('2026-12-04'), 15 * 60 + 30);
  assert.equal(sessionEndMin('2026-12-07'), 15 * 60 + 40);
  assert.equal(marketActiveNow(ist('2026-12-07', 15, 35)), true, 'the auction window on the first auction day');
  assert.equal(marketActiveNow(ist('2026-12-07', 15, 40)), false, 'the auction is over at 15:40');
  assert.equal(marketActiveNow(ist('2026-12-04', 15, 35)), false, 'no auction before 7 Dec: the session ended at 15:30');
  assert.equal(marketOpenNow(ist('2026-12-07', 15, 35)), false, 'the continuous session still ends at 15:30, even in the auction era');
  assert.equal(marketActiveNow(ist('2026-12-05', 11, 0)), false, 'a Saturday is never active');
  assert.equal(marketActiveNow(ist('2026-12-25', 11, 0)), false, 'a listed holiday is never active');
});
test('the session clock names the closing auction instead of calling the market closed', () => {
  const a = sessionNow(ist('2026-12-07', 15, 35)); assert.equal(a.phase, 'open'); assert.equal(a.label, 'Closing auction'); assert.match(a.detail, /ends in 0h 05m/);
  const b = sessionNow(ist('2026-12-04', 15, 35)); assert.equal(b.phase, 'closed'); assert.equal(b.label, 'Market closed');
  const c = sessionNow(ist('2026-12-07', 15, 45)); assert.equal(c.phase, 'closed'); assert.equal(c.label, 'Market closed');
});
