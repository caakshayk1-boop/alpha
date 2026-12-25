import assert from 'node:assert/strict';
import { test } from 'node:test';
import { freshnessAgeDays, freshnessOf, statusWord } from '../src/freshness.mjs';

const now = new Date(Date.UTC(2026, 11, 3, 12, 0, 0)); // Thu 3 Dec 2026

test('a close from the latest session is fresh; a weekend-old close is still fresh', () => {
  assert.equal(freshnessOf('2026-12-03', { now }).state, 'fresh');
  assert.equal(freshnessOf('2026-12-02', { now }).state, 'fresh');
  assert.equal(freshnessOf('2026-11-30', { now }).state, 'fresh'); // Monday reading Friday's close: 3 days
  assert.equal(freshnessAgeDays('2026-12-02', now), 1);
});

test('the last finished session is fresh across a long weekend, and stale once a later one has closed', () => {
  assert.equal(freshnessOf('2026-12-24', { now: new Date('2026-12-28T06:00:00Z') }).state, 'fresh');
  assert.equal(freshnessOf('2026-12-24', { now: new Date('2026-12-29T06:00:00Z') }).state, 'stale');
});
test('four to seven days is stale; older is degraded', () => {
  assert.equal(freshnessOf('2026-11-29', { now }).state, 'stale');
  assert.equal(freshnessOf('2026-11-26', { now }).state, 'stale');
  assert.equal(freshnessOf('2026-11-25', { now }).state, 'degraded');
});

test('a missing or malformed date is degraded, never guessed', () => {
  assert.equal(freshnessOf(null, { now }).state, 'degraded');
  assert.equal(freshnessOf(undefined, { now }).state, 'degraded');
  assert.equal(freshnessOf('not a date', { now }).state, 'degraded');
  assert.equal(freshnessOf('2026-02-30', { now }).state, 'degraded');
  assert.equal(freshnessAgeDays(null, now), null);
});

test('live is only ever the state the caller asserts, and a future date is degraded', () => {
  assert.equal(freshnessOf('2026-11-01', { now, live: true }).state, 'live');
  assert.equal(freshnessOf('2026-12-25', { now }).state, 'degraded');
});

test('the footer status word is the pill state in one word, from the same date', () => {
  assert.deepEqual(statusWord('2026-12-03', { now }), { state: 'fresh', word: 'Current' });
  assert.deepEqual(statusWord('2026-11-29', { now }), { state: 'stale', word: 'Delayed' });
  assert.deepEqual(statusWord('2026-11-25', { now }), { state: 'degraded', word: 'Held' });
  assert.deepEqual(statusWord('2026-11-01', { now, live: true }), { state: 'live', word: 'Live' });
});

test('the footer status for an unpublished date is the designed unknown, never a guess', () => {
  assert.deepEqual(statusWord(null, { now }), { state: 'unknown', word: 'Unknown' });
  assert.deepEqual(statusWord('not a date', { now }), { state: 'unknown', word: 'Unknown' });
});

test('age is counted on the calendar the dates live on (Asia/Kolkata), not on UTC', () => {
  const early = new Date(Date.UTC(2026, 11, 7, 20, 30, 0)); // Tue 8 Dec 2026, 02:00 IST — still 7 Dec in UTC
  assert.equal(freshnessAgeDays('2026-12-04', early), 4);
  assert.equal(freshnessOf('2026-12-04', { now: early }).state, 'stale');
  const istEvening = new Date(Date.UTC(2026, 11, 7, 17, 0, 0)); // Mon 7 Dec 2026, 22:30 IST (8 Dec 01:00 in Kuala Lumpur)
  assert.equal(freshnessAgeDays('2026-12-04', istEvening), 3);
  assert.equal(freshnessOf('2026-12-04', { now: istEvening }).state, 'fresh');
});
