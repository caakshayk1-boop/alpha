/** Delayed quotes from the Worker's /api/quotes, one request shared by every island on the page, refreshed every 60 s while the tab is visible. */
export interface Quote { id: string; name: string; group: string; prefix: string; dp: number; price: number | null; prev?: number; pct?: number; series?: number[]; at?: number | null; hi52?: number | null; lo52?: number | null }
type Listener = (q: Quote[] | null) => void;
const API = (import.meta.env.PUBLIC_API_BASE as string | undefined) ?? '';
let last: Quote[] | null = null; let timer: number | undefined; const subs = new Set<Listener>();
async function pull() {
  try { const r = await fetch(`${API}/api/quotes`, { cache: 'no-store', signal: AbortSignal.timeout(12000) }); if (r.ok) { const j = await r.json(); if (Array.isArray(j?.quotes)) { last = j.quotes; subs.forEach((f) => f(last)); } } } catch { /* keep the last answer; a missing quote stays missing */ }
}
export function subscribe(f: Listener) {
  subs.add(f); if (last) f(last);
  if (subs.size === 1) { pull(); timer = window.setInterval(() => { if (document.visibilityState === 'visible') pull(); }, 60000); }
  return () => { subs.delete(f); if (!subs.size) window.clearInterval(timer); };
}
