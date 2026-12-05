import assert from 'node:assert/strict';
import { test } from 'node:test';
import { badgeOf, BADGE_KINDS } from '../src/freshness-badge.mjs';

// All `now` values are UTC constructions of an IST wall-clock moment (IST = UTC+5:30).
// December 2026: Tue 1, Wed 2, Thu 3, Fri 4, Sat 5; Fri 25 is the Christmas holiday.
const ist = (day, h, m = 0) => new Date(Date.UTC(2026, 11, day, h - 5, m - 30));

test('the five kinds are the contract', () => {
  assert.deepEqual([...BADGE_KINDS], ['live', 'last-trade', 'previous-close', 'stale', 'unavailable']);
});

test('live: in-session, market active, dated today, and only when the caller asserts it', () => {
  const now = ist(2, 10, 30); // Wed 2 Dec 2026, 10:30 IST — continuous session
  const b = badgeOf({ at: '2026-12-02T10:20:00+05:30', live: true }, now);
  assert.equal(b.kind, 'live');
  assert.match(b.text, /^Live · .*10:20 IST$/);
  // The same figure without the caller's assertion is the session's last trade, never "live".
  assert.equal(badgeOf({ at: '2026-12-02T10:20:00+05:30' }, now).kind, 'last-trade');
});

test('session open: a live surface still showing yesterday is showing the previous close', () => {
  const now = ist(3, 10, 0); // Thu 3 Dec, session under way
  assert.equal(badgeOf({ at: '2026-12-02T15:29:00+05:30', live: true }, now).kind, 'previous-close');
  assert.equal(badgeOf({ at: '2026-12-02' }, now).kind, 'previous-close');
});

test('after the close and in the settle window, today is the last trade', () => {
  const at = '2026-12-02T15:29:00+05:30';
  assert.equal(badgeOf({ at }, ist(2, 19, 0)).kind, 'last-trade'); // evening
  assert.equal(badgeOf({ at }, ist(2, 15, 45)).kind, 'last-trade'); // 15:45 — close printed, settle running
});

test('before the open, yesterday\u2019s close is the last trade — nothing newer exists', () => {
  assert.equal(badgeOf({ at: '2026-12-01' }, ist(2, 8, 0)).kind, 'last-trade');
});

test('weekend: Friday is the last trade, Thursday the previous close, older is stale', () => {
  const now = ist(5, 12, 0); // Sat 5 Dec 2026
  assert.equal(badgeOf({ at: '2026-12-04' }, now).kind, 'last-trade');
  assert.equal(badgeOf({ at: '2026-12-03' }, now).kind, 'previous-close');
  const stale = badgeOf({ at: '2026-11-30' }, now);
  assert.equal(stale.kind, 'stale');
  assert.equal(stale.text, 'Stale · 30 Nov 2026');
});

test('holiday: the session before a holiday is the last trade on the holiday itself', () => {
  const now = ist(25, 12, 0); // Fri 25 Dec 2026 — Christmas, NSE shut
  assert.equal(badgeOf({ at: '2026-12-24' }, now).kind, 'last-trade');
  assert.equal(badgeOf({ at: '2026-12-23' }, now).kind, 'previous-close');
});

test('delayed feed: an expected update that has not landed by its deadline is stale', () => {
  const now = ist(3, 10, 0); // Thu 3 Dec, 10:00 IST
  const b = badgeOf({ at: '2026-12-02', expectedBy: '2026-12-03T09:30:00+05:30' }, now);
  assert.equal(b.kind, 'stale');
  assert.match(b.reason, /expected update/);
  // A figure that arrived after the deadline is judged on its session position, not the deadline.
  assert.equal(badgeOf({ at: '2026-12-03T09:45:00+05:30', expectedBy: '2026-12-03T09:30:00+05:30' }, now).kind, 'last-trade');
});

test('missing, malformed and future dates are unavailable — never guessed', () => {
  const now = ist(2, 10, 30);
  for (const at of [null, undefined, '', 'not a date', '2026-02-30']) {
    assert.equal(badgeOf({ at }, now).kind, 'unavailable', String(at));
  }
  assert.equal(badgeOf({ at: '2027-01-04' }, now).kind, 'unavailable');
  assert.equal(badgeOf({}, now).text, 'Unavailable');
});
