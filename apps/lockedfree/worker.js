import { RESEARCH_PATH, researchBrief } from '../../worker/research-brief.mjs';
// Rulebook Worker: static assets plus two routes. POST /api/subscribe stores an email and consent in a SQLite Durable Object; GET /api/health.
// No prices, no accounts, no tracking. Nothing is sent by email from here. Admin export needs the ADMIN_TOKEN secret and is off without it.
import { DurableObject } from 'cloudflare:workers';
import { relayMarketTicker } from '../../worker/market-ticker.mjs';
import { relayStream } from '../../worker/stream-relay.mjs';
import { relayNse } from '../../worker/nse.mjs';
import { priceHistory } from '../../worker/price-history.mjs';
import { bothPositions } from '../../worker/positions.mjs';
const SYM = /^[A-Z0-9&-]{1,20}$/;
export const INDEX = { NIFTY: '^NSEI', BANKNIFTY: '^NSEBANK', SENSEX: '^BSESN', NIFTYIT: '^CNXIT', NIFTYPHARMA: '^CNXPHARMA', INDIAVIX: '^INDIAVIX',
  /* sector indices for the home live board; an unrecognised ticker simply comes back missing and its tile shows a dash */
  NIFTYFIN: '^CNXFIN', NIFTYAUTO: '^CNXAUTO', NIFTYFMCG: '^CNXFMCG', NIFTYMETAL: '^CNXMETAL', NIFTYENERGY: '^CNXENERGY', NIFTYREALTY: '^CNXREALTY', NIFTYINFRA: '^CNXINFRA' };
