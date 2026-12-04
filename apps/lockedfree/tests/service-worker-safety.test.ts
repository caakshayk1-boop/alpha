import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { runInNewContext } from 'node:vm';

const source = readFileSync(new URL('../../../sites/rulebook/public/sw.js', import.meta.url), 'utf8');
const affected = [
  'rulebook-shell-2026-12-03-1-static',
  'rulebook-shell-2026-12-03-1-pages',
  'rulebook-shell-2026-12-03-1-data',
  'rulebook-shell-2026-12-04-2-static',
  'rulebook-shell-2026-12-04-2-pages',
  'rulebook-shell-2026-12-04-2-data',
];
const unrelated = ['rulebook-shell-2026-12-03-10-pages', 'rulebook-shell-2026-12-04-20-pages', 'rulebook-shell-older-data', 'other-app-static'];

function fixture(deny?: string) {
  const existing = new Set([...affected, ...unrelated]);
  const calls: string[] = [];
  type Event = { waitUntil(promise: Promise<unknown>): void };
  const listeners = new Map<string, (event: Event) => void>();
  const unexpected = () => { throw new Error('Unexpected network or cache access'); };
  runInNewContext(source, {
    self: {
      addEventListener: (type: string, fn: (event: Event) => void) => listeners.set(type, fn),
      skipWaiting: async () => { calls.push('skipWaiting'); },
      clients: { claim: async () => { calls.push('claim'); } },
    },
    caches: {
      keys: unexpected, open: unexpected, match: unexpected,
      delete: async (name: string) => {
        calls.push(name);
        if (name === deny) throw new Error('Synthetic cache unavailable');
        return existing.delete(name);
      },
    },
    fetch: unexpected,
  }, { filename: 'rulebook-sw.js' });
  const dispatch = async (name: string) => {
    let work: Promise<unknown> | undefined;
    const listener = listeners.get(name);
    assert.ok(listener, name);
    listener({ waitUntil: (promise) => { work = promise; } });
    assert.ok(work, name + ' must await its work');
    await work;
  };
  return { existing, calls, listeners, dispatch };
}

test('Rulebook worker takes over without intercepting or caching any request', async () => {
  const f = fixture();
  assert.deepEqual([...f.listeners.keys()], ['install', 'activate']);
  await f.dispatch('install');
  assert.deepEqual(f.calls, ['skipWaiting']);
  assert.deepEqual([...f.existing], [...affected, ...unrelated]);
});

test('Rulebook activation deletes only the exact retired shell cache keys', async () => {
  const f = fixture();
  await f.dispatch('activate');
  assert.deepEqual(f.calls, [...affected, 'claim']);
  assert.deepEqual([...f.existing], unrelated);
});

test('Rulebook still takes over without a fetch handler if a scoped deletion fails', async () => {
  const f = fixture(affected[1]);
  await f.dispatch('activate');
  assert.equal(f.calls.at(-1), 'claim');
  assert.equal(f.listeners.has('fetch'), false);
  assert.deepEqual([...f.existing], [affected[1], ...unrelated]);
});


test('private/no-store member navigation stays with the browser, never the worker', async () => {
  const f = fixture();
  await f.dispatch('install');
  await f.dispatch('activate');
  const origin = 'https://rulebook.example';
  const routes = ['/terminal/', '/editions/', '/editions/?day=2026-12-04'];
  const syntheticResponse = new Response('SYNTHETIC MEMBER CONTENT', {
    status: 200,
    headers: { 'Cache-Control': 'private, no-store' },
  });
  assert.equal(syntheticResponse.headers.get('cache-control'), 'private, no-store');
  for (const route of routes) {
    const navigate = { mode: 'navigate', method: 'GET', url: new URL(route, origin).href };
    assert.equal(typeof f.listeners.get('fetch'), 'undefined', navigate.url);
  }
  assert.deepEqual([...f.existing], unrelated);
  assert.deepEqual(f.calls, ['skipWaiting', ...affected, 'claim']);
});
