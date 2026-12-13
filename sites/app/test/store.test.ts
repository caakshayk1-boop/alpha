/* The device store for the decision ledger: verified saves, export and import, and the one-time read-only copy of the old apps' saved data. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { KEY, LEGACY_KEYS, load, save, exportText, importText, importLegacy } from '../src/lib/ledger/store.ts';
import { emptyLedger, rulebookFrom, lockDecision } from '../src/lib/ledger/schema.ts';

const NOW = '2026-12-14T03:30:00.000Z';
function mem(init: Record<string, string> = {}) {
  const m = new Map(Object.entries(init)); const writes: string[] = [];
  return { writes, getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => { writes.push(k); m.set(k, v); }, removeItem: (k: string) => { writes.push('-' + k); m.delete(k); } };
}
const broken = { getItem: () => { throw new Error('blocked'); }, setItem: () => { throw new Error('blocked'); }, removeItem: () => {} };

test('the ledger key is new and none of the old keys', () => {
  assert.equal(KEY, 'sitout:decision-ledger/1');
  assert.ok(!LEGACY_KEYS.includes(KEY));
  assert.deepEqual([...LEGACY_KEYS].sort(), ['alpha-app-trips', 'alpha-conditions', 'alpha-journal', 'rulebook-book/1', 'tripwire:guardrails:v1', 'tripwire:v1']);
});

test('load answers empty, ok or error, never throws', () => {
  assert.equal(load(mem(), NOW).state, 'empty');
  assert.equal(load(broken, NOW).state, 'error');
  assert.equal(load(mem({ [KEY]: '{not json' }), NOW).state, 'error');
  const s = mem(); assert.equal(save(s, emptyLedger(NOW)), true);
  const r = load(s, NOW); assert.equal(r.state, 'ok'); assert.equal(r.ledger.schema, 'decision-ledger/1');
});

test('a save that did not stick reports false', () => {
  assert.equal(save(broken, emptyLedger(NOW)), false);
  const liar = { ...mem(), setItem: () => {} };
  assert.equal(save(liar, emptyLedger(NOW)), false);
});

test('export then import gives back the same ledger, chain verified', async () => {
  let L = { ...emptyLedger(NOW), rulebook: rulebookFrom({ maxOpen: 3, riskPct: 1, checkIn: 'both' }, NOW) };
  L = await lockDecision(L, { symbol: 'A', source: 'own', action: 'sit-out', reason: 'Not my setup; sitting out.', level: null, riskPct: 0, checklist: { ruleFired: true, withinLimits: true, reasonWritten: true, exitLevelSet: true } }, NOW);
  const text = exportText(L, NOW);
  assert.match(text, /"exported_at"/);
  const back = await importText(text);
  assert.equal(back.ok, true);
  assert.deepEqual(back.ok && back.ledger.decisions, L.decisions);
  const bad = await importText(text.replace('sitting out', 'buying big'));
  assert.equal(bad.ok, false);
  assert.match(!bad.ok ? bad.error : '', /changed after it was locked/);
  assert.equal((await importText('{}')).ok, false);
});

test('old saved data is copied in read-only and the originals are never written', () => {
  const s = mem({ 'tripwire:v1': JSON.stringify({ follows: ['A', 'B'] }), 'alpha-journal': JSON.stringify([{ d: 1 }, { d: 2 }, { d: 3 }]), 'other': 'x' });
  const L = importLegacy(emptyLedger(NOW), s, NOW);
  assert.deepEqual(L.imported.map((i) => i.key), ['tripwire:v1', 'alpha-journal']);
  assert.equal(L.imported.find((i) => i.key === 'alpha-journal')!.items, 3);
  assert.deepEqual(s.writes, []);
  // a second pass copies nothing new
  const again = importLegacy(L, s, '2026-12-15T00:00:00.000Z');
  assert.equal(again.imported.length, 2);
  assert.equal(again.imported[0].at, NOW);
  // unreadable old data is recorded as unreadable, not dropped silently
  const odd = importLegacy(emptyLedger(NOW), mem({ 'rulebook-book/1': '{bad' }), NOW);
  assert.equal(odd.imported[0].items, null);
  assert.equal(odd.imported[0].unreadable, true);
});
