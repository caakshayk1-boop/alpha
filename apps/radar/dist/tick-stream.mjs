// The page's half of /api/stream (worker/ticks.mjs): one WebSocket per page, shared by everything on it that shows a price.
// It only carries trades to listeners. Each view still applies its own session, age and order checks, and keeps its poll:
// while the stream is healthy the poll slows down, and when it is not the poll runs exactly as it always has.
export const STREAM_POLL_MS = 60_000;        // the safety poll while trades are being pushed
const HEALTHY_MS = 25_000;                   // the Worker beats every 10 s

/** The names in view. Lists mark their rows with data-sym; the screen margin keeps the next rows warm. */
export function visibleSymbols(root = document, limit = 120) {
  const out = new Set(), edge = (window.innerHeight || 800) + 240;
  for (const el of root.querySelectorAll('[data-sym],[data-lp]')) {
    const sym = el.dataset.sym || el.dataset.lp; if (!sym || out.has(sym)) continue;
    const r = el.getBoundingClientRect(); if (!r.width || r.bottom < -240 || r.top > edge) continue;
    out.add(sym); if (out.size >= limit) break;
  }
  return [...out];
}

export function createTickStream({ url = '/api/stream', Socket = globalThis.WebSocket, now = Date.now } = {}) {
  const views = new Map();                   // listener → () => names
  let ws = null, timer, sent = '', heard = 0, up = false, fails = 0, retryAt = 0, opened = false;
  const awake = () => document.visibilityState !== 'hidden' && globalThis.navigator?.onLine !== false;
  const names = () => { const all = new Set(); for (const get of views.values()) for (const s of get() || []) { all.add(s); if (all.size >= 150) return [...all]; } return [...all]; };
  function drop() { const old = ws; ws = null; sent = ''; up = false; if (old) { old.onclose = old.onerror = old.onmessage = null; try { old.close(); } catch { /* closing */ } } }
  function lost() { drop(); fails++; // An address that never opens is not there (an older Worker, a review copy): look again in five minutes.
    retryAt = now() + (!opened && fails >= 3 ? 300_000 : Math.min(60_000, 1000 * 2 ** Math.min(fails, 6))); }
  function step() {
    if (!Socket || !views.size || !awake()) return drop();
    const list = names(); if (!list.length) return drop();
    if (!ws) {
      if (now() < retryAt) return;
      try { ws = new Socket(new URL(url, location.href).href.replace(/^http/, 'ws')); } catch { return lost(); }
      ws.onopen = () => { opened = true; heard = now(); sent = ''; step(); };
      ws.onclose = ws.onerror = lost;
      ws.onmessage = (e) => {
        let m; try { m = JSON.parse(e.data); } catch { return; }
        heard = now(); up = m.up === true; if (up) fails = 0;
        const rows = Array.isArray(m.t) ? m.t.filter((r) => Array.isArray(r) && typeof r[0] === 'string' && r[1] > 0 && r[3] > 0) : [];
        if (rows.length) for (const listener of [...views.keys()]) try { listener(rows); } catch (error) { console.error('Price stream view failed', error); }
      };
      return;
    }
    if (ws.readyState !== 1) return;
    if (now() - heard > HEALTHY_MS * 2) return lost();
    const key = list.slice().sort().join(',');
    if (key !== sent) { sent = key; ws.send(JSON.stringify({ s: list })); }
  }
  return {
    healthy: () => up && now() - heard < HEALTHY_MS,
    step,
    watch(listener, get) {
      views.set(listener, get);
      if (views.size === 1) { timer = window.setInterval(step, 1000); document.addEventListener('visibilitychange', step); }
      step();
      return () => { views.delete(listener); if (!views.size) { window.clearInterval(timer); document.removeEventListener('visibilitychange', step); drop(); } };
    },
  };
}
let shared; export const tickStream = () => shared ??= createTickStream();
