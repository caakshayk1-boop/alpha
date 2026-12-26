// NSE's free MCP servers as a delayed live layer (26 Dec 2026).
//
// What it is: two public MCP servers run by the National Stock Exchange (listed at nseindia.com/nse-mcp). No key, no sign-up.
//   eod   https://mcp.nseindia.in/bhavcopy/cm/mcp   end-of-day bhavcopy, about five years, final after the close
//   live  https://mcp.nseindia.in/cmmkt/mcp         cash-market intraday, delayed 1 to 3 minutes, no ticks, no order book
// NSE's own words: informational only, "not meant for real-time trading, investment advice or commercial products", no
// re-distribution or commercial use. So everything this file serves says "NSE, delayed 1–3 min", and none of it feeds a ledger:
// the nightly ledgers stay the only record of entries, exits and P&L.
//
// Rules this file keeps:
//   - Alpha's Worker is the only caller of NSE. Tripwire, Rulebook and Radar relay to it (relayNse), so one cache serves all four.
//   - Every answer is cached at the edge (intraday 60 s, end-of-day 6 h), and concurrent misses share one upstream call.
//   - A failed call never throws to a page: it answers ok:false, or the last good copy marked stale.
//   - Only GET. Nothing about a visitor is sent to NSE or kept.

export const NSE = {
  eod: 'https://mcp.nseindia.in/bhavcopy/cm/mcp',
  live: 'https://mcp.nseindia.in/cmmkt/mcp',
};
export const LABEL = Object.freeze({ source: 'NSE', delay: 'delayed 1–3 min', terms: 'NSE data for information only, not for trading or commercial use' });
const PROTOCOL = '2025-03-26';
const CACHE_ORIGIN = 'https://alpha.askakshay.com/__nse_v1';
const TIMEOUT_MS = 8000;

// A promise must never outlive the request that made it (Workers refuses to settle it in another request), so only plain
// strings are kept across requests: the open session ids. Pending work is shared only inside one request, keyed by its ctx.
const sids = new Map();                 // server -> session id ('' when the server issues none)
const perRequest = new WeakMap();       // ctx -> { sessions: Map<server, Promise>, inflight: Map<key, Promise> }
const NO_CTX = {};
function scope(ctx) {
  const k = ctx && typeof ctx === 'object' ? ctx : NO_CTX;
  let s = perRequest.get(k);
  if (!s) { s = { sessions: new Map(), inflight: new Map() }; perRequest.set(k, s); }
  return s;
}

/** Pure. An MCP HTTP answer (JSON or an SSE stream of JSON) -> the JSON-RPC message, or null. */
export function parseRpc(text) {
  if (typeof text !== 'string' || !text) return null;
  const data = text.split(/\r?\n/).filter((l) => l.startsWith('data:')).map((l) => l.slice(5).trim());
  for (const chunk of data.length ? data.reverse() : [text]) {
    try { const m = JSON.parse(chunk); if (m && (m.result !== undefined || m.error !== undefined)) return m; } catch { /* next */ }
  }
  return null;
}

/** Pure. A tools/call result -> plain data: structuredContent when given, else the text parts read as JSON when they are JSON. */
export function toolData(result) {
  if (!result || typeof result !== 'object') return null;
  if (result.structuredContent !== undefined) return result.structuredContent;
  const texts = (result.content || []).filter((c) => c && c.type === 'text').map((c) => c.text);
  if (!texts.length) return null;
  const parsed = texts.map((t) => { try { return JSON.parse(t); } catch { return t; } });
  return parsed.length === 1 ? parsed[0] : parsed;
}

async function post(server, body, sid, fetcher) {
  const headers = { 'content-type': 'application/json', accept: 'application/json, text/event-stream', 'mcp-protocol-version': PROTOCOL };
  if (sid) headers['mcp-session-id'] = sid;
  const r = await fetcher(NSE[server], { method: 'POST', headers, body: JSON.stringify(body), signal: AbortSignal.timeout(TIMEOUT_MS) });
  const text = await r.text();
  return { status: r.status, sid: r.headers.get('mcp-session-id'), msg: parseRpc(text), text };
}

async function openSession(server, fetcher) {
  const init = await post(server, { jsonrpc: '2.0', id: 1, method: 'initialize', params: { protocolVersion: PROTOCOL, capabilities: {}, clientInfo: { name: 'askakshay', version: '1.0' } } }, null, fetcher);
  if (init.status >= 400 || !init.msg || init.msg.error) throw new Error(`initialize ${init.status}`);
  const sid = init.sid || '';
  await post(server, { jsonrpc: '2.0', method: 'notifications/initialized' }, sid, fetcher).catch(() => {});
  return sid;
}

async function sessionId(server, fetcher, ctx) {
  if (sids.has(server)) return sids.get(server);
  const { sessions } = scope(ctx);
  if (!sessions.has(server)) sessions.set(server, openSession(server, fetcher).then((sid) => { sids.set(server, sid); return sid; }).finally(() => sessions.delete(server)));
  return sessions.get(server);
}

