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

/** The strip's label once a snapshot lands: the feed's own observed time (its fetched_at), in IST — the same
 *  "Delayed · HH:MM IST" the family's other strips print, so a reader can always tell how old the tape is.
 *  A feed without a readable fetched_at keeps the plain "Delayed quotes" label; a time is never invented. */
const istClock = new Intl.DateTimeFormat('en-IN', { timeZone: 'Asia/Kolkata', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
export function tickerSnapshotLabel(raw: unknown): string | null {
  if (!raw || typeof raw !== 'object') return null;
  const at = (raw as { fetched_at?: unknown }).fetched_at;
  if (typeof at !== 'string') return null;
  const t = Date.parse(at);
  if (!Number.isFinite(t)) return null;
  return `Delayed · ${istClock.format(new Date(t))} IST`;
}
