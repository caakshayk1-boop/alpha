/* The Writbook Worker fails closed: with no password secret (or a short one) nobody gets in; without a valid session every
   path gets only the locked page; a wrong password, a forged or expired cookie, or a cross-site sign-in never opens it;
   only the owner's password gives a session that reaches the files. Every answer is noindex. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import worker from '../worker/index.js';

const PW = 'correct horse battery staple';
const ASSETS = { fetch: async () => new Response('app', { status: 200, headers: { 'content-type': 'text/html' } }) };
const env = { WRITBOOK_PASSWORD: PW, ASSETS };
const base = 'https://writbook.example.com';
const get = (path: string, cookie?: string) => new Request(base + path, { headers: cookie ? { cookie } : {} });
const signIn = (password: string, extra: Record<string, string> = {}) =>
  new Request(base + '/__login', { method: 'POST', body: new URLSearchParams({ password, next: '/decide/' }), headers: { 'content-type': 'application/x-www-form-urlencoded', ...extra } });
const cookieOf = (r: Response) => (r.headers.get('set-cookie') ?? '').split(';')[0];

/* A tiny stand-in for the data centre cache, so the failed sign-in limit runs in the test. */
const store = new Map<string, Response>();
(globalThis as any).caches = { default: {
  match: async (k: string) => store.get(k)?.clone(),
  put: async (k: string, r: Response) => { store.set(k, r); },
  delete: async (k: string) => store.delete(k),
} };

test('closed to everyone while the password secret is unset or too short', async () => {
  for (const e of [{ ASSETS }, { WRITBOOK_PASSWORD: 'short', ASSETS }]) {
    const r = await worker.fetch(get('/'), e);
    assert.equal(r.status, 403);
    assert.doesNotMatch(await r.text(), /<form/);
    assert.match(r.headers.get('x-robots-tag') ?? '', /noindex/);
    assert.equal((await worker.fetch(signIn('short'), e)).status, 403);
  }
});
test('every path without a session gets only the locked page', async () => {
  for (const p of ['/', '/decide/', '/sw.js', '/manifest.webmanifest', '/api/t', '/_astro/x.js']) {
    const r = await worker.fetch(get(p), env);
    assert.equal(r.status, 401, p);
    const body = await r.text();
    assert.match(body, /Sign in to Writbook/);
    assert.notEqual(body, 'app');
    assert.match(r.headers.get('x-robots-tag') ?? '', /noindex/);
  }
});
test('a wrong password, a forged or expired cookie and a cross-site sign-in stay locked', async () => {
  store.clear();
  assert.equal((await worker.fetch(signIn('wrong password here'), env)).status, 401);
  assert.equal((await worker.fetch(get('/', 'wb_session=9999999999.' + 'a'.repeat(64)), env)).status, 401);
  assert.equal((await worker.fetch(get('/', 'wb_session=1000000000.' + 'a'.repeat(64)), env)).status, 401);
  assert.equal((await worker.fetch(signIn(PW, { origin: 'https://evil.example' }), env)).status, 403);
});
test('the owner password opens it, and a password change signs the session out', async () => {
  store.clear();
  const r = await worker.fetch(signIn(PW), env);
  assert.equal(r.status, 303);
  assert.equal(r.headers.get('location'), '/decide/');
  assert.match(r.headers.get('set-cookie') ?? '', /HttpOnly; Secure; SameSite=Lax/);
  const ok = await worker.fetch(get('/decide/', cookieOf(r)), env);
  assert.equal(ok.status, 200);
  assert.equal(await ok.text(), 'app');
  assert.match(ok.headers.get('x-robots-tag') ?? '', /noindex/);
  assert.equal((await worker.fetch(get('/', cookieOf(r)), { ...env, WRITBOOK_PASSWORD: PW + ' changed' })).status, 401);
});
test('sign-in pauses after five failures from one address', async () => {
  store.clear();
  const ip = { 'cf-connecting-ip': '203.0.113.7' };
  for (let i = 0; i < 5; i++) assert.equal((await worker.fetch(signIn('nope nope nope', ip), env)).status, 401);
  assert.equal((await worker.fetch(signIn(PW, ip), env)).status, 429);
  assert.equal((await worker.fetch(signIn(PW, { 'cf-connecting-ip': '203.0.113.8' }), env)).status, 303);
});
test('counts are accepted only behind the sign-in, only in the known shapes, and stored as one log line', async () => {
  store.clear();
  const logged: string[] = []; const orig = console.log; console.log = (s: string) => { logged.push(String(s)); };
  try {
    const c = cookieOf(await worker.fetch(signIn(PW), env));
    const post = (body: string, cookie?: string) => worker.fetch(new Request(base + '/api/t', { method: 'POST', body, headers: cookie ? { cookie } : {} }), env);
    assert.equal((await post('{"t":"view","r":"/","b":"b1"}')).status, 401);
    assert.equal((await post('{"t":"view","r":"/","b":"b1"}', c)).status, 204);
    assert.equal((await post('{"t":"view","r":"/","b":"b1","who":"me"}', c)).status, 400);
    assert.equal(logged.length, 1);
    assert.deepEqual(JSON.parse(logged[0]), { sitout: 'view', r: '/', b: 'b1' });
  } finally { console.log = orig; }
});
