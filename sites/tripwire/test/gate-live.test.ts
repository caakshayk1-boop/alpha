/* The live gate seam (5 Dec 2026): the site's gate surfaces are rendered at build time from the committed
 * Swing feed, and the browser refreshes them from /api/gate when the feed has moved a generation on.
 * These tests pin the two decisions that refresh is allowed to make: what counts as a gate feed, and
 * when the live feed may replace the build's — only when its gate is dated later. Never a blend. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseGateFeed, pickGateFeed } from '../src/lib/gate-live.ts';

const feed = (date: string, passed = 3) => ({
  gate: {
    date, on: false, passed,
    checks: [
      { rule: 'Nifty above its 200-day average', ok: false, value: 'Nifty 25,614 · 200-day 24,005' },
      { rule: 'Nifty above its 50-day average', ok: true, value: 'Nifty 25,614 · 50-day 23,868' },
      { rule: 'At least 50% of stocks above their own 50-day average', ok: true, value: '51% above' },
      { rule: 'India VIX at or below 20', ok: true, value: 'VIX 15.4' },
    ],
  },
  gate_history: [{ d: '2026-12-02', on: false }, { d: date, on: false }],
  data_through: date,
  generated: `${date}T18:34:58Z`,
});

test('parseGateFeed accepts the published shape and keeps every published field', () => {
  const f = parseGateFeed(feed('2026-12-03'));
  assert.ok(f);
  assert.equal(f.gate.date, '2026-12-03');
  assert.equal(f.gate.on, false);
  assert.equal(f.gate.passed, 3);
  assert.equal(f.gate.checks.length, 4);
  assert.equal(f.gate.checks[0].value, 'Nifty 25,614 · 200-day 24,005');
  assert.equal(f.data_through, '2026-12-03');
  assert.equal(f.generated, '2026-12-03T18:34:58Z');
  assert.equal(f.gate_history.length, 2);
});

test('parseGateFeed refuses anything that is not a gate feed', () => {
  assert.equal(parseGateFeed(null), null);
  assert.equal(parseGateFeed('gate'), null);
  assert.equal(parseGateFeed({}), null);
  assert.equal(parseGateFeed({ gate: { on: false } }), null, 'no date, no gate');
  assert.equal(parseGateFeed({ gate: { date: '3 Dec 2026', on: false, checks: [] } }), null, 'the date must be an ISO day');
  assert.equal(parseGateFeed({ gate: { date: '2026-12-03', on: 'off', checks: [] } }), null, 'on must be a boolean');
  assert.equal(parseGateFeed({ gate: { date: '2026-12-03', on: false, checks: [{ rule: 7, ok: true }] } }), null, 'a check without its rule is not a check');
});

test('parseGateFeed counts the checks when the feed omits its own passed figure', () => {
  const raw = feed('2026-12-03') as { gate: Record<string, unknown> };
  delete raw.gate.passed;
  assert.equal(parseGateFeed(raw)?.gate.passed, 3);
});

test('pickGateFeed takes the live feed only when its gate is dated later than the build’s', () => {
  const build = parseGateFeed(feed('2026-12-02', 2));
  const newer = parseGateFeed(feed('2026-12-03', 3));
  const same = parseGateFeed(feed('2026-12-02', 2));
  const older = parseGateFeed(feed('2026-12-01', 4));
  assert.equal(pickGateFeed(build, newer)?.gate.date, '2026-12-03');
  assert.equal(pickGateFeed(build, same), build, 'the same generation is the build’s own render');
  assert.equal(pickGateFeed(build, older), build, 'an older live answer never replaces a newer build');
  assert.equal(pickGateFeed(build, null), build, 'no live answer, no change');
  assert.equal(pickGateFeed(build, { gate: { date: '2026-12-09' } }), build, 'an unreadable live answer, no change');
});

test('pickGateFeed lets a valid live feed stand when the build published no gate', () => {
  const live = parseGateFeed(feed('2026-12-03'));
  assert.equal(pickGateFeed(null, live)?.gate.date, '2026-12-03');
  assert.equal(pickGateFeed(null, null), null);
});
