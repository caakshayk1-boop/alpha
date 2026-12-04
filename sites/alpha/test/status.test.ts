import assert from 'node:assert/strict';
import test from 'node:test';
import { dataStatus, statusCounts } from '../src/lib/status.ts';
test('8 LIVE and 2 FRESH are healthy, not the warning count', () => {
  const rows = [...Array(8).fill('LIVE'), 'FRESH', 'FRESH', 'DEGRADED', 'STALE'].map(status => ({status}));
  assert.deepEqual(statusCounts(rows), {total: 12, healthy: 10, unknown: 0, issues: 2});
});
test('labels match whole words, are case-insensitive, and do not hide unknowns', () => {
  assert.equal(dataStatus('not healthy'), 'unknown');
  assert.equal(dataStatus('  Healthy  '), 'healthy');
  assert.deepEqual(statusCounts([{status: 'UNHEALTHY'}, {}, {status: 'unexpected'}]), {total: 3, healthy: 0, unknown: 2, issues: 1});
  assert.deepEqual(statusCounts([]), {total: 0, healthy: 0, unknown: 0, issues: 0});
});

import { stateWord, datasetName } from '../src/lib/status.ts';
test('a delayed feed is never called live; healthy dated data is Current (A11)', () => {
  assert.equal(stateWord('Markets', 'LIVE'), 'Delayed');
  assert.equal(stateWord('Markets', 'FRESH'), 'Delayed');
  assert.equal(stateWord('Daily Brief', 'LIVE'), 'Current');
  assert.equal(stateWord('Podcasts', 'FRESH'), 'Current');
  assert.equal(stateWord('Stock screen', 'DEGRADED'), 'Degraded');
  assert.equal(stateWord('Careers feed', 'STALE'), 'Stale');
  assert.equal(stateWord('Daily Brief', 'DOWN'), 'Down');
  assert.equal(stateWord('Daily Brief', undefined), 'Not reported');
  assert.equal(stateWord('Daily Brief', 'unexpected'), 'Not reported');
  assert.equal(datasetName('Markets'), 'Delayed quotes');
  assert.equal(datasetName('Stock screen'), 'Stock screen');
});
