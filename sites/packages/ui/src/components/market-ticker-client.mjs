import { GROUPS, normaliseTicker, quoteText, changeText, direction, tickerDate } from './market-ticker.mjs';

/* The market tape's client (decluttered 4 Dec 2026): label, value, change — nothing else.
   Per-item source and time lines are gone; one shared source line in the panel covers every
   quote, and the movers keep their own published-close line. A quote the snapshot does not
   carry hides its row: no "Unavailable" rows, no source links. */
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
    box.append(a, b);
    return box;
  };
  let timer, active, last = null, since = 0;
  const quoteRows = new Map();
  // Build the quote rows once; polling only ever rewrites text and row visibility.
  for (const [group, rows] of Object.entries(GROUPS)) {
    const list = root.querySelector('[data-ticker-group="' + group + '"]');
    for (const [id, label] of rows) {
      const li = element('li', '');
      const figure = element('strong', '—', 'market-ticker-figure');
      const move = delta(null);
      move.hidden = true;
      const amount = element('span', '');
      amount.append(figure, document.createTextNode(' '), move);
      li.append(line(element('span', label), amount));
      list.append(li);
      quoteRows.set(id, {
        li, figure, move,
        quick: root.querySelector('[data-ticker-quick="' + id + '"]'),
      });
    }
  }
  const setText = (node, val) => { if (node.textContent !== val) node.textContent = val; };
  const paint = (snapshot, blocked = false) => {
    for (const [id, row] of quoteRows) {
      const q = snapshot?.quotes.get(id);
      // No snapshot yet: the row waits as a dash. Once a snapshot exists, a quote it does not
      // carry hides its row outright; a failed first fetch hides them all (the status line says
      // no prices are shown, and the rows must not argue). Absence is stated once, by the status
      // line — not repeated on every row.
      row.li.hidden = (snapshot ? q?.value == null : blocked);
      setText(row.figure, [quoteText(q), q?.unit].filter(Boolean).join(' '));
      row.move.hidden = q?.change == null;
      row.move.dataset.sign = direction(q?.change);
      setText(row.move, changeText(q?.change));
      if (row.quick) setText(row.quick.querySelector('[data-ticker-quick-value]'), quoteText(q));
    }
    const m = snapshot?.movers;
    coverage.textContent = m
      ? 'Alpha screen · published close ' + tickerDate(m.asOf) + ' · ' + m.coverage.toLocaleString('en-IN') + ' of ' + m.total.toLocaleString('en-IN') + ' screened stocks with matching dated moves.'
      : 'Published-close movers unavailable.';
    for (const side of ['up', 'down']) {
      const list = root.querySelector('[data-ticker-movers="' + side + '"]');
      const rows = m?.[side] ?? [];
      list.replaceChildren(...rows.map(row => {
        const li = element('li', '');
        li.append(line(element('strong', row.symbol), delta(row.change)));
        return li;
      }));
      if (!rows.length) list.append(element('li', m ? 'None at this close.' : 'Unavailable.'));
    }
    const note = blocked
      ? (snapshot ? 'Refresh unavailable. Showing the last dated snapshot received.' : 'Market data is unavailable. No prices are shown.')
      : 'Delayed quotes and dated reference rates.';
    if (status.textContent !== note) status.textContent = note;
  };
  async function refresh() {
    if (document.visibilityState !== 'visible' || active) return;
    since = Date.now();
    const controller = new AbortController();
    active = controller;
    const timeout = setTimeout(() => controller.abort(), 9000);
    try {
      const r = await fetch('/api/market-ticker', { credentials: 'omit', signal: controller.signal, headers: { Accept: 'application/json' } });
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
