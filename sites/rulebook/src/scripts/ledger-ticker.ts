/* The market tape's client: fetch Alpha's delayed quotes on load, repaint every minute, no reload.
   Defensive by design — a failed fetch, a missing symbol or a malformed payload leaves the strip as it
   was (or empty), never an error and never a placeholder. Formatting follows the book's own fmt rules:
   Indian grouping, two decimals, the true minus. */
const ENDPOINT = 'https://alpha.askakshay.com/api/ticker';
const ORDER: [string, string][] = [
  ['NIFTY', 'Nifty 50'], ['BANKNIFTY', 'Nifty Bank'], ['INDIAVIX', 'India VIX'],
  ['USDINR', 'USD/INR'], ['GOLD', 'Gold'], ['SILVER', 'Silver'], ['BRENT', 'Brent'],
];
type Quote = { price?: unknown; prevClose?: unknown };
const track = document.querySelector<HTMLElement>('[data-tape-track]');
const tape = document.querySelector<HTMLElement>('[data-tape]');
const fin = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);
const px = (v: number) => v.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const pct = (v: number) => { const t = Math.abs(v).toFixed(2); return `${Number(t) === 0 ? '' : v > 0 ? '+' : '−'}${t}%`; };
const el = (cls: string, text: string) => { const n = document.createElement('span'); n.className = cls; n.textContent = text; return n; };
async function load() {
  if (!track) return;
  try {
    const ctl = new AbortController();
    const to = setTimeout(() => ctl.abort(), 8000);
    const res = await fetch(ENDPOINT, { signal: ctl.signal });
    clearTimeout(to);
    if (!res.ok) return;
    const data = (await res.json()) as { quotes?: Record<string, Quote> } | null;
    const quotes = data?.quotes ?? {};
    const frag = document.createDocumentFragment();
    for (const [key, label] of ORDER) {
      const q = quotes[key];
      if (!q || !fin(q.price)) continue;
      const item = el('tape-item', '');
      item.append(el('tape-name', label), el('tape-val', px(q.price)));
      if (fin(q.prevClose) && q.prevClose !== 0) {
        const chg = ((q.price - q.prevClose) / q.prevClose) * 100;
        const rounded = Number(chg.toFixed(2));
        item.append(el(`tape-chg ${rounded > 0 ? 'up' : rounded < 0 ? 'down' : 'flat'}`, pct(chg)));
      }
      frag.append(item);
    }
    if (frag.childElementCount) {
      track.replaceChildren(frag);
      tape?.removeAttribute('hidden');
    }
  } catch { /* the strip keeps its last good paint, or stays empty */ }
}
if (track) {
  void load();
  setInterval(() => { if (!document.hidden) void load(); }, 60_000);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) void load(); });
}
