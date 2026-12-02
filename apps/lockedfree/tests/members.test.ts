import { test } from 'node:test';
import assert from 'node:assert/strict';
// @ts-expect-error plain JS module
import { verifyAccess, membersGate, isMembersPath } from '../members.js';

const TEAM = 'rulebook.cloudflareaccess.com', AUD = 'aud-123';
const enc = (o: unknown) => Buffer.from(JSON.stringify(o)).toString('base64url');
const { publicKey, privateKey } = await crypto.subtle.generateKey({ name: 'RSASSA-PKCS1-v1_5', modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]), hash: 'SHA-256' }, true, ['sign', 'verify']);
const jwk = { ...(await crypto.subtle.exportKey('jwk', publicKey)), kid: 'k1' };
const fetcher = async () => new Response(JSON.stringify({ keys: [jwk] }));
async function sign(claims: Record<string, unknown>, kid = 'k1') {
  const body = `${enc({ alg: 'RS256', kid })}.${enc(claims)}`;
  const sig = Buffer.from(await crypto.subtle.sign('RSASSA-PKCS1-v1_5', privateKey, new TextEncoder().encode(body))).toString('base64url');
  return `${body}.${sig}`;
}
const good = { aud: [AUD], iss: `https://${TEAM}`, exp: Math.floor(Date.now() / 1000) + 600, email: 'member@example.com' };

test('members: the research paths are gated, the public record is not', () => {
  for (const p of ['/terminal/', '/terminal', '/editions/', '/editions/2026-11-30/', '/editions/feed.xml']) assert.ok(isMembersPath(p), p);
  for (const p of ['/', '/calls/', '/call/x/', '/practice/', '/gate/', '/plan/', '/method/', '/about/', '/terminals/']) assert.ok(!isMembersPath(p), p);
});
test('members: a token signed by the team for this audience is admitted', async () => {
  assert.equal((await verifyAccess(await sign(good), { team: TEAM, aud: AUD, fetcher }))?.email, 'member@example.com');
});
test('members: wrong audience, wrong issuer, expired, unknown key or tampered body are refused', async () => {
  assert.equal(await verifyAccess(await sign({ ...good, aud: ['other'] }), { team: TEAM, aud: AUD, fetcher }), null);
  assert.equal(await verifyAccess(await sign({ ...good, iss: 'https://evil.example' }), { team: TEAM, aud: AUD, fetcher }), null);
  assert.equal(await verifyAccess(await sign({ ...good, exp: Math.floor(Date.now() / 1000) - 5 }), { team: TEAM, aud: AUD, fetcher }), null);
  assert.equal(await verifyAccess(await sign(good, 'k9'), { team: TEAM, aud: AUD, fetcher }), null);
  const t = (await sign(good)).split('.'); t[1] = enc({ ...good, email: 'intruder@example.com' });
  assert.equal(await verifyAccess(t.join('.'), { team: TEAM, aud: AUD, fetcher }), null);
});
test('members: fails closed with no token or with Access not configured', async () => {
  const tok = await sign(good);
  const req = (h: Record<string, string>) => new Request('https://lockedfree.askakshay.com/terminal/', { headers: h });
  assert.equal((await membersGate(req({}), { ACCESS_TEAM_DOMAIN: TEAM, ACCESS_AUD: AUD }, fetcher))?.status, 403);
  assert.equal((await membersGate(req({ 'cf-access-jwt-assertion': tok }), {}, fetcher))?.status, 403);
  assert.equal(await membersGate(req({ 'cf-access-jwt-assertion': tok }), { ACCESS_TEAM_DOMAIN: TEAM, ACCESS_AUD: AUD }, fetcher), null);
});

test('members: the signed-out landing contains public routes and help, not protected research or an invented sign-in', async () => {
  const response = await membersGate(new Request('https://lockedfree.askakshay.com/terminal/'), {}, async () => { throw Error('signed-out landing needs no fetch'); });
  assert.equal(response?.status, 403);
  assert.equal(response?.headers.get('cache-control'), 'no-store');
  assert.equal(response?.headers.get('x-robots-tag'), 'noindex');
  const html = await response!.text();
  assert.equal((html.match(/<h1\b/g) ?? []).length, 1);
  assert.match(html, /The market brief is for members\./);
  assert.match(html, /href="\/record\/">Read the public record/);
  assert.match(html, /href="\/practice\/">Try Practice/);
  assert.match(html, /href="\/about\/#contact">Contact Rulebook/);
  assert.doesNotMatch(html, /<script\b|<form\b|href="\/terminal\/|href="\/editions\/|href="\/api\//);
});
