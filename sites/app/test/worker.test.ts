/* The preview Worker fails closed: no Access settings, no token, a token for another audience or a forged token all get 403;
   only a valid Access token for this app's audience reaches the files. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import worker from '../worker/index.js';

const team = 'team.cloudflareaccess.com', aud = 'sitout-aud';
const b64u = (b: ArrayBuffer | Uint8Array) => Buffer.from(b instanceof Uint8Array ? b : new Uint8Array(b)).toString('base64url');
const kp = await crypto.subtle.generateKey({ name: 'RSASSA-PKCS1-v1_5', modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]), hash: 'SHA-256' }, true, ['sign', 'verify']);
const jwk = { ...(await crypto.subtle.exportKey('jwk', kp.publicKey)), kid: 'k1' };
async function token(claims: Record<string, unknown>, key = kp.privateKey) {
  const h = b64u(new TextEncoder().encode(JSON.stringify({ alg: 'RS256', kid: 'k1' })));
  const c = b64u(new TextEncoder().encode(JSON.stringify(claims)));
  return `${h}.${c}.${b64u(await crypto.subtle.sign('RSASSA-PKCS1-v1_5', key, new TextEncoder().encode(`${h}.${c}`)))}`;
}
const realFetch = globalThis.fetch;
globalThis.fetch = (async (u: string) => String(u) === `https://${team}/cdn-cgi/access/certs` ? new Response(JSON.stringify({ keys: [jwk] })) : realFetch(u)) as typeof fetch;
const ASSETS = { fetch: async () => new Response('app', { status: 200, headers: { 'content-type': 'text/html' } }) };
const req = (t?: string) => new Request('https://sitout-preview.example.workers.dev/', { headers: t ? { 'cf-access-jwt-assertion': t } : {} });
const env = { ACCESS_TEAM_DOMAIN: team, ACCESS_AUD: aud, ASSETS };
const good = () => ({ aud: [aud], iss: `https://${team}`, exp: Math.floor(Date.now() / 1000) + 600, email: 'reviewer@example.com' });

test('closed until Access is configured, and never indexable', async () => {
  const r = await worker.fetch(req(await token(good())), { ASSETS });
  assert.equal(r.status, 403);
  assert.match(r.headers.get('x-robots-tag') ?? '', /noindex/);
});
test('closed without a token, with another audience, expired, or forged', async () => {
  assert.equal((await worker.fetch(req(), env)).status, 403);
  assert.equal((await worker.fetch(req(await token({ ...good(), aud: ['other'] })), env)).status, 403);
  assert.equal((await worker.fetch(req(await token({ ...good(), exp: 1 })), env)).status, 403);
  const other = await crypto.subtle.generateKey({ name: 'RSASSA-PKCS1-v1_5', modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]), hash: 'SHA-256' }, true, ['sign']);
  assert.equal((await worker.fetch(req(await token(good(), other.privateKey)), env)).status, 403);
});
test('a valid Access token reaches the app, still noindex', async () => {
  const r = await worker.fetch(req(await token(good())), env);
  assert.equal(r.status, 200);
  assert.equal(await r.text(), 'app');
  assert.match(r.headers.get('x-robots-tag') ?? '', /noindex/);
});
