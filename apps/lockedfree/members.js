// Members-only research (owner's decision, 1 Dec 2026): Rulebook's market brief (/terminal/) and its editions (/editions/) are for members,
// whom the owner admits by email in Cloudflare Access. Cloudflare Access sits in front of these paths and signs each admitted request
// with a JWT in the Cf-Access-Jwt-Assertion header; this check verifies that token here too, so the pages stay closed if the Access
// application is ever removed or misconfigured. It fails closed: with ACCESS_TEAM_DOMAIN or ACCESS_AUD unset, nobody is admitted.
export const MEMBER_PATHS = [/^\/terminal(\/|$)/, /^\/editions(\/|$)/];
export const isMembersPath = (path) => MEMBER_PATHS.some((r) => r.test(path));

const b64u = (s) => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/').padEnd(Math.ceil(s.length / 4) * 4, '=')), (c) => c.charCodeAt(0));
const certs = new Map(); // team domain -> { at, keys }

async function jwks(team, fetcher) {
  const hit = certs.get(team);
  if (hit && Date.now() - hit.at < 3600e3) return hit.keys;
  const r = await fetcher(`https://${team}/cdn-cgi/access/certs`);
  if (!r.ok) throw new Error(`certs ${r.status}`);
  const keys = (await r.json()).keys ?? [];
  certs.set(team, { at: Date.now(), keys });
  return keys;
}

/** Verify a Cloudflare Access JWT (RS256): signature by one of the team's keys, audience, issuer and expiry. Returns the claims or null. */
export async function verifyAccess(token, { team, aud, now = Date.now(), fetcher = fetch }) {
  if (!token || !team || !aud) return null;
  const parts = token.split('.');
  if (parts.length !== 3) return null;
  let head, claims;
  try { head = JSON.parse(new TextDecoder().decode(b64u(parts[0]))); claims = JSON.parse(new TextDecoder().decode(b64u(parts[1]))); } catch { return null; }
  if (head.alg !== 'RS256') return null;
  const jwk = (await jwks(team, fetcher)).find((k) => k.kid === head.kid);
  if (!jwk) return null;
  const key = await crypto.subtle.importKey('jwk', jwk, { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' }, false, ['verify']);
  const ok = await crypto.subtle.verify('RSASSA-PKCS1-v1_5', key, b64u(parts[2]), new TextEncoder().encode(`${parts[0]}.${parts[1]}`));
  if (!ok) return null;
  const auds = Array.isArray(claims.aud) ? claims.aud : [claims.aud];
  if (!auds.includes(aud)) return null;
  if (claims.iss !== `https://${team}`) return null;
  if (typeof claims.exp !== 'number' || claims.exp * 1000 < now) return null;
  return claims;
}

export const membersPage = () => new Response(`<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>Members only · Rulebook</title>
<style>body{font:17px/1.6 system-ui,sans-serif;margin:0;background:#F6F7F9;color:#0B1324}main{max-width:40rem;margin:12vh auto;padding:0 20px}h1{font-size:2rem;line-height:1.15;margin:0 0 .5em}a{color:#4F5BD5}</style></head>
<body><main><h1>Rulebook’s research is for members</h1><p>The market brief and the daily editions are open to members only. If you are a member, sign in with the email address you were admitted with.</p><p>The public record of paper entries, Practice, the method and About stay open to everyone: <a href="/">go to Rulebook</a>.</p></main></body></html>`, { status: 403, headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store', 'x-robots-tag': 'noindex' } });

/** The gate: null to let the request through, or the members-only response. */
export async function membersGate(req, env, fetcher = fetch) {
  const claims = await verifyAccess(req.headers.get('cf-access-jwt-assertion'), { team: env.ACCESS_TEAM_DOMAIN, aud: env.ACCESS_AUD, fetcher }).catch(() => null);
  return claims ? null : membersPage();
}
