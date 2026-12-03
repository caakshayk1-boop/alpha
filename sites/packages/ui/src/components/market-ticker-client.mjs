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
  const summary = root.querySelector('summary');
  const quoteRows = new Map();
  // Build the quote rows once. Polling values must not steal focus from a source link.
  for (const [group, rows] of Object.entries(GROUPS)) {
    const list = root.querySelector('[data-ticker-group="' + group + '"]');
    for (const [id, label] of rows) {
      const li = element('li','');
      const figure = element('strong', '—', 'market-ticker-figure');
      const move = delta(null);
      move.hidden = true;
      const amount = element('span','');
      amount.append(figure, document.createTextNode(' '), move);
      const meta = element('small', '', 'market-ticker-meta');
      const stamp = document.createTextNode('Unavailable');
      meta.append(stamp);
      li.append(line(element('span',label),amount), meta);
      list.append(li);
      quoteRows.set(id, {
        label, figure, move, meta, stamp, sourceLink:null, separator:null,
        quick:root.querySelector('[data-ticker-quick="' + id + '"]'),
      });
    }
  }
  const setText = (node, val) => { if (node.textContent !== val) node.textContent = val; };
  const paint = (snapshot, blocked = false) => {
    for (const [id, row] of quoteRows) {
      const q = snapshot?.quotes.get(id);
      setText(row.figure, [quoteText(q), q?.unit].filter(Boolean).join(' '));
      row.move.hidden = q?.change == null;
      row.move.dataset.sign = direction(q?.change);
      setText(row.move, changeText(q?.change));
      const description = quoteMeta(q);
      if (row.stamp.nodeValue !== description) row.stamp.nodeValue = description;
      const url = q?.value == null ? q?.sourceUrl : null;
      if (url) {
        if (!row.sourceLink) {
          row.sourceLink = element('a','View source','market-ticker-source');
          row.sourceLink.target = '_blank';
          row.sourceLink.rel = 'noopener noreferrer';
          row.separator = document.createTextNode(' · ');
          row.meta.append(row.separator,row.sourceLink);
        }
        if (row.sourceLink.getAttribute('href') !== url) row.sourceLink.href = url;
        row.sourceLink.setAttribute('aria-label', 'View ' + row.label + ' price source: ' + q.source + ' (new tab)');
      } else if (row.sourceLink) {
        if (document.activeElement === row.sourceLink) summary.focus({preventScroll:true});
        row.sourceLink.remove();
        row.separator.remove();
        row.sourceLink = row.separator = null;
      }
      if (row.quick) {
        setText(row.quick.querySelector('[data-ticker-quick-value]'),quoteText(q));
        setText(row.quick.querySelector('[data-ticker-quick-date]'),quickDate(q));
        if (row.quick.title !== description) row.quick.title = description;
      }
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
