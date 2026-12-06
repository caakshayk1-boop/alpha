import { tapeState } from '@askakshay/ui/tape-state';

/** The slim ticker strip's logic: Alpha's delayed-quote feed (/api/ticker) normalised for the Control Room.
 *  The feed is the contract — keys NIFTY, BANKNIFTY, INDIAVIX, USDINR, GOLD, SILVER, BRENT, each a
 *  { price, prevClose, ts }. A symbol the feed does not carry, or carries malformed, is omitted from the
 *  strip entirely: never a placeholder, never an "Unavailable". A malformed feed yields no items at all,
 *  and the strip stays hidden. The change is always computed here from price vs prevClose, never trusted
 *  from the wire, and the copy never calls delayed data live. */

export interface TickerItem { key: string; label: string; price: number; change: number; sign: 'up' | 'down' | 'flat' }

export const TICKER_ITEMS: ReadonlyArray<readonly [string, string]> = [
  ['NIFTY', 'Nifty 50'],
  ['BANKNIFTY', 'Nifty Bank'],
  ['INDIAVIX', 'India VIX'],
  ['USDINR', 'USD/INR'],
  ['GOLD', 'Gold'],
  ['SILVER', 'Silver'],
  ['BRENT', 'Brent'],
];

const fin = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);

export function normaliseTickerFeed(raw: unknown): TickerItem[] {
  if (!raw || typeof raw !== 'object') return [];
  const quotes = (raw as { quotes?: unknown }).quotes;
  if (!quotes || typeof quotes !== 'object') return [];
  const out: TickerItem[] = [];
  for (const [key, label] of TICKER_ITEMS) {
    const q = (quotes as Record<string, unknown>)[key];
    if (!q || typeof q !== 'object') continue;
    const { price, prevClose } = q as { price?: unknown; prevClose?: unknown };
    if (!fin(price) || price <= 0 || !fin(prevClose) || prevClose <= 0) continue;
    const change = ((price - prevClose) / prevClose) * 100;
    out.push({ key, label, price, change, sign: change > 0 ? 'up' : change < 0 ? 'down' : 'flat' });
  }
  return out;
}

export const tickerPrice = (v: number): string => v.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
export const tickerChange = (v: number): string => `${v > 0 ? '+' : v < 0 ? '−' : ''}${Math.abs(v).toFixed(2)}%`;

/** The feed's own newest data stamp, in milliseconds: the newest quote ts (epoch seconds on the
 *  wire), else the feed's fetched_at. Null when the feed carries no readable stamp — a time is
 *  never invented. */
export function tickerFeedStamp(raw: unknown): number | null {
  if (!raw || typeof raw !== 'object') return null;
  const quotes = (raw as { quotes?: unknown }).quotes;
  let newest: number | null = null;
  if (quotes && typeof quotes === 'object') {
    for (const q of Object.values(quotes as Record<string, unknown>)) {
      const ts = (q as { ts?: unknown } | null)?.ts;
      if (typeof ts === 'number' && Number.isFinite(ts) && ts > 0) {
        const ms = ts * 1000;
        if (newest == null || ms > newest) newest = ms;
      }
    }
  }
  if (newest != null) return newest;
  const at = (raw as { fetched_at?: unknown }).fetched_at;
  if (typeof at === 'string') {
    const t = Date.parse(at);
    if (Number.isFinite(t)) return t;
  }
  return null;
}

/** The strip's label once a snapshot lands: the family's one tape state (tape-state.mjs) judged
 *  on this feed's own stamp at view time — Closed with its session date when the market is shut,
 *  Open with the stamp's time in-session, and Delayed only when the market is open and this feed
 *  is genuinely stale. A feed without a readable stamp gets no label from here (null): the
 *  client falls back to the clock-only state, and no time is ever invented. */
export function tickerSnapshotLabel(raw: unknown, now: Date = new Date()): string | null {
  const stamp = tickerFeedStamp(raw);
  if (stamp == null) return null;
  return tapeState({ stamp }, now).label;
}
