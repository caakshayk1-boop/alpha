// /api/feed-date: Alpha's generation probe. The pages bake the nightly feeds at build time; this route reads the
// same upstream feed at request time (edge-cached, like /data/<feed>.json) and returns only its dates, so a page
// can tell whether a newer edition has been published than the one it was built from. The extractor never parses
// the 2.5 MB screen: its dates sit in the file's head, and they are located in the text, the shard's own method.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { extractFeedDate } from '../worker/feed-date.js';
import worker from '../worker/index.js';

const SCREEN_HEAD = '{"ok":true,"built_on":"2026-12-04","built_at":"2026-12-04T00:42:12+05:30","generated_at":"2026-12-04T00:42:12+05:30","count":994,'
  + '"breadth":{"above20":49.3,"as_of":"2026-12-03"},"rows":[{"sym":"X","as_of":"2020-01-01"}],'
  + '"price_date":"2026-12-03","build_secs":8}';

test('the screen date is the breadth close, not a row date or the build day', () => {
  const d = extractFeedDate('screen', SCREEN_HEAD);
  assert.equal(d.date, '2026-12-03');
  assert.equal(d.built_on, '2026-12-04');
  assert.equal(d.generated_at, '2026-12-04T00:42:12+05:30');
});

test('a screen without a breadth block falls back to its price date', () => {
  const d = extractFeedDate('screen', '{"built_on":"2026-12-04","price_date":"2026-12-02"}');
  assert.equal(d.date, '2026-12-02');
});

test('the funds date is the newest NAV date in the file, with its generation stamp', () => {
  const funds = JSON.stringify({ ok: true, generated_at: '2026-11-29T01:14:41Z', categories: [
    { key: 'flexi', funds: [{ code: 1, nav_date: '2026-11-27' }, { code: 2, nav_date: '2026-11-28' }] },
    { key: 'debt', funds: [{ code: 3, nav_date: '2026-11-25' }] },
  ] });
  const d = extractFeedDate('funds', funds);
  assert.equal(d.date, '2026-11-28');
  assert.equal(d.generated_at, '2026-11-29T01:14:41Z');
});

test('regime and barometer read the date inside their today block', () => {
  assert.equal(extractFeedDate('regime', '{"today":{"date":"2026-12-02","regime":"risk-on"}}').date, '2026-12-02');
  assert.equal(extractFeedDate('barometer', '{"today":{"nifty_date":"2026-12-02","date":"2026-12-01"}}').date, '2026-12-02');
});

test('an unreadable feed yields nulls, never an invented date', () => {
  assert.deepEqual(extractFeedDate('screen', '<html>not json</html>'), { date: null, built_on: null, generated_at: null });
  assert.deepEqual(extractFeedDate('funds', '{broken'), { date: null, built_on: null, generated_at: null });
  assert.equal(extractFeedDate('news', '{"generated_at":"2026-12-04T10:00:00Z"}').date, '2026-12-04');
});

const env = { ASSETS: { fetch: async () => new Response('<!doctype html><h1>Not found</h1>', { status: 404, headers: { 'content-type': 'text/html' } }) } };
const ctx = { waitUntil: () => {} };
globalThis.caches ??= { default: { match: async () => undefined, put: async () => {} } };

test('the route serves the named feed dates and refuses names off the allow-list', async () => {
  const realFetch = globalThis.fetch;
  globalThis.fetch = async () => new Response(SCREEN_HEAD, { status: 200, headers: { 'content-type': 'application/json' } });
  try {
    const r = await worker.fetch(new Request('https://alpha.askakshay.com/api/feed-date?name=screen'), env, ctx);
    assert.equal(r.status, 200);
    const j = await r.json();
    assert.equal(j.ok, true);
    assert.equal(j.name, 'screen');
    assert.equal(j.date, '2026-12-03');
    for (const bad of ['constructor', 'secrets', '']) {
      const rb = await worker.fetch(new Request(`https://alpha.askakshay.com/api/feed-date?name=${bad}`), env, ctx);
      assert.equal(rb.status, 404, bad || '(empty)');
    }
  } finally { globalThis.fetch = realFetch; }
});

test('an upstream failure is an honest 502, never a made-up date', async () => {
  const realFetch = globalThis.fetch;
  globalThis.fetch = async () => new Response('down', { status: 503 });
  try {
    const r = await worker.fetch(new Request('https://alpha.askakshay.com/api/feed-date?name=screen'), env, ctx);
    assert.equal(r.status, 502);
    assert.equal((await r.json()).ok, false);
  } finally { globalThis.fetch = realFetch; }
});
