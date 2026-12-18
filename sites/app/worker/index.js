/* Writbook private deploy. Fail closed: every path answers with the locked page until the visitor signs in with the
   owner's password, which lives only in the Worker secret WRITBOOK_PASSWORD (set by the owner in the Cloudflare dashboard).
   With the secret unset, or shorter than 12 characters, nobody can sign in at all. A signed-in visitor holds a 30-day
   session cookie signed with a key derived from the password, so changing the password signs everyone out.
   Failed sign-ins are limited per address. Nothing here stores the password or anything a visitor types. */
import { parseEvent } from '../src/lib/telemetry.ts';

const COOKIE = 'wb_session';
const SESSION_DAYS = 30;
const MIN_LEN = 12;
const MAX_FAILS = 5;            // failed sign-ins allowed per address ...
const FAIL_WINDOW_S = 15 * 60;  // ... in this many seconds
const enc = new TextEncoder();
const NOINDEX = 'noindex, nofollow, noarchive';

const hex = (buf) => [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');
const sameText = (a, b) => {
  if (typeof a !== 'string' || typeof b !== 'string' || a.length !== b.length) return false;
  let d = 0;
  for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return d === 0;
};
async function hmac(keyText, msg) {
  const key = await crypto.subtle.importKey('raw', enc.encode(keyText), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  return hex(await crypto.subtle.sign('HMAC', key, enc.encode(msg)));
}
const sessionKey = (pw) => `writbook-session-v1|${pw}`;
export const lockOpen = (env) => typeof env.WRITBOOK_PASSWORD === 'string' && env.WRITBOOK_PASSWORD.length >= MIN_LEN;

async function makeSession(pw, now = Date.now()) {
  const exp = Math.floor(now / 1000) + SESSION_DAYS * 86400;
  return `${exp}.${await hmac(sessionKey(pw), `s|${exp}`)}`;
}
async function validSession(pw, value, now = Date.now()) {
  if (!value) return false;
  const [exp, sig] = value.split('.');
  if (!/^\d{9,11}$/.test(exp || '') || !/^[0-9a-f]{64}$/.test(sig || '')) return false;
  if (Number(exp) <= Math.floor(now / 1000)) return false;
  return sameText(sig, await hmac(sessionKey(pw), `s|${exp}`));
}
function readCookie(req, name) {
  for (const part of (req.headers.get('cookie') || '').split(';')) {
    const i = part.indexOf('=');
    if (i > 0 && part.slice(0, i).trim() === name) return part.slice(i + 1).trim();
  }
  return '';
}
const safeNext = (v) => (typeof v === 'string' && v.startsWith('/') && !v.startsWith('//') && !v.includes('\\') && v.length < 512 ? v : '/');
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

function locked(note, status = 401, next = '/') {
  const form = note.form === false ? '' : `<form method="post" action="/__login"><input type="hidden" name="next" value="${esc(next)}">
<label for="pw" style="display:block;font-size:14px;margin:18px 0 6px">Password</label>
<input id="pw" name="password" type="password" autocomplete="current-password" required autofocus style="width:100%;box-sizing:border-box;font:16px system-ui;padding:12px;border:1px solid #c9cbc4;border-radius:10px;background:#fff">
<button type="submit" style="margin-top:14px;width:100%;font:600 16px system-ui;padding:12px;border:0;border-radius:10px;background:#14161a;color:#F7F7F4">Open Writbook</button></form>`;
  const body = `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex,nofollow"><title>Writbook · Private</title></head>
<body style="font:16px/1.5 system-ui,sans-serif;max-width:26rem;margin:15vh auto;padding:0 20px;color:#14161a;background:#F7F7F4"><p style="font:12px monospace;letter-spacing:.08em;text-transform:uppercase;color:#6b6f76">Writbook · Private</p><h1 style="font-size:22px;margin:0">${esc(note.title)}</h1><p style="color:#3b3f46">${esc(note.text)}</p>${form}</body></html>`;
  return new Response(body, {
    status,
    headers: {
      'content-type': 'text/html; charset=utf-8',
      'cache-control': 'no-store',
      'x-robots-tag': NOINDEX,
      'content-security-policy': "default-src 'none'; style-src 'unsafe-inline'; form-action 'self'; frame-ancestors 'none'; base-uri 'none'",
      'referrer-policy': 'no-referrer',
      'x-content-type-options': 'nosniff',
    },
  });
}
const CLOSED = { title: 'Writbook is closed', text: 'The owner has not switched on sign-in yet.', form: false };
const SIGN_IN = { title: 'Sign in to Writbook', text: 'This is a private copy. Only the owner can open it.' };
const WRONG = { title: 'Sign in to Writbook', text: 'That password did not work.' };
const SLOW = { title: 'Too many tries', text: 'Sign-in is paused for this address. Try again in 15 minutes.', form: false };

/* Failed sign-ins per address, kept in the data centre's cache (no storage service needed). The address is hashed. */
const cacheStore = () => globalThis.caches?.default;
async function failKey(req) {
  const ip = req.headers.get('cf-connecting-ip') || 'unknown';
  return `https://writbook-lock.internal/fails/${await hmac('writbook-fails', ip)}`;
}
async function failCount(req) {
  const c = cacheStore(); if (!c) return 0;
  const hit = await c.match(await failKey(req));
  return hit ? Number(await hit.text()) || 0 : 0;
}
async function addFail(req, n) {
  const c = cacheStore(); if (!c) return;
  await c.put(await failKey(req), new Response(String(n + 1), { headers: { 'cache-control': `max-age=${FAIL_WINDOW_S}` } }));
}
async function clearFails(req) {
  const c = cacheStore(); if (!c) return;
  await c.delete(await failKey(req));
}

async function login(req, env, url) {
  if (req.method !== 'POST') return new Response(null, { status: 303, headers: { location: '/', 'cache-control': 'no-store' } });
  const origin = req.headers.get('origin');
  if (origin && origin !== url.origin) return locked(SIGN_IN, 403);
  let form;
  try { form = await req.formData(); } catch { return locked(SIGN_IN, 400); }
  const next = safeNext(form.get('next'));
  if (!lockOpen(env)) return locked(CLOSED, 403);
  const fails = await failCount(req);
  if (fails >= MAX_FAILS) return locked(SLOW, 429);
  const given = String(form.get('password') || '');
  const pw = env.WRITBOOK_PASSWORD;
  const ok = given.length > 0 && given.length <= 256 && sameText(await hmac(sessionKey(pw), `p|${given}`), await hmac(sessionKey(pw), `p|${pw}`));
  if (!ok) { await addFail(req, fails); return locked(WRONG, 401, next); }
  await clearFails(req);
  return new Response(null, {
    status: 303,
    headers: {
      location: next,
      'cache-control': 'no-store',
      'set-cookie': `${COOKIE}=${await makeSession(pw)}; Path=/; Max-Age=${SESSION_DAYS * 86400}; HttpOnly; Secure; SameSite=Lax`,
    },
  });
}

export default {
  async fetch(req, env) {
    const url = new URL(req.url);
    if (url.pathname === '/__logout') {
      return new Response(null, { status: 303, headers: { location: '/', 'cache-control': 'no-store', 'set-cookie': `${COOKIE}=; Path=/; Max-Age=0; HttpOnly; Secure; SameSite=Lax` } });
    }
    if (url.pathname === '/__login') return login(req, env, url);
    if (!lockOpen(env)) return locked(CLOSED, 403);
    if (!(await validSession(env.WRITBOOK_PASSWORD, readCookie(req, COOKIE)))) {
      return locked(SIGN_IN, 401, safeNext(url.pathname + url.search));
    }
    if (url.pathname === '/api/t') {
      // Private counts: one log line per accepted event, with nothing else from the request.
      if (req.method !== 'POST') return new Response(null, { status: 405 });
      const ev = parseEvent(await req.text());
      if (!ev) return new Response(null, { status: 400 });
      console.log(JSON.stringify({ sitout: ev.t, r: ev.r, b: ev.b, ...(ev.t === 'error' ? { m: ev.m } : {}) }));
      return new Response(null, { status: 204, headers: { 'cache-control': 'no-store' } });
    }
    const res = await env.ASSETS.fetch(req);
    const out = new Response(res.body, res);
    out.headers.set('x-robots-tag', NOINDEX);
    out.headers.set('cache-control', 'private, no-store');
    return out;
  },
};
