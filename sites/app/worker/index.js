/* SitOut private preview. Fail closed: every request needs a valid Cloudflare Access token for this app's own audience,
   checked with the same verifier the Rulebook members' area uses. Until ACCESS_TEAM_DOMAIN and ACCESS_AUD are set, and
   Access is switched on for this Worker, every request gets a 403. Nothing here writes, stores or forwards anything. */
import { verifyAccess } from '../../../apps/lockedfree/members.js';

const closed = (why) => new Response(`<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex,nofollow"><title>Private preview</title></head>
<body style="font:16px/1.5 system-ui,sans-serif;max-width:32rem;margin:15vh auto;padding:0 20px;color:#14161a;background:#F7F7F4"><p style="font:12px monospace;letter-spacing:.08em;text-transform:uppercase;color:#6b6f76">Private preview</p><h1 style="font-size:22px">This preview is not open</h1><p>${why}</p></body></html>`,
  { status: 403, headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store', 'x-robots-tag': 'noindex, nofollow, noarchive' } });

export default {
  async fetch(req, env) {
    if (!env.ACCESS_TEAM_DOMAIN || !env.ACCESS_AUD) return closed('Sign-in for this preview has not been switched on yet.');
    const claims = await verifyAccess(req.headers.get('cf-access-jwt-assertion'), { team: env.ACCESS_TEAM_DOMAIN, aud: env.ACCESS_AUD }).catch(() => null);
    if (!claims) return closed('Sign in through Cloudflare Access to open it.');
    const res = await env.ASSETS.fetch(req);
    const out = new Response(res.body, res);
    out.headers.set('x-robots-tag', 'noindex, nofollow, noarchive');
    return out;
  },
};
