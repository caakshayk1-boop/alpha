/* The market tape's one source of truth: the seven instruments, their order, and the book's own
   formatting (Indian grouping, two decimals, the true minus). Used by LedgerTicker.astro to
   server-render the last published snapshot at build time and by scripts/ledger-ticker.ts to
   repaint from the same endpoint in the browser — the two paints cannot disagree. */
export const ORDER: [string, string][] = [
  ['NIFTY', 'Nifty 50'], ['BANKNIFTY', 'Nifty Bank'], ['INDIAVIX', 'India VIX'],
  ['USDINR', 'USD/INR'], ['GOLD', 'Gold'], ['SILVER', 'Silver'], ['BRENT', 'Brent'],
];
export type TapeQuote = { price?: unknown; prevClose?: unknown; ts?: unknown };
export type TapePayload = { quotes?: Record<string, TapeQuote>; fetched_at?: unknown } | null;
export interface TapeItem { label: string; value: string; change: { text: string; cls: 'up' | 'down' | 'flat' } | null }

const fin = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);
export const px = (v: number) => v.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
export const pct = (v: number) => { const t = Math.abs(v).toFixed(2); return `${Number(t) === 0 ? '' : v > 0 ? '+' : '−'}${t}%`; };

/* The payload's newest data stamp, in milliseconds: the newest quote ts (epoch seconds on the
   wire), else fetched_at (epoch seconds or an ISO string). This is the stamp the tape's state
   (tape-state.mjs) is judged on — the tape judges its own data, never a second source. Null
   when the payload carries no readable stamp; a time is never invented. */
export const stampMsOf = (data: TapePayload): number | null => {
  const quotes = data?.quotes ?? {};
  let newest: number | null = null;
  for (const q of Object.values(quotes)) {
    const ts = q?.ts;
    if (typeof ts === 'number' && Number.isFinite(ts) && ts > 0) {
      const ms = ts * 1000;
      if (newest == null || ms > newest) newest = ms;
    }
  }
  if (newest != null) return newest;
  const at = data?.fetched_at;
  const ms = typeof at === 'number' && Number.isFinite(at) ? at * 1000 : typeof at === 'string' ? Date.parse(at) : NaN;
  return Number.isFinite(ms) && ms > 0 ? ms : null;
};

/** The items a payload paints, in order. A symbol the feed does not carry is simply absent —
    never a placeholder, never an "Unavailable". */
export function tapeItems(data: TapePayload): TapeItem[] {
  const quotes = data?.quotes ?? {};
  const items: TapeItem[] = [];
  for (const [key, label] of ORDER) {
    const q = quotes[key];
    if (!q || !fin(q.price)) continue;
    let change: TapeItem['change'] = null;
    if (fin(q.prevClose) && q.prevClose !== 0) {
      const chg = ((q.price - q.prevClose) / q.prevClose) * 100;
      const rounded = Number(chg.toFixed(2));
      change = { text: pct(chg), cls: rounded > 0 ? 'up' : rounded < 0 ? 'down' : 'flat' };
    }
    items.push({ label, value: px(q.price), change });
  }
  return items;
}
