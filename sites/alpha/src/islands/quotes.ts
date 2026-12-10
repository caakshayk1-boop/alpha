/** Delayed quotes from the Worker's /api/quotes, one request shared by every island on the page, refreshed every 60 s while the tab is visible. */
export interface Quote { id: string; name: string; group: string; prefix: string; dp: number; price: number | null; prev?: number; pct?: number; series?: number[]; at?: number | null; hi52?: number | null; lo52?: number | null; dayLo?: number | null; dayHi?: number | null }
type Listener = (q: Quote[] | null) => void;
const API = (import.meta.env.PUBLIC_API_BASE as string | undefined) ?? '';
export type QuoteHealth = 'loading' | 'ready' | 'failed';
let last: Quote[] | null = null; let timer: number | undefined; const subs = new Set<Listener>();
let health: QuoteHealth = 'loading';
const healthSubs = new Set<(h: QuoteHealth) => void>();
const publishHealth = (h: QuoteHealth) => { health = h; healthSubs.forEach(f => f(h)); };
export function subscribeQuoteHealth(f: (h: QuoteHealth) => void) {
  healthSubs.add(f); f(health);
  return () => { healthSubs.delete(f); };
}
async function pull() {
  try {
    const r = await fetch(`${API}/api/quotes`, { cache: 'no-store', signal: AbortSignal.timeout(12000) });
    if (r.ok) {
      const j = await r.json();
      if (j?.ok && Array.isArray(j.quotes) && j.quotes.some((q: Quote) => q?.price != null && Number.isFinite(q.price))) {
        last = j.quotes;
        subs.forEach(f => f(last));
        publishHealth('ready');
        return;
      }
    }
  } catch { /* a failed pull retains the last good answer and its original timestamps */ }
  publishHealth('failed');
}
export function subscribe(f: Listener) {
  subs.add(f); if (last) f(last);
  if (subs.size === 1) { pull(); timer = window.setInterval(() => { if (document.visibilityState === 'visible') pull(); }, 60000); }
  return () => { subs.delete(f); if (!subs.size) window.clearInterval(timer); };
}
