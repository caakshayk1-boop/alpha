/* Alpha app: where the data comes from. Every source is this site's own endpoint (the CSP allows 'self'
   only, and nothing here needs a key). Live prices reuse the site's shared quote channels, so this app and
   every other Alpha page make the same requests; feeds poll only while the tab is visible. */
import { useCallback, useEffect, useRef, useState } from 'react';
import { subscribe as subscribeQuotes, subscribeQuoteHealth, type Quote, type QuoteHealth } from '../islands/quotes.ts';
import { subscribeScreenQuotes, type LiveState } from '../islands/live.ts';
import { parseLite, parseNews, parseTrips, type News, type Stock, type Trip } from './rules.ts';

export type { Quote, LiveState };

async function getJSON(url: string, ms = 15000): Promise<unknown> {
  try { const r = await fetch(url, { signal: AbortSignal.timeout(ms) }); return r.ok ? await r.json() : null; } catch { return null; }
}

/** Fetch now, then every `every` ms while the page is visible (and once more when it comes back). A failed
 *  read keeps the last good answer: a missing figure stays missing, it is never replaced by a guess. */
export function usePoll<T>(url: string, every: number, parse: (j: unknown) => T | null): { data: T | null; at: number | null; failed: boolean } {
  const [s, set] = useState<{ data: T | null; at: number | null; failed: boolean }>({ data: null, at: null, failed: false });
  const parseRef = useRef(parse); parseRef.current = parse;
  useEffect(() => {
    let alive = true, last = 0, busy = false;
    const run = async () => {
      if (busy || document.visibilityState === 'hidden') return;
      busy = true; last = Date.now();
      const j = await getJSON(url);
      busy = false;
      if (!alive) return;
      const v = j == null ? null : parseRef.current(j);
      set((p) => (v == null ? { ...p, failed: true } : { data: v, at: Date.now(), failed: false }));
    };
    run();
    const id = window.setInterval(run, every);
    const vis = () => { if (document.visibilityState === 'visible' && Date.now() - last > every / 2) run(); };
    document.addEventListener('visibilitychange', vis);
    window.addEventListener('online', run);
    return () => { alive = false; window.clearInterval(id); document.removeEventListener('visibilitychange', vis); window.removeEventListener('online', run); };
  }, [url, every]);
  return s;
}

export const useScreen = () => usePoll('/data/screen-lite.json', 5 * 60_000, (j) => { const p = parseLite(j); return p.stocks.length ? p : null; });
export const useNews = () => usePoll<News[]>('/data/news.json', 5 * 60_000, (j) => { const n = parseNews(j); return n.length ? n : null; });

