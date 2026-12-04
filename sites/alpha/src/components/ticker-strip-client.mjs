/* The tape's client: fetch /api/ticker on load, refresh every minute while the page is visible.
   A failed refresh changes nothing on screen (the last painted values stay); if no fetch has ever
   succeeded, the strip hides itself rather than sit there as a row of dashes. */
const PERIOD = 60_000;
const PREFIX = { GOLD: '$', SILVER: '$', BRENT: '$' };
const root = document.querySelector('[data-desk-ticker]');
if (root) {
  const rows = new Map([...root.querySelectorAll('[data-ticker-key]')].map((li) => [li.dataset.tickerKey, {
    li,
    value: li.querySelector('[data-ticker-value]'),
    change: li.querySelector('[data-ticker-change]'),
  }]));
  const fmt = (v) => v.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const setText = (node, val) => { if (node.textContent !== val) node.textContent = val; };
  const stampEl = root.querySelector('[data-ticker-stamp]');
  /* The snapshot's observed time, from the endpoint's own fetched_at — the moment the Worker read
     the quotes, in IST. An unparseable stamp leaves the plain label; the time is never invented. */
  const stampOf = (iso) => {
    const t = typeof iso === 'string' ? Date.parse(iso) : NaN;
    if (!Number.isFinite(t)) return null;
    return new Date(t).toLocaleTimeString('en-GB', { timeZone: 'Asia/Kolkata', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
  };
  let painted = false;
  const paint = (quotes, fetchedAt) => {
    const stamp = stampOf(fetchedAt);
    if (stampEl && stamp) setText(stampEl, `Delayed · ${stamp} IST`);
    for (const [key, row] of rows) {
      const q = quotes?.[key];
      if (!q || !(q.price > 0) || !(q.prevClose > 0)) { row.li.hidden = true; continue; }
      row.li.hidden = false;
      setText(row.value, (PREFIX[key] ?? '') + fmt(q.price));
      const pct = (q.price / q.prevClose - 1) * 100;
      setText(row.change, (pct > 0 ? '+' : pct < 0 ? '−' : '') + Math.abs(pct).toFixed(2) + '%');
      row.change.dataset.sign = pct > 0 ? 'up' : pct < 0 ? 'down' : 'flat';
      row.change.hidden = false;
    }
    painted = true;
    root.hidden = false;
  };
  let timer, active = false, since = 0;
  async function refresh() {
    if (document.visibilityState !== 'visible' || active) return;
    active = true;
    since = Date.now();
    try {
      const r = await fetch('/api/ticker', { credentials: 'omit', headers: { Accept: 'application/json' } });
      if (!r.ok) throw Error('ticker unavailable');
      const data = await r.json();
      if (!data || typeof data !== 'object' || !data.quotes) throw Error('unrecognised ticker');
      paint(data.quotes, data.fetched_at);
    } catch {
      if (!painted) root.hidden = true;
    } finally {
      active = false;
    }
  }
  const start = () => {
    clearInterval(timer);
    if (document.visibilityState !== 'visible') return;
    if (Date.now() - since >= PERIOD) void refresh();
    timer = setInterval(refresh, PERIOD);
  };
  document.addEventListener('visibilitychange', start);
  window.addEventListener('pagehide', () => clearInterval(timer));
  window.addEventListener('pageshow', start);
  start();
}