/** One JSON-RPC request on a server, with one fresh session on a session error. */
export async function rpc(server, method, params, fetcher = fetch, ctx) {
  if (!NSE[server]) throw new Error('unknown server');
  for (let attempt = 0; attempt < 2; attempt++) {
    const sid = await sessionId(server, fetcher, ctx);
    const r = await post(server, { jsonrpc: '2.0', id: 2, method, params }, sid, fetcher);
    if ((r.status === 400 || r.status === 404) && attempt === 0) { sids.delete(server); continue; }
    if (r.status >= 400) throw new Error(`${method} ${r.status}`);
    if (!r.msg) throw new Error(`${method} unreadable`);
    if (r.msg.error) throw new Error(`${method}: ${r.msg.error.message || 'error'}`);
    return r.msg.result;
  }
  throw new Error(`${method} failed`);
}

/**
 * One cached JSON answer for a whole job (many tool calls), so a page's request costs one cache read and one write.
 * fn() answers { ok, ... }; only ok answers are kept. Never throws.
 */
export async function cachedJob(id, ttl, fn, { ctx, cache = globalThis.caches?.default } = {}) {
  const req = new Request(`${CACHE_ORIGIN}/job/${encodeURIComponent(id)}`);
  if (cache) { const hit = await cache.match(req); if (hit) return hit.json(); }
  const { inflight } = scope(ctx);
  if (inflight.has(req.url)) return inflight.get(req.url);
  const job = (async () => {
    try {
      const body = await fn();
      if (body?.ok && cache) {
        const w = cache.put(req, new Response(JSON.stringify(body), { headers: { 'content-type': 'application/json', 'cache-control': `public, max-age=${ttl}` } })).catch(() => {});
        if (ctx?.waitUntil) ctx.waitUntil(w); else await w;
      }
      return body;
    } catch (e) { return { ok: false, error: String(e.message || e).slice(0, 160) }; } finally { inflight.delete(req.url); }
  })();
  inflight.set(req.url, job);
  return job;
}

const keyFor = (server, name, args) => `${CACHE_ORIGIN}/${server}/${encodeURIComponent(name)}?${new URLSearchParams(Object.entries(args || {}).sort(([a], [b]) => (a < b ? -1 : 1)).map(([k, v]) => [k, typeof v === 'string' ? v : JSON.stringify(v)]))}`;

/**
 * A cached tool call. Answers { ok, data, at, stale? } and never throws.
 * ttl: seconds the answer is fresh; the last good copy is kept 24 h and served, marked stale, while NSE fails.
 */
export async function nseTool(server, name, args = {}, { ttl = 60, ctx, fetcher = fetch, cache = globalThis.caches?.default } = {}) {
  const key = keyFor(server, name, args);
  const fresh = new Request(key), last = new Request(key + '&__last=1');
  if (cache) { const hit = await cache.match(fresh); if (hit) return hit.json(); }
  const { inflight } = scope(ctx);
  if (inflight.has(key)) return inflight.get(key);
  const job = (async () => {
    try {
      const result = await (name === 'tools/list' ? rpc(server, 'tools/list', {}, fetcher, ctx) : rpc(server, 'tools/call', { name, arguments: args }, fetcher, ctx));
      if (result && result.isError) throw new Error(String(toolData(result) || 'tool error').slice(0, 200));
      const body = { ok: true, data: name === 'tools/list' ? result : toolData(result), at: new Date().toISOString() };
      if (cache) {
        const put = (req, s) => cache.put(req, new Response(JSON.stringify(body), { headers: { 'content-type': 'application/json', 'cache-control': `public, max-age=${s}` } }));
        const w = Promise.all([put(fresh, ttl), put(last, 86400)]).catch(() => {});
        if (ctx?.waitUntil) ctx.waitUntil(w); else await w;
      }
      return body;
    } catch (e) {
      const old = cache ? await cache.match(last) : null;
      if (old) return { ...(await old.json()), stale: true, error: String(e.message || e).slice(0, 160) };
      return { ok: false, error: String(e.message || e).slice(0, 160) };
    } finally { inflight.delete(key); }
  })();
  inflight.set(key, job);
  return job;
}

/** Tripwire, Rulebook and Radar hand /api/nse/* to Alpha's Worker, which holds the one cache. */
export async function relayNse(request, env) {
  const alpha = env.STREAM_UPSTREAM || env.MARKET_TICKER_UPSTREAM || env.ALPHA;
  const no = () => Response.json({ ok: false, ...LABEL, error: 'NSE data is unavailable' }, { status: 200, headers: { 'cache-control': 'no-store' } });
  if (!alpha) return no();
  if (request.method !== 'GET' && request.method !== 'HEAD') return new Response('GET only', { status: 405 });
  const url = new URL(request.url);
  try { return await alpha.fetch(new Request('https://alpha.askakshay.com' + url.pathname + url.search, { method: 'GET', headers: { accept: 'application/json' } })); } catch { return no(); }
}
