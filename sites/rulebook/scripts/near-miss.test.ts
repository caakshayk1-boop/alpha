import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { explainNearMiss } from '../src/lib/near-miss.ts';

const run = JSON.parse(readFileSync(new URL('../../../apps/lockedfree/ledger/runs/piotroski__2026-11-27.json', import.meta.url), 'utf8'));
const filed = (symbol: string) => run.near_miss.find((n: { symbol: string }) => n.symbol === symbol);

test('archived BHARTIHEXA and ENRIN closes were below their 200-day averages', () => {
  assert.deepEqual(explainNearMiss(filed('BHARTIHEXA')), {
    requirement: 'The close must be above the 200-day average',
    detail: 'Close ₹1,555.2 was below the 200-day average of ₹1,561.2.',
  });
  assert.deepEqual(explainNearMiss(filed('ENRIN')), {
    requirement: 'The close must be above the 200-day average',
    detail: 'Close ₹3,102.0 was below the 200-day average of ₹3,160.4.',
  });
});

test('binary-only tests display failure without making up source inputs', () => {
  assert.deepEqual(explainNearMiss(filed('APOLLOTYRE')), {
    requirement: 'Current ratio improved',
    detail: 'The feed reports this test failed. It does not provide the underlying figures.',
  });
});

test('separates a comparison pair from the recorded threshold', () => {
  assert.deepEqual(explainNearMiss({ failed_rule: 'Profit grew from a positive base',
    gap: '₹977 vs ₹825 cr vs profit ≥ 1.25× two years ago' }), {
    requirement: 'Profit grew from a positive base',
    detail: 'Recorded: ₹977 vs ₹825 cr. Required: profit ≥ 1.25× two years ago.',
  });
  assert.match(explainNearMiss({ failed_rule: 'Among the best 10 by eligible rank',
    gap: 'position 11 of 417 (feed rank 24) vs position ≤ 10' }).detail, /Recorded: position 11 of 417.*Required: position ≤ 10/);
});

test('rounded equality, contradictory inputs and missing detail do not imply a pass', () => {
  const failed_rule = 'Price is above its 200-day average';
  assert.match(explainNearMiss({ failed_rule, gap: '₹10.0 vs ₹10.0 vs close > 200-day' }).detail, /both round to ₹10.0/);
  assert.match(explainNearMiss({ failed_rule, gap: '₹10.1 vs ₹10.0 vs close > 200-day' }).detail, /result and displayed values disagree/);
  assert.match(explainNearMiss({ failed_rule }).detail, /does not give the figures/);
});
