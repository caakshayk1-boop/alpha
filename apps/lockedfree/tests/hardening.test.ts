// Worker hardening from the 11 Dec 2026 review: a "null" or malformed Origin on /api/subscribe was an uncaught exception (a 500
// from the platform instead of a refusal), the owner-export token was compared with a plain string check, and the members gate
// ignored a token's not-before time.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
// @ts-expect-error plain JS module
import { verifyAccess } from '../members.js';
const src=readFileSync(new URL('../worker.js',import.meta.url),'utf8').replace("from '../../worker/research-brief.mjs'", `from '${new URL('../../../worker/research-brief.mjs', import.meta.url).href}'`).replace("from '../../worker/market-ticker.mjs'", `from '${new URL('../../../worker/market-ticker.mjs', import.meta.url).href}'`).replace("from './members.js'", `from '${new URL('../members.js', import.meta.url).href}'`).replace("import { DurableObject } from 'cloudflare:workers';",'class DurableObject {}');
const mod=await import('data:text/javascript;base64,'+Buffer.from(src).toString('base64'));
const worker=mod.default;

test('sameHost: only a parseable Origin naming this host passes', () => {
  assert.equal(mod.sameHost('https://lockedfree.askakshay.com', 'lockedfree.askakshay.com'), true);
  assert.equal(mod.sameHost('https://evil.example', 'lockedfree.askakshay.com'), false);
  assert.equal(mod.sameHost('null', 'lockedfree.askakshay.com'), false);
  assert.equal(mod.sameHost('not a url', 'lockedfree.askakshay.com'), false);
});

test('/api/subscribe: an Origin of "null" or garbage is a 403 JSON refusal, not an exception, and nothing is stored', async () => {
  let stored = 0;
  const env = { SUBSCRIBERS: { idFromName: () => 1, get: () => ({ add: async () => { stored++; return true; } }) } };
  for (const origin of ['null', '::::']) {
    const r = await worker.fetch(new Request('https://lockedfree.askakshay.com/api/subscribe', { method: 'POST', headers: { origin }, body: new URLSearchParams({ email: 'a@example.invalid', consent: 'weekly-note-v1' }) }), env);
    assert.equal(r.status, 403, origin); assert.match(r.headers.get('content-type') || '', /application\/json/);
  }
  const ok = await worker.fetch(new Request('https://lockedfree.askakshay.com/api/subscribe', { method: 'POST', headers: { origin: 'https://lockedfree.askakshay.com' }, body: new URLSearchParams({ email: 'a@example.invalid', consent: 'weekly-note-v1' }) }), env);
  assert.equal(ok.status, 200); assert.equal(stored, 1, 'only the same-site request is stored');
});

test('tokenMatches: equal strings match; different, shorter, longer and empty do not', async () => {
  assert.equal(await mod.tokenMatches('Bearer s3cret', 'Bearer s3cret'), true);
  for (const g of ['Bearer s3creT', 'Bearer s3cre', 'Bearer s3cret!', '', 'Bearer ']) assert.equal(await mod.tokenMatches(g, 'Bearer s3cret'), false, g);
});

test('/api/subscribers: the right token reads, a wrong one is 401, and with no ADMIN_TOKEN the route does not exist', async () => {
  const env = { ADMIN_TOKEN: 's3cret', SUBSCRIBERS: { idFromName: () => 1, get: () => ({ all: async () => [{ email: 'a@example.invalid' }] }) } };
  const call = (auth?: string, e: object = env) => worker.fetch(new Request('https://lockedfree.askakshay.com/api/subscribers', { headers: auth ? { authorization: auth } : {} }), e);
  assert.equal((await call('Bearer s3cret')).status, 200);
  assert.equal((await call('Bearer wrong')).status, 401);
  assert.equal((await call()).status, 401);
  assert.equal((await call('Bearer s3cret', { ...env, ADMIN_TOKEN: undefined })).status, 404);
});

test('members: a token whose not-before time is in the future is refused; a minute of clock skew is allowed', async () => {
  const TEAM = 'rulebook.cloudflareaccess.com', AUD = 'aud-123';
  const enc = (o: unknown) => Buffer.from(JSON.stringify(o)).toString('base64url');
  const { publicKey, privateKey } = await crypto.subtle.generateKey({ name: 'RSASSA-PKCS1-v1_5', modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]), hash: 'SHA-256' }, true, ['sign', 'verify']);
  const jwk = { ...(await crypto.subtle.exportKey('jwk', publicKey)), kid: 'k1' };
  const fetcher = async () => new Response(JSON.stringify({ keys: [jwk] }));
  const sign = async (claims: Record<string, unknown>) => { const body = `${enc({ alg: 'RS256', kid: 'k1' })}.${enc(claims)}`; return `${body}.${Buffer.from(await crypto.subtle.sign('RSASSA-PKCS1-v1_5', privateKey, new TextEncoder().encode(body))).toString('base64url')}`; };
  const now = Math.floor(Date.now() / 1000); const base = { aud: [AUD], iss: `https://${TEAM}`, exp: now + 600, email: 'm@example.com' };
  assert.equal(await verifyAccess(await sign({ ...base, nbf: now + 3600 }), { team: TEAM, aud: AUD, fetcher }), null);
  assert.equal((await verifyAccess(await sign({ ...base, nbf: now + 30 }), { team: TEAM, aud: AUD, fetcher }))?.email, 'm@example.com');
  assert.equal((await verifyAccess(await sign({ ...base, nbf: now - 10 }), { team: TEAM, aud: AUD, fetcher }))?.email, 'm@example.com');
});

test('a browser visit opens the standalone home and keeps private research behind the gate', async () => {
  let seen = 0;
  const env = {ASSETS:{fetch:async () => { seen++; return new Response('Rulebook'); }}};
  const visit = (path: string) => worker.fetch(new Request('https://lockedfree.askakshay.com'+path,{headers:{'sec-fetch-mode':'navigate',accept:'text/html'}}),env);
  for (const path of ['/', '/index.html', '/?classic=1']) assert.equal(await (await visit(path)).text(), 'Rulebook');
  assert.equal((await visit('/terminal/')).status,403);
  assert.equal(seen,3);
});
