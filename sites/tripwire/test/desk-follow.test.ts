import assert from 'node:assert/strict';
import test from 'node:test';
import { DESK_KEY } from '../src/lib/desk-restore.ts';
import { readFollows, toggleDeskFollow } from '../src/lib/desk-follow.ts';

function memory(raw: string | null = null) {
  const map = new Map<string, string>(raw === null ? [] : [[DESK_KEY, raw]]);
  return { getItem: (k: string) => map.get(k) ?? null, setItem: (k: string, v: string) => { map.set(k,v); } };
}
test('first follow creates a valid v1 Desk; removing it does not erase future backup compatibility', () => {
  const s = memory();
  assert.deepEqual(toggleDeskFollow(s, 'M&M'), { ok: true, following: true, first: true });
  assert.deepEqual(JSON.parse(s.getItem(DESK_KEY)!).follows, ['M&M']);
  assert.deepEqual(toggleDeskFollow(s, 'M&M'), { ok: true, following: false, first: false });
  assert.equal(readFollows(s).ok, true);
});
test('following preserves legacy and unknown data, validates symbol and leaves corrupt or newer saves untouched', () => {
  const prior = { v: 1, follows: ['INFY'], entries: [], plans: [], localExtra: { preserve: [1, 2] } };
  const s = memory(JSON.stringify(prior));
  assert.equal(toggleDeskFollow(s, 'TCS').ok, true);
  assert.deepEqual(JSON.parse(s.getItem(DESK_KEY)!), { ...prior, follows: ['INFY', 'TCS'] });
  assert.equal(toggleDeskFollow(s, '<script>').ok, false);
  for (const raw of ['', '{malformed', JSON.stringify({ ...prior, v: 2 })]) {
    const blocked = memory(raw);
    assert.equal(toggleDeskFollow(blocked, 'TCS').ok, false);
    assert.equal(blocked.getItem(DESK_KEY), raw);
  }
});
test('storage exceptions, ignored writes and raced state do not report a successful follow', () => {
  assert.equal(toggleDeskFollow({ getItem: () => null, setItem: () => { throw Error('quota'); } }, 'TCS').ok, false);
  assert.equal(toggleDeskFollow({ getItem: () => null, setItem: () => {} }, 'TCS').ok, false);
  let reads = 0, writes = 0;
  assert.equal(toggleDeskFollow({ getItem: () => ++reads === 1 ? null : '{}', setItem: () => { writes++; } }, 'TCS').ok, false);
  assert.equal(writes, 0);
});
