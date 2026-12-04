// @ts-nocheck  (the Worker is plain JavaScript)
// GET /api/gate: the Swing feed's market gate read from the repository's main branch at request time,
// like /api/ledger and /api/factors — so a gate the engines publish after the site's last build is
// stated by the site without waiting for a rebuild. Only the gate slice is returned, never the signals.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import worker from '../worker.js';

const store = new Map<string, Response>();
(globalThis as any).caches = { default: { match: async (k: Request) => store.get(k.url)?.clone(), put: async (k: Request, r: Response) => { store.set(k.url, r.clone()); } } };
const ctx = { waitUntil: (p: Promise<unknown>) => p };
const env = { ASSETS: { fetch: async () => new Response('asset') } };
const realFetch = globalThis.fetch;

const upstream = {
  schema: 'alpha-signals/2', version: 'swing-2.0.1', generated: '2026-12-03T18:34:58Z', data_through: '2026-12-03',
  gate: {
    date: '2026-12-03', on: false, passed: 3,
    checks: [
      { rule: 'Nifty above its 200-day average, and that average rising over 20 sessions', ok: false, value: 'Nifty 25,614 · 200-day 24,005' },
      { rule: 'India VIX at or below 20', ok: true, value: 'VIX 15.4' },
    ],
  },
  gate_history: [{ d: '2026-12-02', on: false }, { d: '2026-12-03', on: false }],
  signals: [{ id: 'x'.repeat(64), sym: 'TEST' }],
};
const stubUpstream = (reply: () => Response) => {
  (globalThis as any).fetch = async (url: unknown) => {
    assert.match(String(url), /raw\.githubusercontent\.com\/caakshayk1-boop\/alpha\/main\/public\/signals\.json$/);
    return reply();
  };
};
const call = (method = 'GET') => worker.fetch(new Request('https://tripwire.askakshay.com/api/gate', { method }), env, ctx);

test('the gate slice is served from the repository file, and only the gate slice', async () => {
  store.clear(); stubUpstream(() => Response.json(upstream));
  try {
    const res = await call();
    assert.equal(res.status, 200);
    const body = await res.json();
    assert.equal(body.ok, true);
    assert.equal(body.gate.date, '2026-12-03');
    assert.equal(body.gate.passed, 3);
    assert.equal(body.gate.checks.length, 2);
    assert.equal(body.data_through, '2026-12-03');
    assert.equal(body.generated, '2026-12-03T18:34:58Z');
    assert.equal(body.gate_history.length, 2);
    assert.equal('signals' in body, false, 'the signals themselves are not the gate route’s to serve');
    assert.match(res.headers.get('cache-control') ?? '', /max-age=300/);
  } finally { (globalThis as any).fetch = realFetch; }
});

test('an upstream failure is an honest 502, never a made-up gate', async () => {
  store.clear(); stubUpstream(() => new Response('no', { status: 500 }));
  try {
    const res = await call();
    assert.equal(res.status, 502);
    assert.equal((await res.json()).ok, false);
  } finally { (globalThis as any).fetch = realFetch; }
});

test('a file that is not the Swing feed is refused', async () => {
  store.clear(); stubUpstream(() => Response.json({ schema: 'something-else/1', gate: upstream.gate }));
  try {
    const res = await call();
    assert.equal(res.status, 502);
    assert.equal((await res.json()).ok, false);
  } finally { (globalThis as any).fetch = realFetch; }
});

test('the gate route is GET only', async () => {
  store.clear(); stubUpstream(() => Response.json(upstream));
  try {
    const res = await call('POST');
    assert.equal(res.status, 405);
  } finally { (globalThis as any).fetch = realFetch; }
});
