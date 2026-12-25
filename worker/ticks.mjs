// /api/stream: trades pushed to open pages as they happen (25 Dec 2026).
//
// Why: every app polled for prices, every 5 to 12 seconds and through a short edge cache, so nothing on a page could move each second.
// One Durable Object now holds ONE connection to Yahoo Finance's public price stream and passes each new trade on to the pages that show
// that share, at most once a second per page. Pages keep their poll as the fallback: when the stream is down, closed or refused, prices
// refresh exactly as before.
//
// Rules this file keeps:
//   - A price is only ever a trade the source reported, with the source's own time. Nothing is interpolated or made up between trades.
//   - Older or future-dated trades are dropped, and a message without a valid price or time is ignored.
//   - No page is connected upstream when nobody is watching, and NSE shares ask for nothing while NSE is shut.
//   - Nothing about a visitor is stored. The object keeps the last trades in memory only.
import { marketActiveNow } from '../apps/tripwire/src/calendar.ts';

const UPSTREAM = 'https://streamer.finance.yahoo.com/?version=2';
export const FLUSH_MS = 1000, BEAT_MS = 10_000, MAX_SYMBOLS = 150, MAX_PAGES = 1500, MAX_UPSTREAM = 1200;
const EQUITY = /^[A-Z0-9&-]{1,20}$/;
// Instruments carry a caret, as on the chart routes. Only these are offered.
export const INSTRUMENTS = {
  '^NIFTY': '^NSEI', '^SENSEX': '^BSESN', '^BANKNIFTY': '^NSEBANK', '^INDIAVIX': '^INDIAVIX',
  '^GOLD': 'GC=F', '^SILVER': 'SI=F', '^BRENT': 'BZ=F', '^CRUDE': 'CL=F', '^USDINR': 'INR=X', '^BTC': 'BTC-USD',
};
const NSE_ONLY = new Set(['^NIFTY', '^SENSEX', '^BANKNIFTY', '^INDIAVIX']);
const BACK = new Map(Object.entries(INSTRUMENTS).map(([ours, theirs]) => [theirs, ours]));
/** Pure. Our name for a share or instrument → the source's, or null when it is not offered. */
export const toUpstream = (sym) => sym[0] === '^' ? INSTRUMENTS[sym] ?? null : EQUITY.test(sym) ? `${sym}.NS` : null;
export const fromUpstream = (id) => BACK.get(id) ?? (/\.NS$/.test(id) && EQUITY.test(id.slice(0, -3)) ? id.slice(0, -3) : null);
const nseHours = (sym) => sym[0] !== '^' || NSE_ONLY.has(sym);

/** Pure. A page's request → its clean list of names, or null when the message is not one. */
export function parseWatch(text) {
  if (typeof text !== 'string' || text.length > 4096) return null;
  let body; try { body = JSON.parse(text); } catch { return null; }
  if (!Array.isArray(body?.s)) return null;
  const out = new Set();
  for (const s of body.s) { if (typeof s === 'string' && toUpstream(s)) out.add(s); if (out.size === MAX_SYMBOLS) break; }
  return out;
}

/** Pure. The fields used here of one protobuf PricingData message: id, price, time (ms) and the change on the day. */
export function decodePricing(bytes) {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const out = {}; let i = 0;
  const varint = () => { let v = 0n, shift = 0n; for (;;) { if (i >= bytes.length || shift > 63n) throw Error('truncated'); const b = bytes[i++]; v |= BigInt(b & 127) << shift; if (b < 128) return v; shift += 7n; } };
  while (i < bytes.length) {
    const tag = Number(varint()), field = tag >> 3, wire = tag & 7;
    if (wire === 0) { const v = varint(); if (field === 3) out.time = Number((v >> 1n) ^ -(v & 1n)); }
    else if (wire === 1) i += 8;
    else if (wire === 2) { const n = Number(varint()); if (i + n > bytes.length) throw Error('truncated'); if (field === 1) out.id = new TextDecoder().decode(bytes.subarray(i, i + n)); i += n; }
    else if (wire === 5) { if (i + 4 > bytes.length) throw Error('truncated'); const v = view.getFloat32(i, true); i += 4; if (field === 2) out.price = v; else if (field === 12) out.change = v; }
    else throw Error('wire type');
  }
  if (i > bytes.length) throw Error('truncated');
  return out;
}

/** Pure. One upstream frame → [our name, price, previous close or null, trade time in seconds], or null. */
export function toTick(frame, now = Date.now()) {
  try {
    let b64 = frame; if (typeof frame !== 'string') return null;
    if (frame[0] === '{') { const j = JSON.parse(frame); if (j.type !== 'pricing') return null; b64 = j.message; }
    const p = decodePricing(Uint8Array.from(atob(b64), (c) => c.charCodeAt(0)));
    const sym = p.id && fromUpstream(p.id); if (!sym) return null;
    if (!(p.price > 0) || !(p.time > 1e12) || p.time > now + 2000) return null;
    // Prices travel as 32-bit floats: put back the paise (or the four places of a currency) they were quoted in.
    const dp = sym === '^USDINR' ? 4 : 2, round = (v) => Number(v.toFixed(dp));
    const prev = Number.isFinite(p.change) ? round(p.price - p.change) : null;
    return [sym, round(p.price), prev > 0 ? prev : null, Math.floor(p.time / 1000)];
  } catch { return null; }
}

/** Our own pages and their review copies. A browser always sends Origin on a WebSocket, so other sites cannot spend this connection. */
export const allowedOrigin = (o) => /^https:\/\/([a-z0-9-]+\.)?askakshay\.com$/.test(o || '') || /^https:\/\/(alpha|radar|tripwire|lockedfree)-preview\.[a-z0-9-]+\.workers\.dev$/.test(o || '');

