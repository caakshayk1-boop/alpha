import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { readPositions, type PaperPosition } from '../../packages/ui/src/position.ts';
import { withoutPaused, type Ledger } from '../../../apps/lockedfree/src/lib/ledger.ts';

// The built file is what the other apps read, so it is what is checked: the site's check runs after its build.
const file = JSON.parse(readFileSync(new URL('../dist/data/positions.json', import.meta.url), 'utf8')) as { schema: string; bySym: Record<string, PaperPosition[]> };
// The site shows the active screens only (28 Dec 2026: Magic Formula paused), so the check reads the same view of the stored file.
const L = withoutPaused(JSON.parse(readFileSync(new URL('../../../apps/lockedfree/ledger/ledger.json', import.meta.url), 'utf8')) as Ledger);
const all = Object.values(file.bySym).flat();
test('every row is one the summary can draw, once', () => {
  assert.equal(file.schema, 'paper-positions/1'); assert.ok(all.length > 0); assert.equal(readPositions({ positions: all })!.length, all.length); assert.equal(new Set(all.map((p) => p.id)).size, all.length);
});
test('every bought call is there with the ledger\'s own state', () => {
  const picks = L.picks.filter((p) => p.status === 'open' || p.status === 'closed');
  for (const p of picks) assert.equal(file.bySym[p.symbol]?.find((x) => x.id === p.id)?.state, p.status, p.id);
  assert.equal(all.filter((p) => p.state === 'open' || p.state === 'closed').length, picks.length);
});
test('a name listed as not bought carries the reason', () => { for (const p of all.filter((x) => x.state === 'missed')) assert.ok(p.note, p.id); });
