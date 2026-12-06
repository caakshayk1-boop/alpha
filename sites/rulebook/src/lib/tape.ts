/* The market tape's one source of truth: the seven instruments, their order, and the book's own
   formatting (Indian grouping, two decimals, the true minus). Used by LedgerTicker.astro to
   server-render the last published snapshot at build time and by scripts/ledger-ticker.ts to
   repaint from the same endpoint in the browser — the two paints cannot disagree. */
export const ORDER: [string, string][] = [
  ['NIFTY', 'Nifty 50'], ['BANKNIFTY', 'Nifty Bank'], ['INDIAVIX', 'India VIX'],
  ['USDINR', 'USD/INR'], ['GOLD', 'Gold'], ['SILVER', 'Silver'], ['BRENT', 'Brent'],
];
export type TapeQuote = { price?: unknown; prevClose?: unknown };
export type TapePayload = { quotes?: Record<string, TapeQuote>; fetched_at?: unknown } | null;
export interface TapeItem { label: string; value: string; change: { text: string; cls: 'up' | 'down' | 'flat' } | null }

const fin = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);
export const px = (v: number) => v.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
export const pct = (v: number) => { const t = Math.abs(v).toFixed(2); return `${Number(t) === 0 ? '' : v > 0 ? '+' : '−'}${t}%`; };

/* The strip's one stamp: the snapshot's own observed time (the endpoint's fetched_at), in IST —
   the same convention as the family's other delayed quotes. */
export const stampOf = (v: unknown): string | null => {
  const ms = typeof v === 'number' && Number.isFinite(v) ? v * 1000 : typeof v === 'string' ? Date.parse(v) : NaN;
  if (!Number.isFinite(ms)) return null;
  return new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Kolkata', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(ms);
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
