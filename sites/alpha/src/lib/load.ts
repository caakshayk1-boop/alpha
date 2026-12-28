/** The day's data, read once per build and shared by every page (the build runs when the data repository publishes). */
import { readFeed, summarise, field, universe, movers, type Screen } from '@askakshay/data';

let screenP: Promise<Screen> | null = null;
export const screen = () => (screenP ??= readFeed<Screen>('screen').then(s => ({
  ...s,
  rows: s.rows.map(r => r.sym === 'MAZDOCK' && r.name?.startsWith('Mazagoan Dock Shipbuilders')
    ? {...r, name: r.name.replace('Mazagoan Dock', 'Mazagon Dock')} : r)
})));
export const day = async () => { const s = await screen(); return { summary: summarise(s), field: field(s), universe: universe(s), movers: movers(s) }; };

const json = async <T,>(url: string, ms = 20000): Promise<T | null> => { try { const r = await fetch(url, { signal: AbortSignal.timeout(ms) }); return r.ok ? ((await r.json()) as T) : null; } catch { return null; } };
interface TripwireObservation { sym: string; id: string; engine: string; asOf: string; rank: number; score: number; ref: number; stop: number }
interface PublicTripwireLedger { schema?: string; days?: { asOf: string; engines: Record<string, { picked: number }> }[]; picks?: TripwireObservation[]; outcomes?: Record<string, { status: string }>; voided?: Record<string, unknown> }
let ledgerP: Promise<PublicTripwireLedger | null> | null = null;
/** Tripwire's running rules (28 Dec 2026: Short-Term retired). Retired rules and shadow books stay in its public ledger as record only, out of every figure here. */
const TW_ACTIVE = new Set(['MOM', 'QLT']);
const publicLedger = () => ledgerP ??= json<{ ledger?: PublicTripwireLedger }>('https://tripwire.askakshay.com/api/ledger').then(j => j?.ledger?.schema === 'tripwire-ledger/1' ? j.ledger : null);
/** What Tripwire's rules observed at the last recorded close, not positions selected by the paper book. */
export async function tripwireNight() {
  const L = await publicLedger();
  if (!Array.isArray(L?.days) || !L.days.length) return null;
  const last = [...L.days].sort((a, b) => a.asOf.localeCompare(b.asOf)).at(-1)!;
  const engines = Object.entries(last.engines ?? {}).filter(([k]) => TW_ACTIVE.has(k)).map(([, e]) => e);
  if (!engines.length || engines.some(e => !Number.isInteger(e?.picked) || e.picked < 0)) return null;
  return { asOf: last.asOf, rules: engines.length, fired: engines.filter(e => e.picked > 0).length,
    observations: engines.reduce((a, e) => a + e.picked, 0) };
}
/** The market tape's last published snapshot, read once per build from Alpha's own public endpoint
 *  (the same payload the tape's client polls). The Shell server-renders it into the tape so the last
 *  published close is on screen at first paint; the client's two-minute refresh only ever enhances
 *  it. A build that cannot reach the endpoint gets null and the tape renders its waiting frame,
 *  exactly as before — the snapshot is a paint, never a gate. */
let tickerP: Promise<unknown> | null = null;
export const tickerSnapshot = () => (tickerP ??= json<unknown>('https://alpha.askakshay.com/api/market-ticker', 15000));

/** Keep Rulebook's headline tied to its own publication date, not a separate build's ledger mark. */
export async function rulebookBook() {
  const hub = await json<{ schema?: string; asOf?: string; headline?: string }>('https://lockedfree.askakshay.com/data/hub.json');
  return hub?.schema === 'askakshay-hub/1' && typeof hub.headline === 'string' && typeof hub.asOf === 'string' &&
    /^\d{4}-\d{2}-\d{2}$/.test(hub.asOf) ? { headline: hub.headline, asOf: hub.asOf } : null;
}

/* ── company pages: the statement history and the strengths and risks, read once per build, each company's slice handed to its page ── */
import { parseFeed, FEEDS } from '@askakshay/data';
export interface Year { fy: string; end: string; rev_cr: number | null; ebit_cr: number | null; pat_cr: number | null; eps: number | null; roe: number | null; roce: number | null; ebit_margin: number | null; de: number | null; cfo_cr: number | null; fcf_cr: number | null }
export interface Swot { s?: { t: string; k?: string }[]; w?: { t: string; k?: string }[]; o?: { t: string; k?: string }[]; t?: { t: string; k?: string }[] }
const big = async <T,>(name: keyof typeof FEEDS): Promise<T | null> => { try { const r = await fetch(FEEDS[name], { signal: AbortSignal.timeout(120000) }); return r.ok ? parseFeed<T>(await r.text()) : null; } catch { return null; } };
type CompanyDetail = { years?: Year[]; val_scope?: string; peers?: number };
let detailP: Promise<Record<string, CompanyDetail>> | null = null, swotP: Promise<Record<string, Swot>> | null = null;
export const detail = () => (detailP ??= big<{ detail: Record<string, CompanyDetail> }>('screen-detail').then((j) => j?.detail ?? {}));
export const swot = () => (swotP ??= big<{ swot: Record<string, Swot> }>('swot').then((j) => j?.swot ?? {}));

/** The latest observation for each company; an observation does not imply the paper book took it. */
let twP: Promise<Map<string, Omit<TripwireObservation, 'id' | 'sym'> & { status: string }> | null> | null = null;
export const tripwireBySym = () => (twP ??= (async () => {
  const L = await publicLedger();
  if (!Array.isArray(L?.picks)) return null;
  const m = new Map<string, Omit<TripwireObservation, 'id' | 'sym'> & { status: string }>();
  for (const p of [...L.picks].filter((p) => TW_ACTIVE.has(p.engine)).sort((a, b) => a.asOf.localeCompare(b.asOf))) {
    m.set(p.sym, { engine: p.engine, asOf: p.asOf, rank: p.rank, score: p.score, ref: p.ref, stop: p.stop,
      status: L.voided?.[p.id] ? 'voided' : L.outcomes?.[p.id]?.status ?? 'not reported' });
  }
  return m;
})());

/* ── the other feeds, read once per build; a feed that cannot be read is null and its page says so ── */
const cacheF = new Map<string, Promise<unknown>>();
export const feed = <T,>(name: keyof typeof FEEDS): Promise<T | null> => (cacheF.get(name) ?? (cacheF.set(name, big<T>(name)), cacheF.get(name)!)) as Promise<T | null>;
/** Files the engines workflow commits to this repository's public/ (rotation.json, signals.json): read from main at build. */
export const repoFile = <T,>(path: string): Promise<T | null> => (cacheF.get(path) ?? (cacheF.set(path, json<T>(`https://raw.githubusercontent.com/caakshayk1-boop/alpha/main/public/${path}`, 60000)), cacheF.get(path)!)) as Promise<T | null>;
