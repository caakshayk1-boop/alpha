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
  if (typeof claims.nbf === 'number' && claims.nbf * 1000 > now + 60e3) return null;   // not valid yet (a minute of clock skew allowed)
  return claims;
}

/* The gate page inside Rulebook's own shell (mobile fix, 6 Dec 2026): the same words, wearing the
   site's paper, ribbon, header, tape frame and tab bar, so a member who lands here from the app
   is still in the app. It is a static replica — this Worker serves no site assets — drawn from the
   shell's own tokens (paper #FBF6EC, ink #2B2118, hue #315EFB, the ribbon's scoped night stops).
   The tape stands in its no-snapshot state, labelled as the site labels it: Delayed quotes.
   No script, no form, and no link into the members' area: the gate's contract is unchanged. */
export const membersPage = () => new Response(`<!doctype html><html lang="en-IN"><head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover"><meta name="robots" content="noindex"><meta name="theme-color" content="#FBF6EC">
<meta name="mobile-web-app-capable" content="yes"><meta name="apple-mobile-web-app-capable" content="yes"><meta name="apple-mobile-web-app-title" content="Rulebook"><meta name="apple-mobile-web-app-status-bar-style" content="default">
<title>Members · Rulebook</title><link rel="icon" href="/icon.svg" type="image/svg+xml"><link rel="apple-touch-icon" href="/apple-touch-icon.png">
<style>
:root{color-scheme:light;--paper:#FBF6EC;--surface:#FBF6EC;--surface-2:#F3EAD3;--line:#E3D5B8;--line-strong:#C9B78F;--ink:#2B2118;--ink-2:#57493A;--ink-3:#6E5F45;--hue:#315EFB;--night:#2B2118;--night-2:#C6CBDE;--night-line:rgb(255 255 255 / 0.16);--measure:78rem;--gutter:clamp(1rem,4vw,3rem)}
*,*::before,*::after{box-sizing:border-box}body{margin:0;background:var(--paper);color:var(--ink);font:400 1rem/1.5 "Inter",system-ui,-apple-system,"Segoe UI",sans-serif;-webkit-font-smoothing:antialiased;overflow-wrap:break-word}h1,h2,p,ul{margin:0}a{color:inherit}:focus-visible{outline:3px solid var(--hue);outline-offset:2px}
.wrap{width:100%;max-width:var(--measure);margin-inline:auto;padding-inline:var(--gutter)}
.skip{position:absolute;left:8px;top:-60px;z-index:100;padding:10px 14px;background:var(--ink);color:var(--paper);border-radius:8px}.skip:focus{top:8px}
.fbar{background:var(--night);color:var(--night-2);font-size:.75rem}.fbar .wrap{display:flex;align-items:center;justify-content:space-between;gap:.25rem 1rem;min-height:44px;flex-wrap:wrap;padding-block:4px}
.hdr{position:sticky;top:0;z-index:40;background:var(--paper);border-bottom:1px solid var(--line)}.hdr .wrap{display:flex;align-items:center;gap:2rem;min-height:64px}
.mark{display:inline-flex;align-items:center;gap:10px;min-height:44px;font-weight:600;font-size:1.25rem;letter-spacing:-.01em;text-decoration:none}.mark i{width:14px;height:14px;border-radius:3px;background:var(--hue)}
.hdr nav{display:flex;gap:.25rem;flex:1}.hdr nav a{display:inline-flex;align-items:center;min-height:64px;padding:0 12px;color:var(--ink-2);font-weight:500;text-decoration:none;white-space:nowrap}
.tape{border-bottom:1px solid var(--line);background:var(--paper)}.tape-in{display:flex;align-items:center;gap:1.5rem;min-height:34px}.tape-tag{font-weight:600;font-size:.75rem;letter-spacing:.08em;text-transform:uppercase;color:var(--ink-3)}
.page-head{padding-block:3rem 2rem;display:grid;gap:.75rem}.t-label{font-size:.75rem;line-height:1.45;color:var(--hue);font-weight:700;letter-spacing:.1em;text-transform:uppercase}
h1{font-size:2.5rem;line-height:1.25;font-weight:700;letter-spacing:-.02em;text-wrap:balance}
.standfirst{font-size:1.25rem;line-height:1.45;color:var(--ink-2);max-width:62ch}
.act{display:flex;flex-wrap:wrap;gap:.75rem;margin-top:.5rem}
.btn{display:inline-flex;align-items:center;justify-content:center;min-height:44px;padding:0 18px;border:1px solid var(--line-strong);border-radius:12px;background:var(--surface);color:var(--ink);font-weight:600;font-size:.9375rem;text-decoration:none}
.btn.primary{background:var(--hue);border-color:var(--hue);color:#fff}
.panel{background:var(--surface);border:1px solid var(--line);border-radius:16px;padding:1.5rem}
.contents{display:grid;gap:.75rem;margin-bottom:1.5rem}.contents h2,.help h2{font-size:1.25rem;line-height:1.25;font-weight:600}
.contents ul{list-style:none;padding:0;display:grid}.contents li{padding-block:1rem;border-bottom:1px solid var(--line);display:grid;gap:.15rem}.contents li:last-child{border-bottom:0;padding-bottom:0}.contents li strong{font-size:1.1rem}.contents li span{color:var(--ink-2);font-size:.92rem}
.help{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:1rem 2rem;align-items:center;padding-block:0 3rem}.help p{max-width:64ch;color:var(--ink-2);font-size:.92rem;margin-top:.25rem}.help a{display:inline-flex;align-items:center;min-height:44px;font-weight:600}
.foot{margin-top:2rem;border-top:1px solid var(--line);background:var(--surface)}.foot .wrap{display:flex;flex-wrap:wrap;gap:1.5rem 3rem;justify-content:space-between;padding-block:40px}
.foot h2{font-size:1rem}.foot p{max-width:72ch;color:var(--ink-3);font-size:.875rem;margin-top:.5rem}.foot nav{display:flex;gap:.5rem 1.5rem;flex-wrap:wrap;font-size:.875rem}.foot nav a{color:var(--ink-2);min-height:44px;padding-inline:4px;display:inline-flex;align-items:center}.foot .line{flex-basis:100%;color:var(--ink-3);font-size:.875rem}
.tabbar-m{display:none}
@media(max-width:760px){body{padding-bottom:calc(64px + env(safe-area-inset-bottom,0px))}.hdr nav{display:none}.help{grid-template-columns:minmax(0,1fr)}.help{gap:.4rem}
.tabbar-m{display:flex;position:fixed;left:0;right:0;bottom:0;z-index:60;padding:6px 8px calc(6px + env(safe-area-inset-bottom,0px));background:var(--surface);border-top:1px solid var(--line)}
.tabbar-m a{flex:1 1 0;min-width:0;min-height:52px;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:3px;border-radius:12px;color:var(--ink-3);text-decoration:none;font-size:.75rem;font-weight:600;letter-spacing:.04em}
.tabbar-m a svg{width:21px;height:21px;fill:none;stroke:currentColor;stroke-width:1.75;stroke-linecap:round;stroke-linejoin:round}}
</style></head><body>
<a class="skip" href="#main">Skip to content</a>
<div class="fbar"><div class="wrap"><span>Rulebook was formerly called Locked Free. The web address is unchanged.</span></div></div>
<header class="hdr"><div class="wrap"><a class="mark" href="/"><i aria-hidden="true"></i>Rulebook</a><nav aria-label="Rulebook"><a href="/calls/">Entries</a><a href="/screens/">Screens</a><a href="/record/">Record</a><a href="/practice/">Practice</a></nav></div></header>
<section class="tape" aria-label="Market tape — delayed quotes"><div class="wrap tape-in"><span class="tape-tag">Delayed quotes</span></div></section>
<main id="main"><div class="wrap"><section class="page-head" aria-labelledby="members-title"><p class="t-label">Members · Private research</p><h1 id="members-title">The market brief is for members.</h1><p class="standfirst">Access is invite-only. The entries and full paper record stay public, including the losses.</p><div class="act"><a class="btn primary" href="/record/">Read the public record</a><a class="btn" href="/practice/">Try Practice</a></div></section>
<section class="panel contents" aria-labelledby="members-content"><h2 id="members-content">Inside the membership</h2><ul><li><strong>Market brief</strong><span>Market breadth, sectors, scores and the paper book at the recorded close.</span></li><li><strong>Daily editions</strong><span>Dated observations and weekly notes, preserved as published.</span></li></ul></section>
<section class="help" aria-labelledby="help-title"><div><h2 id="help-title">Already a member?</h2><p>Use your approved email if a member sign-in prompt appears. If you still can’t enter, contact Rulebook for help.</p></div><a href="/about/#contact">Contact Rulebook</a></section></div></main>
<footer class="foot"><div class="wrap"><div><h2>Educational and paper-only.</h2><p>Rulebook is not investment advice or a research report, and nothing here is a recommendation to buy, sell or hold any security. It does not claim SEBI registration. No real money is placed. Simulated results are not real returns, and a short record cannot show whether a method works.</p></div><nav aria-label="Rulebook"><a href="/about/">About</a><a href="/method/">Method and glossary</a><a href="/status/">Data status</a><a href="/privacy/">Privacy</a><a href="/terms/">Terms</a><a href="mailto:ca.akkothari@askakshay.com">Contact</a></nav><p class="line">Rulebook · Paper study only. Simulated results are not real returns.</p></div></footer>
<nav class="tabbar-m" aria-label="Rulebook"><a href="/"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="4"/><path d="M12 3v2M12 19v2M3 12h2M19 12h2M5.6 5.6l1.4 1.4M17 17l1.4 1.4M18.4 5.6 17 7M7 17l-1.4 1.4"/></svg><span>Ledger</span></a><a href="/screens/"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 5h16M4 12h16M4 19h10"/><circle cx="19" cy="19" r="1.6"/></svg><span>Screens</span></a><a href="/calls/"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 4h11a2 2 0 0 1 2 2v14H7a2 2 0 0 1-2-2Z"/><path d="M5 16a2 2 0 0 1 2-2h11"/></svg><span>Entries</span></a><a href="/record/"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 19V5"/><path d="M4 15c3-2 5 1 8-1 2.4-1.6 4-1 6-2v6c-2 1-3.6.4-6 2-3 2-5-1-8 1"/></svg><span>Record</span></a><a href="/practice/"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="3.5"/></svg><span>Practice</span></a></nav>
</body></html>`, { status: 403, headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store', 'x-robots-tag': 'noindex' } });

/** The gate: null to let the request through, or the members-only response. */
export async function membersGate(req, env, fetcher = fetch) {
  const claims = await verifyAccess(req.headers.get('cf-access-jwt-assertion'), { team: env.ACCESS_TEAM_DOMAIN, aud: env.ACCESS_AUD, fetcher }).catch(() => null);
  return claims ? null : membersPage();
}
