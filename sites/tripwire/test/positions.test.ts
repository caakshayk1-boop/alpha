import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { lastSession } from '../../../apps/tripwire/src/calendar.ts';
import { readPositions, type PaperPosition } from '../../packages/ui/src/position.ts';

// The built file is what the other apps read, so it is what is checked: the site's check runs after its build.
const file = JSON.parse(readFileSync(new URL('../dist/data/positions.json', import.meta.url), 'utf8')) as { schema: string; book: string; bySym: Record<string, PaperPosition[]> };
const L = JSON.parse(readFileSync(new URL('../../../apps/tripwire/ledger/ledger.json', import.meta.url), 'utf8'));
const all = Object.values(file.bySym).flat();
test('every row is one the summary can draw, once', () => {
  assert.equal(file.schema, 'paper-positions/1'); assert.ok(all.length > 0); assert.equal(readPositions({ positions: all })!.length, all.length); assert.equal(new Set(all.map((p) => p.id)).size, all.length);
});
test('entry, exit, stop and result are the ledger\'s own', () => {
  const picks = new Map<string, { stop: number }>(L.picks.map((p: { id: string }) => [p.id, p]));
  for (const p of all.filter((x) => x.state === 'open' || x.state === 'closed')) {
    const o = L.outcomes[p.id]; assert.equal(o.status, p.state, p.id); assert.deepEqual(p.entry, { day: o.entryDay, px: o.entry }, p.id);
    if (p.state === 'closed') { assert.equal(p.exit!.px, o.exit, p.id); assert.equal(p.exit!.day, o.exitDay, p.id); assert.equal(p.result!.pct, o.pct, p.id); } else assert.equal(p.stop, o.t1Hit ? o.entry : picks.get(p.id)!.stop, p.id);
  }
});
test('the last session is the one the ledger closes a timed-out position on', () => {
  const timed = all.filter((p) => p.state === 'closed' && /^Time exit after \d+ sessions$/.test(p.exit!.why)); assert.ok(timed.length > 5);
  for (const p of timed) assert.equal(lastSession(p.entry!.day, Number(/\d+/.exec(p.exit!.why)![0])), p.exit!.day, p.id);
  assert.equal(lastSession('2026-12-15', 60), '2027-03-11', 'across the year end, Republic Day and Id-Ul-Fitr');
  assert.equal(lastSession('2027-12-15', 60), null, 'no date is named past the published holiday calendar');
});
