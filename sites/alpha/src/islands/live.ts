/** The whole screened market, live (2 Dec 2026 fix, owner: "prices are not live"). One store per page: /api/live?part=0|1 (the Worker's
 *  batched Yahoo quotes for every screened company, cached 60 s at the edge), pulled on load and every 60 s while NSE is open and the tab is
 *  visible. A quote counts only when it is from a session NEWER than the screen's close (`asOf`); otherwise the screen's close stands, so a
 *  stale or missing quote can never make an old figure look new. Prices are delayed and unofficial, and every surface says so. */
export interface Live { px: number; prev: number; t: number; pct: number }
type Listener = (s: LiveState) => void;
export interface LiveState { quotes: Map<string, Live>; at: number | null; open: boolean; fresh: boolean }
const IST = 5.5 * 3600e3;
const istDate = (ms: number) => new Date(ms + IST).toISOString().slice(0, 10);
export const marketOpen = (now = Date.now()) => { const d = new Date(now + IST); const w = d.getUTCDay(), m = d.getUTCHours() * 60 + d.getUTCMinutes(); return w > 0 && w < 6 && m >= 555 && m <= 935; };
export const istTime = (sec: number) => { const d = new Date(sec * 1000 + IST); return `${String(d.getUTCHours()).padStart(2, '0')}:${String(d.getUTCMinutes()).padStart(2, '0')} IST`; };
let state: LiveState = { quotes: new Map(), at: null, open: false, fresh: false };
const subs = new Set<Listener>(); let started = false; let asOf: string | null = null;
async function pull() {
  const parts = await Promise.all([0, 1].map((p) => fetch(`/api/live?part=${p}`, { cache: 'no-store', signal: AbortSignal.timeout(15000) }).then((r) => (r.ok ? r.json() : null)).catch(() => null)));
  const q = new Map<string, Live>(); let at: number | null = null;
  for (const j of parts) for (const [sym, v] of Object.entries((j?.quotes ?? {}) as Record<string, [number, number, number]>)) {
    const [px, prev, t] = v; if (!(px > 0) || !(prev > 0) || !(t > 0)) continue;
    if (asOf && istDate(t * 1000) <= asOf) continue;   // not newer than the screen's own close: the close stands
    q.set(sym, { px, prev, t, pct: (px / prev - 1) * 100 }); if (at == null || t > at) at = t;
  }
  const open = marketOpen();
  state = { quotes: q, at, open, fresh: q.size > 0 }; subs.forEach((f) => f(state));
}
/** Subscribe to the live market. `screenAsOf` is the close the page was built on (YYYY-MM-DD). */
export function subscribeLive(f: Listener, screenAsOf: string | null) {
  subs.add(f); asOf ??= screenAsOf; if (state.at != null || started) f(state);
  if (!started) { started = true; pull(); window.setInterval(() => { if (document.visibilityState === 'visible' && marketOpen()) pull(); }, 60000); }
  return () => subs.delete(f);
}
