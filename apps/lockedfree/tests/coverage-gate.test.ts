// F4 (5 Dec 2026): the screens workflow has always promised that "a screen mostly not scorable" writes nothing and goes red
// (lockedfree_screens.yml header; BUILD-PLAN R2: screens refuse to publish if coverage < 70% of universe). The gate did not
// exist in the runner. These tests pin it: below 70% scorable is refused and named; at or above 70% runs normally.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { coverageGate, scorableShare, MIN_SCORABLE_SHARE, runAllFeed } from '../src/lib/feedscreens.ts';
import { feedAvailable, loadFeed } from '../src/lib/feed.ts';
import type { ScreenRun } from '../src/lib/screens.ts';

const run = (id: string, universe_n: number, notScorable: number): ScreenRun => ({
  screen_id: id, universe_n, passed: [], near_miss: [], refused: [], detail: {},
  not_scorable: Array.from({ length: notScorable }, (_, i) => `${id}-S${i}`),
});

test('coverage gate: a screen below 70% scorable is refused, named with its share', () => {
  const failures = coverageGate([run('piotroski', 100, 31)]); // 69% scorable
  assert.equal(failures.length, 1); assert.match(failures[0], /piotroski/); assert.match(failures[0], /69%/);
});
test('coverage gate: exactly 70% scorable passes — the plan refuses below 70, not at 70', () => {
  assert.equal(MIN_SCORABLE_SHARE, 0.7);
  assert.deepEqual(coverageGate([run('piotroski', 100, 30)]), []);
  assert.equal(scorableShare(run('piotroski', 100, 30)), 0.7);
});
test('coverage gate: healthy screens pass, and only the blind one is named', () => {
  const runs = [run('piotroski', 935, 61), run('magic-formula', 935, 0), run('quality-momentum', 935, 400), run('conservative-quality', 935, 156)];
  const failures = coverageGate(runs);
  assert.equal(failures.length, 1); assert.match(failures[0], /quality-momentum/);
});
test('coverage gate: a screen with no universe at all is blind, not a pass', () => {
  assert.equal(scorableShare(run('piotroski', 0, 0)), 0);
  assert.equal(coverageGate([run('piotroski', 0, 0)]).length, 1);
});
test('coverage gate: the current feed clears the gate on every screen', { skip: !feedAvailable() && 'feed not downloaded' }, () => {
  const runs = runAllFeed(loadFeed());
  assert.deepEqual(coverageGate(runs), []);
  for (const r of runs) assert.ok(scorableShare(r) >= MIN_SCORABLE_SHARE, `${r.screen_id} at ${(scorableShare(r) * 100).toFixed(1)}%`);
});
