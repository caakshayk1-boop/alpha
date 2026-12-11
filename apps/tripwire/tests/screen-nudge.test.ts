// @ts-nocheck  (plain JavaScript modules)
// The screen nudge starts trading-dashboard's daily screen only when it is missing, is inert without its secret,
// never doubles a running or recent run, and reports failures instead of hiding them.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { screenNudge, SCREEN_URL, SCREEN_RUNS_URL, SCREEN_DISPATCH_URL } from '../news/screen-nudge.js';
import worker from '../worker.js';

const at = (iso: string) => Date.parse(iso);
// Thursday 10 Dec 2026 18:00 IST = 12:30 UTC: the 10 Dec session has finished.
const THU_EVENING = at('2026-12-10T12:30:00Z');
const env = { SCREEN_DISPATCH_TOKEN: 'tkn' };
function fake({ asOf = '2026-12-09', run = { status: 'completed', created_at: '2026-12-10T07:01:51Z' }, dispatch = 204 } = {}) {
  const seen: any[] = [];
  const f = async (u: string, o: any = {}) => {
    seen.push([u, o]);
    if (u === SCREEN_URL) return new Response(JSON.stringify({ breadth: { as_of: asOf } }), { status: 200 });
    if (u === SCREEN_RUNS_URL) return new Response(JSON.stringify({ workflow_runs: run ? [run] : [] }), { status: 200 });
    if (u === SCREEN_DISPATCH_URL) return new Response(null, { status: dispatch });
    return new Response('?', { status: 404 });
  };
  return { f, seen };
}

test('no token: nothing is sent and no request is made', async () => {
  const { f, seen } = fake(); const r = await screenNudge({ env: {}, nowMs: THU_EVENING, fetchImpl: f });
  assert.deepEqual([r.sent, seen.length], [false, 0]); assert.match(r.why, /no token/);
});

test('10 Dec evening with the screen still on 9 Dec: one workflow_dispatch on main, with the token', async () => {
  const { f, seen } = fake(); const r = await screenNudge({ env, nowMs: THU_EVENING, fetchImpl: f });
  assert.equal(r.sent, true, r.why); assert.match(r.why, /covers 2026-12-09, wanted 2026-12-10/);
  const d = seen.find(([u]) => u === SCREEN_DISPATCH_URL);
  assert.equal(d[1].method, 'POST'); assert.equal(d[1].headers.Authorization, 'Bearer tkn'); assert.deepEqual(JSON.parse(d[1].body), { ref: 'main' });
});

test('the next morning, still missing: it nudges again (11 Dec 09:00 IST)', async () => {
  const { f } = fake(); assert.equal((await screenNudge({ env, nowMs: at('2026-12-11T03:30:00Z'), fetchImpl: f })).sent, true);
});

test('nothing is sent when the screen is current, before the job\'s own slot, or on a weekend with a current screen', async () => {
  for (const [nowMs, asOf, re] of [
    [THU_EVENING, '2026-12-10', /already covers 2026-12-10/],
    [at('2026-12-10T11:00:00Z'), '2026-12-09', /nudges start at 16:55 IST/],     // 16:30 IST
    [at('2026-12-12T06:00:00Z'), '2026-12-11', /already covers/],                 // Saturday
  ]) {
    const { f, seen } = fake({ asOf }); const r = await screenNudge({ env, nowMs, fetchImpl: f });
    assert.equal(r.sent, false); assert.match(r.why, re); assert.equal(seen.some(([u]) => u === SCREEN_DISPATCH_URL), false);
  }
});

test('a queued, running or just-started screen run is never doubled', async () => {
  for (const run of [{ status: 'in_progress', created_at: '2026-12-10T12:00:00Z' }, { status: 'queued', created_at: '2026-12-10T12:00:00Z' }, { status: 'completed', created_at: '2026-12-10T12:00:00Z' }]) {
    const { f, seen } = fake({ run }); const r = await screenNudge({ env, nowMs: THU_EVENING, fetchImpl: f });
    assert.equal(r.sent, false); assert.equal(seen.some(([u]) => u === SCREEN_DISPATCH_URL), false);
  }
});

test('failures are reported, not hidden', async () => {
  assert.equal((await screenNudge({ env, nowMs: THU_EVENING, fetchImpl: fake({ dispatch: 403 }).f })).why, 'GitHub answered 403');
  assert.equal((await screenNudge({ env, nowMs: THU_EVENING, fetchImpl: async () => { throw new Error('x'); } })).sent, false);
  assert.match((await screenNudge({ env, nowMs: THU_EVENING, fetchImpl: fake({ asOf: null }).f })).why, /no session date/);
});

test('the Worker\'s cron runs the screen nudge with its own secret only, and never logs the token', async () => {
  const realFetch = globalThis.fetch; const urls: string[] = []; (globalThis as any).fetch = async (u: string) => { urls.push(String(u)); return new Response(JSON.stringify({ breadth: { as_of: '2099-01-01' } })); };
  const logs: string[] = []; const log = console.log; console.log = (...a) => logs.push(a.join(' '));
  const pending: Promise<unknown>[] = [];
  try {
    await worker.scheduled({}, {}, { waitUntil: (p: Promise<unknown>) => pending.push(p) }); assert.equal(urls.length, 0, 'no secret: no request');
    await worker.scheduled({}, { SCREEN_DISPATCH_TOKEN: 'secret-tkn' }, { waitUntil: (p: Promise<unknown>) => pending.push(p) }); await Promise.all(pending);
    assert.ok(urls.includes(SCREEN_URL) || logs.some((l) => /screen nudge: not sent/.test(l)));
  } finally { console.log = log; (globalThis as any).fetch = realFetch; }
  assert.equal(logs.some((l) => l.includes('secret-tkn')), false);
});
