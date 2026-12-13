/* Private counts for the beta: which screens are opened and which errors happen. No cookies, no identifiers, no times of day,
   nothing the person typed. Off when flags.analytics is false or the browser sends Do Not Track or Global Privacy Control.
   Pure functions here; the browser side is in scripts/shell.ts and the receiver in worker/index.js. */
export const ROUTES = ['/', '/see/', '/see/board/', '/see/engines/', '/decide/', '/decide/start/', '/decide/lock/', '/decide/review/', '/prove/',
  '/prove/ledger/', '/prove/discipline/', '/prove/books/tripwire/', '/prove/books/rulebook/', '/method/', '/status/', '/legal/', '/offline/', '/welcome/', '/pricing/', 'other'] as const;
export type Route = (typeof ROUTES)[number];
export type Event = { t: 'view'; r: Route; b: string } | { t: 'error'; r: Route; b: string; m: string };
const MAX_M = 160, MAX_BODY = 1024;

export function routeOf(path: string): Route {
  let p = path.split(/[?#]/)[0] || '/';
  if (!p.endsWith('/')) p += '/';
  return (ROUTES as readonly string[]).includes(p) ? (p as Route) : 'other';
}
export const viewEvent = (path: string, build: string): Event => ({ t: 'view', r: routeOf(path), b: build.slice(0, 40) });
export function clean(msg: string): string {
  return String(msg)
    .replace(/https?:\/\/\S+/gi, '[address]').replace(/\S+@\S+/g, '[email]').replace(/\d{3,}/g, '#')
    .replace(/\s+/g, ' ').trim().slice(0, MAX_M);
}
export const errorEvent = (path: string, build: string, msg: string): Event => ({ t: 'error', r: routeOf(path), b: build.slice(0, 40), m: clean(msg) });
export const allowed = (x: { flag: boolean; dnt: string | null | undefined; gpc: boolean | undefined }) => x.flag && x.dnt !== '1' && !x.gpc;

/** The receiver's check: exactly the two shapes above, known screens only, short fields only. */
export function parseEvent(body: string): Event | null {
  if (typeof body !== 'string' || body.length > MAX_BODY) return null;
  let o: unknown; try { o = JSON.parse(body); } catch { return null; }
  if (!o || typeof o !== 'object' || Array.isArray(o)) return null;
  const e = o as Record<string, unknown>;
  const keys = Object.keys(e).sort().join(',');
  if (typeof e.r !== 'string' || !(ROUTES as readonly string[]).includes(e.r)) return null;
  if (typeof e.b !== 'string' || e.b.length > 40) return null;
  if (e.t === 'view' && keys === 'b,r,t') return { t: 'view', r: e.r as Route, b: e.b };
  if (e.t === 'error' && keys === 'b,m,r,t' && typeof e.m === 'string' && e.m.length <= MAX_M) return { t: 'error', r: e.r as Route, b: e.b, m: e.m };
  return null;
}
