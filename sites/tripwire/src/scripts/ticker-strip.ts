/** The ticker strip's client: fetch Alpha's delayed quotes on load and refresh every minute while the page
 *  is visible — no reload, no motion, nothing labelled live. The strip stays hidden until the first feed
 *  that carries at least one symbol; a failed refresh simply keeps the last good paint. Symbols the feed
 *  drops are removed, never placeholdered. */
import { normaliseTickerFeed, tickerPrice, tickerChange, tickerSnapshotLabel, type TickerItem } from '../lib/ticker-strip.ts';

const FEED = 'https://alpha.askakshay.com/api/ticker';
const PERIOD = 60_000;

const strip = document.querySelector<HTMLElement>('[data-ticker-strip]');
const list = strip?.querySelector<HTMLElement>('[data-ticker-items]');
const label = strip?.querySelector<HTMLElement>('[data-ticker-label]');

if (strip && list) {
  const rows = new Map<string, { li: HTMLLIElement; value: HTMLElement; move: HTMLElement }>();
  let timer: number | undefined;
  let active: AbortController | null = null;
  let since = 0;

  const paint = (items: TickerItem[]) => {
    if (!items.length) return;
    const seen = new Set<string>();
    for (const item of items) {
      seen.add(item.key);
      let row = rows.get(item.key);
      if (!row) {
        const li = document.createElement('li');
        li.className = 'ticker-strip-item';
        const name = document.createElement('span');
        name.className = 'ticker-strip-name';
        name.textContent = item.label;
        const value = document.createElement('strong');
        value.className = 'ticker-strip-value';
        const move = document.createElement('span');
        move.className = 'ticker-strip-move';
        li.append(name, value, move);
        list.append(li);
        row = { li, value, move };
        rows.set(item.key, row);
      }
      const price = tickerPrice(item.price);
      if (row.value.textContent !== price) row.value.textContent = price;
      const change = tickerChange(item.change);
      if (row.move.textContent !== change) row.move.textContent = change;
      if (row.move.dataset.sign !== item.sign) row.move.dataset.sign = item.sign;
    }
    for (const [key, row] of rows) if (!seen.has(key)) { row.li.remove(); rows.delete(key); }
    strip.hidden = false;
  };

  async function refresh() {
    if (document.visibilityState !== 'visible' || active) return;
    since = Date.now();
    const controller = new AbortController();
    active = controller;
    const timeout = setTimeout(() => controller.abort(), 9000);
    try {
      const r = await fetch(FEED, { credentials: 'omit', signal: controller.signal, headers: { Accept: 'application/json' } });
      if (!r.ok) throw new Error('ticker unavailable');
      const raw: unknown = await r.json();
      paint(normaliseTickerFeed(raw));
      const seen = tickerSnapshotLabel(raw);
      if (seen && label && label.textContent !== seen) label.textContent = seen;
    } catch { /* the last good paint stands; the strip never apologises */ }
    finally { clearTimeout(timeout); if (active === controller) active = null; }
  }

  const start = () => {
    window.clearInterval(timer);
    if (document.visibilityState !== 'visible') return;
    if (Date.now() - since >= PERIOD) void refresh();
    timer = window.setInterval(() => { void refresh(); }, PERIOD);
  };
  document.addEventListener('visibilitychange', start);
  window.addEventListener('pagehide', () => { window.clearInterval(timer); active?.abort(); });
  window.addEventListener('pageshow', start);
  start();
}
