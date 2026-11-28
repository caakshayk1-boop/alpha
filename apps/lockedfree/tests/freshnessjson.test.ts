// /data/freshness.json and /status/ come from one function (28 Nov 2026), so the hub's family tile and the status page cannot disagree.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const src = (p: string) => readFileSync(new URL(`../src/${p}`, import.meta.url), 'utf8');

test('the status page and the freshness file both read statusRows(), and nothing else builds their rows', () => {
  assert.match(src('pages/status.astro'), /const rows = statusRows\(\);/);
  assert.match(src('pages/data/freshness.json.ts'), /statusRows\(\)\.map\(\(r\) => \(\{ id: r\.id, label: r\.name, asOf: r\.asOf, cadence: r\.cadence \}\)\)/);
  assert.doesNotMatch(src('pages/status.astro'), /ledger\(\)|editions\(\)/, 'no second copy of the rows in the page');
});

test('the freshness file has the shape the hub reads: { schema, files: [{ id, label, asOf, cadence }] }', () => {
  assert.match(src('pages/data/freshness.json.ts'), /schema: 'rulebook-freshness\/1', files:/);
  assert.match(src('lib/statusrows.ts'), /cadence: 'daily' \| 'weekly'/);
});
