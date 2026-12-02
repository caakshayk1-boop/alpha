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

export const membersPage = () => new Response(`<!doctype html><html lang="en-IN"><head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><meta name="theme-color" content="#0B1324">
<title>Members · Rulebook</title><link rel="icon" href="/icon.svg" type="image/svg+xml">
<style>
:root{color-scheme:light;--night:#0B1324;--night-ink:#F2F3F5;--night-2:#B7BEC9;--indigo:#A9AFFC;--gold:#F4B942;--paper:#F6F7F9;--paper-line:#DDE2EA;--muted:#3F4652;--measure:78rem}
*,*::before,*::after{box-sizing:border-box}body{margin:0;background:var(--paper);color:var(--night);font:1rem/1.55 "IBM Plex Sans",system-ui,-apple-system,"Segoe UI",sans-serif;overflow-wrap:break-word}h1,h2,p,ul{margin:0}a{color:inherit;text-underline-offset:.24em}a:focus-visible{outline:3px solid var(--gold);outline-offset:3px}
.shell{width:min(100%,var(--measure));margin-inline:auto;padding-inline:clamp(1rem,4vw,3rem)}.skip{position:absolute;z-index:1;inset:1rem auto auto 1rem;transform:translateY(-180%);background:var(--gold);color:var(--night);padding:.65rem 1rem}.skip:focus{transform:none}
.head{border-bottom:1px solid var(--paper-line);background:#fff}.head .shell{display:flex;justify-content:space-between;align-items:center;gap:.25rem 1.5rem;flex-wrap:wrap;padding-block:.3rem}.brand,.head nav a{display:inline-flex;align-items:center;min-height:44px}.brand{gap:.6rem;text-decoration:none;font-size:1.2rem;font-weight:750}.brand i{inline-size:.7rem;block-size:.7rem;border-radius:2px;background:#4F5BD5}.head nav{display:flex;gap:.25rem 1rem;flex-wrap:wrap}.head nav a{color:var(--muted);font-size:.88rem}
.cover{background:var(--night);color:var(--night-ink)}.cover .shell{display:grid;grid-template-columns:minmax(0,1.35fr) minmax(0,1fr);gap:clamp(2rem,5vw,5rem);align-items:end;padding-block:clamp(3rem,8vw,7rem)}.label{color:var(--indigo);font:650 .8rem/1.35 ui-monospace,monospace;letter-spacing:.08em;text-transform:uppercase}.hero h1{max-width:14ch;margin-block:.8rem 1.25rem;font:750 clamp(2.3rem,1.55rem + 3.2vw,4.7rem)/1.03 "IBM Plex Sans Condensed","IBM Plex Sans",system-ui,sans-serif;letter-spacing:-.045em;text-wrap:balance}.hero>p:not(.label){max-width:45ch;color:var(--night-2);font-size:clamp(1rem,.9rem + .3vw,1.2rem)}.act{display:flex;flex-wrap:wrap;gap:.65rem;margin-top:1.5rem}.button{display:inline-flex;align-items:center;justify-content:center;text-align:center;min-height:48px;padding:.55rem 1rem;border-radius:5px;border:1px solid transparent;text-decoration:none;font-weight:700}.primary{background:var(--gold);color:var(--night)}.secondary{border-color:var(--night-2);color:var(--night-ink)}.primary:hover{background:#ffd479}.secondary:hover{border-color:var(--gold)}
.contents{border-top:3px solid var(--indigo);border-bottom:1px solid #414B60}.contents h2{margin-top:1.1rem;color:var(--indigo);font-size:1.03rem}.contents ul{list-style:none;padding:0}.contents li{padding-block:1rem;border-bottom:1px solid #414B60;display:grid;gap:.15rem}.contents li:last-child{border-bottom:0}.contents li strong{font-size:1.1rem}.contents li span{color:var(--night-2);font-size:.92rem}
.help{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:1rem 2rem;align-items:center;padding-block:1.5rem 2rem}.help h2{font-size:1.15rem}.help p{max-width:64ch;color:var(--muted);font-size:.92rem}.help a{display:inline-flex;align-items:center;min-height:44px;font-weight:650}.foot{border-top:1px solid var(--paper-line);padding-block:1rem;color:var(--muted);font-size:.85rem}
@media(max-width:760px){.cover .shell,.help{grid-template-columns:minmax(0,1fr)}.help{gap:.4rem}.help a{justify-self:start}}
</style></head><body>
<a class="skip" href="#main">Skip to content</a>
<header class="head"><div class="shell"><a class="brand" href="/"><i aria-hidden="true"></i>Rulebook</a><nav aria-label="Public Rulebook"><a href="/record/">Record</a><a href="/practice/">Practice</a></nav></div></header>
<main id="main"><div class="cover"><div class="shell">
<section class="hero" aria-labelledby="members-title"><p class="label">Members · Private research</p><h1 id="members-title">The market brief is for members.</h1><p>Access is invite-only. The entries and full paper record stay public, including the losses.</p><div class="act"><a class="button primary" href="/record/">Read the public record</a><a class="button secondary" href="/practice/">Try Practice</a></div></section>
<section class="contents" aria-labelledby="members-content"><h2 id="members-content">Inside the membership</h2><ul><li><strong>Market brief</strong><span>Market breadth, sectors, scores and the paper book at the recorded close.</span></li><li><strong>Daily editions</strong><span>Dated observations and weekly notes, preserved as published.</span></li></ul></section>
</div></div><section class="shell help" aria-labelledby="help-title"><div><h2 id="help-title">Already a member?</h2><p>Use your approved email if a member sign-in prompt appears. If you still can’t enter, contact Rulebook for help.</p></div><a href="/about/#contact">Contact Rulebook</a></section></main>
<footer class="shell foot">Rulebook · Paper study only. Simulated results are not real returns.</footer></body></html>`, { status: 403, headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store', 'x-robots-tag': 'noindex' } });

/** The gate: null to let the request through, or the members-only response. */
export async function membersGate(req, env, fetcher = fetch) {
  const claims = await verifyAccess(req.headers.get('cf-access-jwt-assertion'), { team: env.ACCESS_TEAM_DOMAIN, aud: env.ACCESS_AUD, fetcher }).catch(() => null);
  return claims ? null : membersPage();
}