/** The route. Another app's Worker passes the request here untouched over its service binding. */
export async function tickStream(request, env, limitKey) {
  const no = (error, status) => new Response(JSON.stringify({ ok: false, error }), { status, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' } });
  if ((request.headers.get('upgrade') || '').toLowerCase() !== 'websocket') return no('this address streams prices over a WebSocket', 426);
  if (!allowedOrigin(request.headers.get('origin'))) return no('not offered to this site', 403);
  if (!env.TICKS) return no('the stream is not set up here', 503);
  if (env.TICK_LIMIT && limitKey) { const { success } = await env.TICK_LIMIT.limit({ key: limitKey(request) }); if (!success) return no('too many connections', 429); }
  return env.TICKS.get(env.TICKS.idFromName('market')).fetch(request);
}

export class Ticks {
  constructor(state, env) {
    this.env = env; this.pages = new Map(); this.last = new Map(); this.asked = new Set();
    this.up = null; this.heard = 0; this.fails = 0; this.retryAt = 0; this.timer = null; this.beatAt = 0; this.dialing = false;
  }
  async fetch() {
    if (this.pages.size >= MAX_PAGES) return new Response('full', { status: 503 });
    const pair = new WebSocketPair(), ws = pair[1];
    ws.accept();
    this.pages.set(ws, { syms: new Set(), sent: new Map(), since: Date.now(), n: 0 });
    ws.addEventListener('message', (e) => this.watch(ws, e.data));
    const gone = () => { this.pages.delete(ws); if (!this.pages.size) this.sleep(); };
    ws.addEventListener('close', gone); ws.addEventListener('error', gone);
    this.timer ??= setInterval(() => this.turn(), FLUSH_MS);
    return new Response(null, { status: 101, webSocket: pair[0] });
  }
  watch(ws, data) {
    const page = this.pages.get(ws); if (!page) return;
    const now = Date.now(); if (now - page.since > 60_000) { page.since = now; page.n = 0; }
    const syms = ++page.n > 90 ? null : parseWatch(data);
    if (!syms) { try { ws.close(1008, 'bad request'); } catch { /* gone */ } this.pages.delete(ws); if (!this.pages.size) this.sleep(); return; }
    page.syms = syms; this.turn(ws);
  }
  /** What is worth asking the source for now: NSE names only while NSE trades. */
  wanted(now = Date.now()) {
    const nse = marketActiveNow(now), out = new Set();
    for (const { syms } of this.pages.values()) for (const s of syms) if ((nse || !nseHours(s)) && out.size < MAX_UPSTREAM) out.add(s);
    return out;
  }
  /** Once a second: keep the upstream in step, then send each page the trades it has not seen. */
  turn(only) {
    const now = Date.now(), want = this.wanted(now);
    if (!want.size) this.hangUp(); else if (!this.up) void this.dial(now); else this.sync(want);
    // The source can go quiet without closing. Thirty silent seconds with live names asked for is a dead line.
    if (this.up && now - this.heard > 30_000) { this.hangUp(); this.retryAt = now + 1000; }
    const beat = !only && now - this.beatAt >= BEAT_MS; if (beat) this.beatAt = now;
    for (const [ws, page] of only ? [[only, this.pages.get(only)]] : this.pages) {
      const rows = [];
      for (const s of page.syms) { const t = this.last.get(s); if (t && page.sent.get(s) !== t) { page.sent.set(s, t); rows.push(t); } }
      if (!rows.length && !beat && !only) continue;
      try { ws.send(JSON.stringify({ up: !!this.up && now - this.heard < 20_000, t: rows })); } catch { this.pages.delete(ws); }
    }
    if (!this.pages.size) this.sleep();
  }
  sync(want) {
    const send = (kind, list) => { if (list.length) try { this.up.send(JSON.stringify({ [kind]: list.map(toUpstream) })); } catch { this.hangUp(); } };
    send('subscribe', [...want].filter((s) => !this.asked.has(s))); if (!this.up) return;
    send('unsubscribe', [...this.asked].filter((s) => !want.has(s))); this.asked = want;
  }
  async dial(now) {
    if (this.dialing || now < this.retryAt) return;
    this.dialing = true;
    try {
      const res = await fetch(UPSTREAM, { headers: { Upgrade: 'websocket' }, signal: AbortSignal.timeout(8000) });
      const up = res.webSocket; if (!up) throw Error(`stream ${res.status}`);
      up.accept(); this.up = up; this.asked = new Set(); this.heard = Date.now();
      const lost = () => { if (this.up === up) { this.up = null; this.later(); } };
      up.addEventListener('message', (e) => {
        const tick = toTick(e.data); if (!tick) return;
        this.heard = Date.now(); this.fails = 0;
        const old = this.last.get(tick[0]);
        if (old && (tick[3] < old[3] || (tick[3] === old[3] && tick[1] === old[1]))) return;
        this.last.set(tick[0], tick);
      });
      up.addEventListener('close', lost); up.addEventListener('error', lost);
      if (this.pages.size) this.sync(this.wanted()); else this.hangUp();
    } catch (e) { console.log('price stream', String(e?.message || e).slice(0, 120)); this.later(); }
    finally { this.dialing = false; }
  }
  later() { this.fails++; this.retryAt = Date.now() + Math.min(60_000, 1000 * 2 ** Math.min(this.fails, 6)); }
  hangUp() { const up = this.up; this.up = null; this.asked = new Set(); if (up) try { up.close(1000, 'idle'); } catch { /* gone */ } }
  sleep() { this.hangUp(); clearInterval(this.timer); this.timer = null; this.last.clear(); }
}