export const yahooSymbol = (s) => (INDEX[s] ?? (SYM.test(s) ? `${s}.NS` : null));
/** Pure. One quote from Yahoo's chart payload; null when any required field is missing (a missing price is never replaced by a guess). */
export function parseQuote(j) {
  const m = j?.chart?.result?.[0]?.meta; if (!m || typeof m.regularMarketPrice !== 'number') return null; const n = (x) => (typeof x === 'number' && Number.isFinite(x) ? x : null);
  return { px: m.regularMarketPrice, prev: n(m.chartPreviousClose) ?? n(m.previousClose), t: n(m.regularMarketTime), hi: n(m.regularMarketDayHigh), lo: n(m.regularMarketDayLow) };
}
/** Pure. Daily candles as [{t: 'YYYY-MM-DD' (India date), o, h, l, c, v (volume or null)}]. A day missing any of the four prices is dropped, never filled. */
export function parseChart(j) {
  const r = j?.chart?.result?.[0]; const ts = r?.timestamp, q = r?.indicators?.quote?.[0]; if (!Array.isArray(ts) || !q || !Array.isArray(q.close)) return [];
  const ok = (x) => typeof x === 'number' && Number.isFinite(x); const rd = (x) => Math.round(x * 100) / 100; const out = [];
  for (let i = 0; i < ts.length; i++) { const o = q.open?.[i], h = q.high?.[i], l = q.low?.[i], c = q.close[i]; if (ok(o) && ok(h) && ok(l) && ok(c)) out.push({ t: new Date((ts[i] + 19800) * 1000).toISOString().slice(0, 10), o: rd(o), h: rd(h), l: rd(l), c: rd(c), v: ok(q.volume?.[i]) ? Math.round(q.volume[i]) : null }); } return out;
}
/** Pure. The latest session's line, as the family's chart reads it: { t (epoch seconds), c, prev }. A minute without a close is left out; under two points there is no line. */
export function parseSession(j) {
  const r = j?.chart?.result?.[0], ts = r?.timestamp, c = r?.indicators?.quote?.[0]?.close, prev = r?.meta?.chartPreviousClose ?? r?.meta?.previousClose; if (!Array.isArray(ts) || !Array.isArray(c)) return null;
  const out = { t: [], c: [], prev: typeof prev === 'number' && prev > 0 ? prev : null };
  ts.forEach((t, i) => { if (typeof t === 'number' && typeof c[i] === 'number' && Number.isFinite(c[i]) && c[i] > 0) { out.t.push(t); out.c.push(Math.round(c[i] * 100) / 100); } });
  return out.t.length > 1 ? out : null;
}
async function yahoo(ysym, range, interval, ttl) {
  const period = range === 'max' ? `period1=0&period2=${Math.floor(Date.now() / 86400000) * 86400 + 86400}` : `range=${range}`;
  const url = `https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(ysym)}?${period}&interval=${interval}&includePrePost=false`; const cache = caches.default, key = new Request(url);
  const hit = await cache.match(key); if (hit) return hit.json();
  // a hard deadline: the abort signal alone is not trusted to end a stalled connection, and an endpoint that hangs is worse than one that fails
  const res = await Promise.race([fetch(url, { headers: { 'user-agent': 'Mozilla/5.0 (compatible; rulebook-quotes/1.0)', accept: 'application/json' }, signal: AbortSignal.timeout(5000) }), new Promise((_, rej) => setTimeout(() => rej(new Error('upstream timeout')), 5500))]); if (!res.ok) throw new Error(`upstream ${res.status}`);
  const body = await res.text(); await cache.put(key, new Response(body, { headers: { 'cache-control': `public, max-age=${ttl}` } })); return JSON.parse(body);
}
const EMAIL = /^[^\s@]{1,64}@[^\s@]{1,190}\.[^\s@]{2,}$/, CONSENT = 'weekly-note-v1';
const SEC = { 'x-content-type-options': 'nosniff', 'strict-transport-security': 'max-age=31536000; includeSubDomains', 'cross-origin-opener-policy': 'same-origin', 'cache-control': 'no-store' };
const json = (o, status = 200) => new Response(JSON.stringify(o), { status, headers: { 'content-type': 'application/json; charset=utf-8', ...SEC } });
/** Pure. True when an Origin header names this host. "null" (sandboxed frames, some privacy modes) and malformed values are false. */
export function sameHost(origin, host) { try { return new URL(origin).host === host; } catch { return false; } }
/** Constant-time comparison of two strings: both are hashed first, so neither the length nor the first differing byte shows in the timing. */
export async function tokenMatches(given, expected) {
  const enc = new TextEncoder(); const [a, b] = await Promise.all([given, expected].map((x) => crypto.subtle.digest('SHA-256', enc.encode(x))));
  const x = new Uint8Array(a), y = new Uint8Array(b); let diff = 0; for (let i = 0; i < x.length; i++) diff |= x[i] ^ y[i]; return diff === 0;
}
const PENDING_MS = 30e3, WAIT_MS = 15e3, POLL_MS = 250;   // Brevo's request times out well inside WAIT_MS
export class Subscribers extends DurableObject {
  constructor(ctx, env) { super(ctx, env); ctx.storage.sql.exec('CREATE TABLE IF NOT EXISTS subs (email TEXT PRIMARY KEY, consent TEXT NOT NULL, at TEXT NOT NULL)'); ctx.storage.sql.exec('CREATE TABLE IF NOT EXISTS doi (email TEXT PRIMARY KEY, at TEXT NOT NULL)'); if (!ctx.storage.sql.exec("SELECT 1 FROM pragma_table_info('doi') WHERE name = 'status'").toArray().length) ctx.storage.sql.exec("ALTER TABLE doi ADD COLUMN status TEXT NOT NULL DEFAULT 'sent'"); }   // rows from before 28 Nov were sent
  // 24 Nov 2026: at most one confirmation email per address per day. Without this, anyone could submit a victim's address again and again and flood their inbox (and burn the sender's reputation).
  // 28 Nov 2026: the slot is RESERVED in the same synchronous step that checks it (sql.exec does not yield), so simultaneous
  // requests for one address cannot all pass the check while the first email is still with Brevo. A refused send releases it.
  // 28 Nov 2026 (Codex review on #154): a reserved slot is 'pending' until Brevo accepts the send, then 'sent'. A second request
  // that arrives while the first is still pending is told only what actually happened (it waits for the outcome), so no
  // caller hears "check your inbox" for an email that was never sent. A pending slot older than PENDING_MS (a crashed request)
  // can be taken again.
  reserveConfirm(email, now) {
    const r = this.ctx.storage.sql.exec('SELECT at, status FROM doi WHERE email = ?', email).toArray()[0];
    const age = r ? Date.parse(now) - Date.parse(r.at) : Infinity;
    if (r && r.status === 'sent' && age < 864e5) return { ok: false, state: 'sent' };
    if (r && r.status === 'pending' && age < PENDING_MS) return { ok: false, state: 'pending' };
    this.ctx.storage.sql.exec("INSERT OR REPLACE INTO doi (email, at, status) VALUES (?, ?, 'pending')", email, now);
    return { ok: true, prev: r && r.status === 'sent' ? r.at : null };
  }
  markSent(email) { this.ctx.storage.sql.exec("UPDATE doi SET status = 'sent' WHERE email = ?", email); return true; }
  releaseConfirm(email, prev) { if (prev) this.ctx.storage.sql.exec("INSERT OR REPLACE INTO doi (email, at, status) VALUES (?, ?, 'sent')", email, prev); else this.ctx.storage.sql.exec('DELETE FROM doi WHERE email = ?', email); return true; }
  confirmState(email) { return this.ctx.storage.sql.exec('SELECT at, status FROM doi WHERE email = ?', email).toArray()[0] ?? null; }
  add(email, consent, at) { this.ctx.storage.sql.exec('INSERT OR IGNORE INTO subs (email, consent, at) VALUES (?, ?, ?)', email, consent, at); return true; }
  all() { return this.ctx.storage.sql.exec('SELECT email, consent, at FROM subs ORDER BY at').toArray(); }
  restore(rows) { let n = 0; for (const r of rows) { this.ctx.storage.sql.exec('INSERT OR IGNORE INTO subs (email, consent, at) VALUES (?, ?, ?)', r.email, r.consent, r.at); n++; } return n; }
  remove(email) { this.ctx.storage.sql.exec('DELETE FROM subs WHERE email = ?', email); this.ctx.storage.sql.exec('DELETE FROM doi WHERE email = ?', email); return true; }
}
import { isMembersPath, membersGate } from './members.js';
export default {
  async fetch(req, env, ctx) {
    const url = new URL(req.url);
    if (url.pathname === RESEARCH_PATH) return researchBrief(req);
    if (isMembersPath(url.pathname)) { const shut = await membersGate(req, env); if (shut) return shut; const r = await env.ASSETS.fetch(req); const h = new Headers(r.headers); h.set('cache-control', 'private, no-store'); h.set('x-robots-tag', 'noindex'); return new Response(r.body, { status: r.status, headers: h }); }
    // Alpha owns the screener and the company page for the askakshay family (owner's decision, 30 Nov 2026, docs/family/PLAN.md):
    // Rulebook's old addresses go there permanently, so bookmarks and shared links keep working.
    const stock = url.pathname.match(/^\/stock\/([^/]{1,40})\/?$/);
    if (stock) { let sym = ''; try { sym = decodeURIComponent(stock[1]).toUpperCase(); } catch { /* malformed: falls through to the screen */ }
      return Response.redirect(/^[A-Z0-9&-]{1,20}$/.test(sym) ? `https://alpha.askakshay.com/company/${encodeURIComponent(sym.replace(/&/g, '_'))}/` : 'https://alpha.askakshay.com/screen/', 301); }
    if (url.pathname === '/screener' || url.pathname === '/screener/') return Response.redirect(`https://alpha.askakshay.com/screen/${url.searchParams.get('sector') ? `?sector=${encodeURIComponent(url.searchParams.get('sector'))}` : ''}`, 301);
    if (url.pathname === '/api/market-ticker' || url.pathname === '/api/market-ticker/') {
      const r = await relayMarketTicker(req,env,ctx); const h = new Headers(r.headers);
      for (const [k,v] of Object.entries(SEC)) if (k !== 'cache-control') h.set(k,v);
      return new Response(r.body,{status:r.status,headers:h});
    }
    if (url.pathname === '/api/stream') return relayStream(req, env);       // pushed trades (worker/ticks.mjs)
    if (url.pathname.startsWith('/api/nse/')) return relayNse(req, env);    // NSE delayed layer (worker/nse.mjs), held by Alpha
    if (url.pathname === '/api/health') return json({ ok: true, at: new Date().toISOString() });
    if (url.pathname === '/api/subscribe' && req.method === 'POST') {
      const origin = req.headers.get('origin'); if (origin && !sameHost(origin, url.host)) return json({ error: 'Not allowed.' }, 403);   // "null" or a malformed Origin is refused, not a thrown exception
      if (env.SUBSCRIBE_LIMIT) { const ip = req.headers.get('cf-connecting-ip') || 'x'; const { success } = await env.SUBSCRIBE_LIMIT.limit({ key: ip }); if (!success) return json({ error: 'Too many tries. Wait a minute.' }, 429); }
      let form; try { form = await req.formData(); } catch { return json({ error: 'That did not look like a form.' }, 400); }
      const wantsHtml = (req.headers.get('accept') || '').includes('text/html'); const done = (delivery = 'registered') => (wantsHtml ? new Response(null, { status: 303, headers: { location: delivery === 'confirmation' ? '/#signup-confirm' : '/#signup-saved', ...SEC } }) : json({ ok: true, delivery }));
      if (String(form.get('website') || '')) return done();                                  // honeypot: look successful, store nothing
      const email = String(form.get('email') || '').trim().toLowerCase();
      if (!EMAIL.test(email) || email.length > 254) return json({ error: 'That email address does not look right.' }, 400);
      if (form.get('consent') !== CONSENT) return json({ error: 'Consent is needed to join the list.' }, 400);
      const opted=form.get('delivery')==='email-v1'; const stub=env.SUBSCRIBERS.get(env.SUBSCRIBERS.idFromName('main'));
      const now = new Date().toISOString(); await stub.add(email, CONSENT, now);
      if(opted && env.BREVO_API_KEY && Number(env.BREVO_LIST_ID)>0 && Number(env.BREVO_DOI_TEMPLATE_ID)>0){
        const failed=()=>wantsHtml?new Response(null,{status:303,headers:{location:'/#signup-retry',...SEC}}):json({error:'Your interest was recorded, but confirmation could not be requested. Please retry later.'},503);
        const slot=await stub.reserveConfirm(email, now);
        if(!slot.ok){
          if(slot.state==='sent') return done('confirmation');   // sent within the last day: same reply, no second email
          for(const until=Date.now()+WAIT_MS; Date.now()<until;){   // another request is sending right now: report its outcome, not a guess
            await new Promise(r=>setTimeout(r,POLL_MS)); const st=await stub.confirmState(email);
            if(st?.status==='sent' && Date.now()-Date.parse(st.at)<864e5) return done('confirmation');
            if(!st || st.status==='sent') break;   // released (deleted, or back to an older day's send): that send failed
            if(Date.now()-Date.parse(st.at)>=PENDING_MS) break;   // the sender vanished
          }
          return failed();
        }
        try { const r=await fetch('https://api.brevo.com/v3/contacts/doubleOptinConfirmation',{method:'POST',headers:{'api-key':env.BREVO_API_KEY,'content-type':'application/json'},body:JSON.stringify({email,includeListIds:[Number(env.BREVO_LIST_ID)],templateId:Number(env.BREVO_DOI_TEMPLATE_ID),redirectionUrl:'https://lockedfree.askakshay.com/#email-confirmed'}),signal:AbortSignal.timeout(8000)});
          if(r.ok){ await stub.markSent(email); return done('confirmation'); }
        } catch {}
        await stub.releaseConfirm(email, slot.prev);   // Brevo did not take it: the visitor can try again at once
        return failed();
      }
      return done();
    }
    if (url.pathname === '/api/subscribers' && env.ADMIN_TOKEN) {                           // owner export and deletion on request; off unless the secret is set
      if (!(await tokenMatches(req.headers.get('authorization') || '', 'Bearer ' + env.ADMIN_TOKEN))) return json({ error: 'No.' }, 401);
      const stub = env.SUBSCRIBERS.get(env.SUBSCRIBERS.idFromName('main')); if (req.method === 'DELETE') { let data; try { data = await req.json(); } catch { return json({ error: 'Send the email in the request body.' }, 400); } const address = String(data?.email || '').trim().toLowerCase(); if (!EMAIL.test(address) || address.length > 254) return json({ error: 'Invalid email.' }, 400); await stub.remove(address); return json({ ok: true }); }
      if (req.method === 'PUT') { let b; try { b = await req.json(); } catch { return json({ error: 'Bad JSON.' }, 400); } const rows = Array.isArray(b?.rows) ? b.rows : []; if (rows.length > 20000 || !rows.every((r) => typeof r?.email === 'string' && EMAIL.test(r.email) && r.email.length <= 254 && r.consent === CONSENT && typeof r.at === 'string')) return json({ error: 'Rows rejected: every row needs a valid email, the current consent text and a time.' }, 400); return json({ ok: true, restored: await stub.restore(rows) }); }
      return json({ rows: await stub.all() });
    }
    if (url.pathname === '/api/position') return bothPositions(req, env, ctx, 'Rulebook', SEC);   // both paper books (31 Dec 2026)
    if (url.pathname === '/api/quotes' || url.pathname === '/api/chart' || url.pathname === '/api/intraday') {
      if (env.QUOTE_LIMIT) { const ip = req.headers.get('cf-connecting-ip') || 'x'; const { success } = await env.QUOTE_LIMIT.limit({ key: ip }); if (!success) return json({ error: 'Too many requests.' }, 429); }
      const q = url.searchParams.get('s') || ''; if (q.length > 800) return json({ error: 'Too long.' }, 400);
      if (url.pathname === '/api/chart') { const full = await priceHistory(req, ctx, { headers: SEC }); if (full) return full; const y = yahooSymbol(q.toUpperCase()); if (!y) return json({ error: 'Bad symbol.' }, 400); try { return json({ ok: true, source: 'Yahoo Finance, delayed and unofficial', points: parseChart(await yahoo(y, 'max', '1d', 900)) }); } catch (e) { return json({ ok: false, error: 'Upstream unavailable.' }, 502); } }
      if (url.pathname === '/api/intraday') {                                                // one share's latest session in five-minute closes: the chart's 1D
        const s = q.toUpperCase().trim(), y = yahooSymbol(s); if (!y) return json({ error: 'Bad symbol.' }, 400);
        try { const line = parseSession(await yahoo(y, '1d', '5m', 60)); return json({ ok: !!line, source: 'Yahoo Finance, delayed and unofficial', quotes: line ? { [s]: line } : {}, missing: line ? [] : [s] }); } catch { return json({ ok: false, error: 'Upstream unavailable.' }, 502); }
      }
      const syms = [...new Set(q.toUpperCase().split(',').map((x) => x.trim()).filter(Boolean))]; if (!syms.length || syms.length > 40 || syms.some((x) => !yahooSymbol(x))) return json({ error: 'Between 1 and 40 valid symbols.' }, 400);
      const got = await Promise.allSettled(syms.map(async (x) => [x, parseQuote(await yahoo(yahooSymbol(x), '1d', '1m', 10))])); const quotes = {}, missing = [];
      got.forEach((g, i) => { if (g.status === 'fulfilled' && g.value[1]) quotes[syms[i]] = g.value[1]; else missing.push(syms[i]); });
      if (!Object.keys(quotes).length) return json({ ok: false, error: 'No quotes available from the upstream source.', missing }, 502);
      return json({ ok: true, fetched_at: new Date().toISOString(), source: 'Yahoo Finance, delayed and unofficial', quotes, missing });
    }
    if (url.pathname.startsWith('/api/')) return json({ error: 'Not found.' }, 404);
    return env.ASSETS.fetch(req);
  },
};
