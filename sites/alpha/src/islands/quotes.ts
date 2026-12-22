/** Delayed quotes from the Worker's /api/quotes, one request shared by every island on the page, refreshed every 15 s while the tab is visible. */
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
let busy = false, started = -Infinity;
async function pull() {
  if (!subs.size || busy || document.hidden || !navigator.onLine || Date.now() - started < 1800) return;
  busy = true;
  started = Date.now();
  try {
    const r = await fetch(`${API}/api/quotes`, { cache: 'no-store', signal: AbortSignal.timeout(12000) });
    if (r.ok) {
      const j = await r.json();
      if (j?.ok && Array.isArray(j.quotes) && j.quotes.some((q: Quote) => q?.price != null && Number.isFinite(q.price))) {
        const byId = new Map((last ?? []).map(q => [q.id, q]));
        for (const q of j.quotes as Quote[]) {
          if (!q?.id) continue;
          const old = byId.get(q.id);
          if (q.price != null && Number.isFinite(q.price) && q.price > 0 && q.at && q.at * 1000 <= Date.now() && q.at >= (old?.at ?? 0)) byId.set(q.id, q);
          else if (!old) byId.set(q.id, { ...q, price: null, at: null, pct: undefined });
        }
        last = [...byId.values()];
        if (!last.some(q => q.price != null)) throw Error('No dated prices');
        subs.forEach(f => f(last));
        publishHealth('ready');
        return;
      }
    }
  } catch { /* Keep the last dated answer. */ } finally { busy = false; }
  publishHealth('failed');
}
export function subscribe(f: Listener) {
  subs.add(f); if (last) f(last);
  const events = ['online', 'pageshow', 'focus', 'askakshay:refresh-prices'];
  if (subs.size === 1) {
    void pull();
    timer = window.setInterval(pull, 15_000);
    document.addEventListener('visibilitychange', pull);
    for (const event of events) window.addEventListener(event, pull);
  }
  return () => {
    subs.delete(f);
    if (subs.size) return;
    window.clearInterval(timer);
    document.removeEventListener('visibilitychange', pull);
    for (const event of events) window.removeEventListener(event, pull);
  };
}
