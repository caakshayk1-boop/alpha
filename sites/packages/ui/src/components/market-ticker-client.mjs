import { GROUPS, normaliseTicker, quoteText, quoteMeta, changeText, direction, tickerDate, quickDate } from './market-ticker.mjs';

const PERIOD = 120_000;
const root = document.querySelector('[data-market-ticker]');
if (root) {
  const status = root.querySelector('[data-ticker-status]');
  const coverage = root.querySelector('[data-ticker-coverage]');
  const element = (name, text, cls) => {
    const node = document.createElement(name);
    node.textContent = text;
    if (cls) node.className = cls;
    return node;
  };
  const delta = n => {
    const node = element('span', changeText(n), 'market-ticker-direction');
    node.dataset.sign = direction(n);
    return node;
  };
  const line = (a, b) => {
    const box = element('span', '', 'market-ticker-line');
    box.append(a,b);
    return box;
  };
  let timer, active, last = null, since = 0;
  const paint = (snapshot, blocked = false) => {
    for (const [group, rows] of Object.entries(GROUPS)) {
      const list = root.querySelector('[data-ticker-group="' + group + '"]');
      list.replaceChildren(...rows.map(([id, label]) => {
        const q = snapshot?.quotes.get(id);
        const li = element('li','');
        const printed = [quoteText(q), q?.unit].filter(Boolean).join(' ');
        const amount = element('span','');
        amount.append(element('strong', printed, 'market-ticker-figure'));
        if (q?.change != null) amount.append(document.createTextNode(' '), delta(q.change));
        const meta = element('small', quoteMeta(q), 'market-ticker-meta');
        if (q?.value == null && q?.sourceUrl) {
          const sourceLink = element('a','View source','market-ticker-source');
          sourceLink.href = q.sourceUrl;
          sourceLink.target = '_blank';
          sourceLink.rel = 'noopener noreferrer';
          sourceLink.setAttribute('aria-label', 'View ' + label + ' price source: ' + q.source + ' (new tab)');
          meta.append(document.createTextNode(' · '), sourceLink);
        }
        li.append(line(element('span',label),amount), meta);
        const quick = root.querySelector('[data-ticker-quick="' + id + '"]');
        if (quick) {
          quick.querySelector('[data-ticker-quick-value]').textContent = quoteText(q);
          quick.querySelector('[data-ticker-quick-date]').textContent = quickDate(q);
          quick.title = quoteMeta(q);
        }
        return li;
      }));
    }
    const m = snapshot?.movers;
    coverage.textContent = m
      ? 'Alpha screen · published close ' + tickerDate(m.asOf) + ' · ' + m.coverage.toLocaleString('en-IN') + ' of ' + m.total.toLocaleString('en-IN') + ' screened stocks with matching dated moves.'
      : 'Published-close movers unavailable.';
    for (const side of ['up','down']) {
      const list = root.querySelector('[data-ticker-movers="' + side + '"]');
      const rows = m?.[side] ?? [];
      list.replaceChildren(...rows.map(row => {
        const li = element('li', '');
        li.append(line(element('strong',row.symbol),delta(row.change)));
        return li;
      }));
      if (!rows.length) list.append(element('li',m ? 'None at this close.' : 'Unavailable.'));
    }
    const note = blocked
      ? (snapshot ? 'Refresh unavailable. Showing the last dated snapshot received.' : 'Market data is unavailable. No prices are shown.')
      : 'Delayed quotes and dated reference rates. Each value shows its own source and time below.';
    if (status.textContent !== note) status.textContent = note;
  };
  async function refresh() {
    if (document.visibilityState !== 'visible' || active) return;
    since = Date.now();
    const controller = new AbortController();
    active = controller;
    const timeout = setTimeout(() => controller.abort(), 9000);
    try {
      const r = await fetch('/api/market-ticker', { credentials: 'omit', signal: controller.signal, headers: { Accept:'application/json' } });
      if (!r.ok) throw Error('Ticker unavailable');
      const n = normaliseTicker(await r.json());
      if (!n) throw Error('Unrecognised ticker');
      last = n; paint(last);
    } catch {
      if (document.visibilityState === 'visible') paint(last, true);
    } finally {
      clearTimeout(timeout);
      if (active === controller) active = null;
    }
  }
  const start = () => {
    clearInterval(timer);
    if (document.visibilityState !== 'visible') return;
    if (Date.now() - since >= PERIOD) void refresh();
    timer = setInterval(refresh, PERIOD);
  };
  document.addEventListener('visibilitychange', start);
  window.addEventListener('pagehide', () => { clearInterval(timer); active?.abort(); });
  window.addEventListener('pageshow', start);
  start();
}