export interface HubFeed {
  tripwire: { asOf: string | null; rules: number | null; fired: number | null; open: number | null; closed: number | null; gate: { passed: number; of: number } | null } | null;
  rulebook: { asOf: string | null; headline: string | null; screens: { id: string; label: string }[]; items: { sym: string; text: string; asOf: string; href: string }[]; bySym: Record<string, { text: string; href: string }[]> } | null;
}
const n = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) ? v : null);
const s = (v: unknown) => (typeof v === 'string' && v ? v : null);
const safeHref = (v: unknown) => (typeof v === 'string' && /^https:\/\/(lockedfree|tripwire)\.askakshay\.com\//.test(v) ? v : null);
export function parseHub(j: unknown): HubFeed | null {
  const o = j as Record<string, any>;
  if (!o?.ok) return null;
  const tw = o.tripwire?.reached ? o.tripwire : null, rb = o.rulebook?.reached ? o.rulebook : null;
  const items = Array.isArray(rb?.hub?.items) ? rb.hub.items.map((x: any) => ({ sym: s(x?.sym), text: s(x?.text), asOf: s(x?.asOf), href: safeHref(x?.href) })).filter((x: any) => x.sym && x.text && x.asOf && x.href) : [];
  const bySym: Record<string, { text: string; href: string }[]> = {};
  for (const [k, v] of Object.entries((rb?.hub?.bySym ?? {}) as Record<string, unknown>)) if (Array.isArray(v)) bySym[k] = v.map((x: any) => ({ text: s(x?.text), href: safeHref(x?.href) })).filter((x): x is { text: string; href: string } => !!x.text && !!x.href);
  return {
    tripwire: tw ? { asOf: s(tw.ledger?.asOf) ?? s(tw.data?.asOf), rules: n(tw.ledger?.rules), fired: n(tw.ledger?.fired), open: n(tw.ledger?.open), closed: n(tw.ledger?.closed), gate: n(tw.data?.gate?.passed) != null && n(tw.data?.gate?.of) ? { passed: tw.data.gate.passed, of: tw.data.gate.of } : null } : null,
    rulebook: rb ? { asOf: s(rb.data?.asOf), headline: s(rb.hub?.headline), screens: Array.isArray(rb.data?.screens) ? rb.data.screens.map((x: any) => ({ id: s(x?.id), label: s(x?.label) })).filter((x: any) => x.id && x.label) : [], items, bySym } : null,
  };
}
export const useHub = () => usePoll('/api/hub', 10 * 60_000, parseHub);

/** Index, world, commodity and currency quotes (one shared request every 15 s). */
export function useQuotes(): { data: Quote[] | null; health: QuoteHealth } {
  const [q, set] = useState<Quote[] | null>(null);
  const [health, setHealth] = useState<QuoteHealth>('loading');
  useEffect(() => {
    const stop = subscribeQuotes(set), stopHealth = subscribeQuoteHealth(setHealth);
    return () => { stop(); stopHealth(); };
  }, []);
  return { data: q, health };
}
export function useOffline() {
  const [offline, setOffline] = useState(false);
  useEffect(() => {
    const refresh = () => setOffline(navigator.onLine === false);
    refresh();
    window.addEventListener('online', refresh);
    window.addEventListener('offline', refresh);
    return () => { window.removeEventListener('online', refresh); window.removeEventListener('offline', refresh); };
  }, []);
  return offline;
}
/** Delayed trades for the ~990 companies (shared channel, 12 s while the market is open; after the close it keeps
 *  the session's last trades, which are never called the official close). */
export function useLive(): LiveState | null {
  const [st, set] = useState<LiveState | null>(null);
  useEffect(() => subscribeScreenQuotes(set), []);
  return st;
}

/* ── this device's own lists (localStorage). `alpha-watchlist` is the same key every Alpha page uses. ── */
export const WATCH_KEY = 'alpha-watchlist', TRIPS_KEY = 'alpha-app-trips', SEEN_KEY = 'alpha-app-story-seen';
function readKey<T>(key: string, parse: (v: unknown) => T, fallback: T): T {
  try { const raw = localStorage.getItem(key); return raw == null ? fallback : parse(JSON.parse(raw)); } catch { return fallback; }
}
export function useStored<T>(key: string, parse: (v: unknown) => T, fallback: T): [T, (v: T | ((prev: T) => T)) => void, boolean] {
  const [v, set] = useState<T>(fallback);
  const [ready, setReady] = useState(false);
  const cur = useRef<T>(fallback);
  useEffect(() => {
    cur.current = readKey(key, parse, fallback); set(cur.current); setReady(true);
    const on = (e: StorageEvent) => { if (e.key === key) { cur.current = readKey(key, parse, fallback); set(cur.current); } };
    window.addEventListener('storage', on);
    return () => window.removeEventListener('storage', on);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
  /* Reads the latest saved value, not the one this render saw, so two quick taps never undo each other. */
  const save = useCallback((next: T | ((prev: T) => T)) => {
    const value = typeof next === 'function' ? (next as (p: T) => T)(cur.current) : next;
    cur.current = value; set(value);
    try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* private mode: the list lives for this visit only */ }
  }, [key]);
  return [v, save, ready];
}
export const parseWatch = (v: unknown) => (Array.isArray(v) ? [...new Set(v.filter((x): x is string => typeof x === 'string' && /^[A-Z0-9&-]{1,20}$/.test(x)))].slice(0, 100) : []);
export const useWatch = () => useStored<string[]>(WATCH_KEY, parseWatch, []);
export const useTrips = () => useStored<Trip[]>(TRIPS_KEY, parseTrips, []);
export const useSeen = () => useStored<string>(SEEN_KEY, (v) => (typeof v === 'string' ? v : ''), '');

/** One company's session: the line of today's prices with the previous close. Longer ranges come from the family's price history. */
export interface Series { t: number[]; c: number[]; prev: number | null }
export async function loadDay(sym: string): Promise<Series | null> {
  const j = (await getJSON(`/api/intraday?s=${encodeURIComponent(sym)}`)) as any;
  const q = j?.quotes?.[sym];
  return q && Array.isArray(q.t) && Array.isArray(q.c) && q.t.length > 1 ? clean(q.t, q.c, n(q.prev)) : null;
}
function clean(t: unknown[], c: unknown[], prev: number | null): Series | null {
  const T: number[] = [], C: number[] = [];
  for (let i = 0; i < Math.min(t.length, c.length); i++) { const a = n(t[i]), b = n(c[i]); if (a != null && b != null && b > 0) { T.push(a); C.push(b); } }
  return T.length > 1 ? { t: T, c: C, prev } : null;
}

export type { Stock, News, Trip };

/** The market's state at the last close (1 Jan 2027, hierarchy step): the regime label the daily regime feed publishes, with
 *  the few figures it rests on. Read as published; a missing figure stays missing. Hourly while visible (the feed is daily). */
export interface Regime { key: string; label: string; note: string | null; date: string | null; close: number | null; volPct: number | null; volRank: number | null; drawdown: number | null; above200: boolean | null; days: number | null; history: Map<string, string>; names: Record<string, string> }
export function parseRegime(j: unknown): Regime | null {
  const o = j as Record<string, any>, t = o?.today;
  if (!o?.ok || !t || typeof t.regime !== 'string' || typeof t.t !== 'string') return null;
  const day = typeof t.date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(t.date) ? t.date : null;
  return { key: t.regime, label: t.t, note: s(t.d), date: day, close: n(t.close), volPct: n(t.vol_ann_pct), volRank: n(t.vol_pctile), drawdown: n(t.drawdown_pct), above200: typeof t.above_200dma === 'boolean' ? t.above_200dma : null, days: n(o.run_days),
    history: new Map((Array.isArray(o.history) ? o.history : []).filter((h: any) => typeof h?.date === 'string' && typeof h?.regime === 'string').map((h: any) => [h.date, h.regime])),
    names: Object.fromEntries(Object.entries(o.regimes ?? {}).flatMap(([k, v]: [string, any]) => typeof v?.t === 'string' ? [[k, v.t]] : [])) };
}
export const useRegime = () => usePoll('/data/regime.json', 60 * 60_000, parseRegime);

/** The Nifty 50's daily closes for the past year (1 Jan 2027, design step 4: the hero's chart). Read from the same /api/chart series
 *  every company chart uses: it returns the Nifty's close aligned to a company's trading days, so the largest, always-traded company
 *  stands in as the calendar. Missing days stay missing. Every 30 minutes while visible. */
export interface IndexYear { t: number[]; c: number[] }
export function parseIndexYear(j: unknown): IndexYear | null {
  const o = j as Record<string, any>;
  if (!o?.ok || !Array.isArray(o.t) || !Array.isArray(o.nifty)) return null;
  const t: number[] = [], c: number[] = [];
  o.t.forEach((x: unknown, i: number) => { const v = o.nifty[i]; if (typeof x === 'number' && typeof v === 'number' && v > 0) { t.push(x); c.push(v); } });
  return c.length >= 30 ? { t, c } : null;
}
export const useIndexYear = () => usePoll('/api/chart?s=RELIANCE&r=2y', 30 * 60_000, parseIndexYear);
